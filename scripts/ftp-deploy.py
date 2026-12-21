#!/usr/bin/env python3
"""Deploy a built folder to cPanel over FTP(S), uploading only what changed.

Why: a full upload of the server bundle is thousands of small files and takes ~30 minutes.
Comparing file *timestamps* is unsafe (CI rebuilds everything, and skipping by size broke the site once).
This compares file *contents* (sha256) against a manifest stored on the server, so it is both fast and exact.

    python3 scripts/ftp-deploy.py deploy-bundle

Environment: FTP_HOST, FTP_USER, FTP_PASSWORD (required), FTP_TLS=0 to disable TLS (local tests only),
SITE_URL (optional): after upload, fetch the home page and every script/stylesheet it links; fail if any is missing.

How it stays safe:
- The manifest on the server is written LAST. A run that fails halfway leaves the old manifest, so the next run
  simply re-sends whatever is different. Files are only ever added or replaced, then removed files are deleted.
- No manifest on the server (first run, or someone deleted it) -> full upload with deletes, the same as before.
- tmp/restart.txt is always re-sent last, so Passenger restarts the app.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

MANIFEST = ".deploy-manifest.json"
RESTART = "tmp/restart.txt"
FORCE_RESEND = "2"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def build_manifest(bundle: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    for p in sorted(bundle.rglob("*")):
        if p.is_file():
            rel = p.relative_to(bundle).as_posix()
            if rel != RESTART:
                out[rel] = sha256(p)
                # Bump FORCE_RESEND to re-send the server-side build output (everything under .next except static
                # assets) once, e.g. after a deploy that left same-size files stale. Static files are content-hashed.
                if FORCE_RESEND and rel.startswith("apps/web/.next/") and "/.next/static/" not in rel:
                    out[rel] = out[rel] + ":" + FORCE_RESEND
    return out


def lftp(script: str, *, check: bool = True) -> subprocess.CompletedProcess[str]:
    host, user, pw = os.environ["FTP_HOST"], os.environ["FTP_USER"], os.environ["FTP_PASSWORD"]
    tls = os.environ.get("FTP_TLS", "1") != "0"
    pre = [
        f"set ftp:ssl-force {'yes' if tls else 'no'}",
        f"set ftp:ssl-protect-data {'yes' if tls else 'no'}",
        "set ssl:verify-certificate no",
        "set net:max-retries 3",
        "set net:timeout 30",
        "set cmd:fail-exit yes",
    ]
    full = "\n".join(pre) + "\n" + script + "\nbye\n"
    res = subprocess.run(
        ["lftp", "-u", f"{user},{pw}", f"ftp://{host}"],
        input=full, text=True, capture_output=True,
    )
    if check and res.returncode != 0:
        sys.stderr.write(res.stdout + res.stderr)
        raise SystemExit(f"lftp failed with exit code {res.returncode}")
    return res


def fetch_remote_manifest(workdir: Path) -> dict[str, str] | None:
    target = workdir / "remote-manifest.json"
    res = lftp(f"get {MANIFEST} -o {target}", check=False)
    if res.returncode != 0 or not target.exists():
        return None
    try:
        data = json.loads(target.read_text())
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        return None


def smoke_test(site: str) -> None:
    """Green must mean working: every file the home page links to has to load."""
    base = site.rstrip("/")
    last: Exception | None = None
    html = ""
    for _ in range(6):  # the app restarts after upload; give it a moment
        try:
            with urllib.request.urlopen(f"{base}/", timeout=30) as r:
                html = r.read().decode("utf-8", "replace")
            break
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(10)
    else:
        raise SystemExit(f"Smoke test: {base}/ did not load ({last})")
    assets = sorted(set(re.findall(r'(?:href|src)="(/_next/static/[^"]+)"', html)))
    if not assets:
        raise SystemExit("Smoke test: the home page links to no /_next/static files; the build looks wrong")
    bad = []
    for a in assets:
        try:
            with urllib.request.urlopen(f"{base}{a}", timeout=30) as r:
                ctype = r.headers.get("content-type", "")
                if r.status != 200 or ctype.startswith("text/plain") or ctype.startswith("text/html"):
                    bad.append(f"{a} -> {r.status} {ctype}")
        except Exception as e:  # noqa: BLE001
            bad.append(f"{a} -> {e}")
    for path in ("/login", "/portal"):
        try:
            with urllib.request.urlopen(f"{base}{path}", timeout=30) as r:
                if r.status != 200:
                    bad.append(f"{path} -> {r.status}")
        except Exception as e:  # noqa: BLE001
            bad.append(f"{path} -> {e}")
    if bad:
        raise SystemExit("Smoke test failed:\n  " + "\n  ".join(bad))
    print(f"Smoke test passed: {len(assets)} static files and the sign-in and portal pages all load.")


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: ftp-deploy.py <bundle-dir>")
    bundle = Path(sys.argv[1]).resolve()
    if not bundle.is_dir():
        raise SystemExit(f"{bundle} is not a folder")
    for k in ("FTP_HOST", "FTP_USER", "FTP_PASSWORD"):
        if not os.environ.get(k):
            raise SystemExit(f"{k} is not set")

    new = build_manifest(bundle)
    if not new:
        raise SystemExit("The bundle is empty; refusing to deploy")
    print(f"Bundle: {len(new)} files")

    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        old = fetch_remote_manifest(work)
        manifest_file = work / MANIFEST
        manifest_file.write_text(json.dumps(new, sort_keys=True))

        if old is None:
            print("No manifest on the server: full upload.")
            lftp(
                f"mirror -R --delete --parallel=10 --exclude-glob {RESTART} --exclude-glob {MANIFEST} {bundle}/ ./"
            )
        else:
            changed = sorted(p for p, h in new.items() if old.get(p) != h)
            removed = sorted(p for p in old if p not in new)
            print(f"{len(changed)} changed or new, {len(removed)} removed, {len(new) - len(changed)} unchanged.")
            if changed:
                stage = work / "stage"
                for rel in changed:
                    dest = stage / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(bundle / rel, dest)  # fresh mtime, so mirror always sends it
                # lftp's mirror skips a file whose size matches and whose remote timestamp looks newer (server
                # clock/timezone differences). Same-size rebuilt files (e.g. prerendered pages that only change a
                # CSS hash) would then silently stay old. Remove the old copies first so every changed file is sent.
                replaced = [p for p in changed if p in old]
                if replaced:
                    lftp("\n".join(f'rm -f "{p}"' for p in replaced))
                lftp(f"mirror -R --parallel=10 {stage}/ ./")
            if removed:
                lftp("\n".join(f'rm -f "{p}"' for p in removed))

        # Manifest last, then the restart signal.
        lftp(f"put {manifest_file} -o {MANIFEST}")
        restart_local = bundle / RESTART
        if not restart_local.exists():
            restart_local.parent.mkdir(parents=True, exist_ok=True)
            restart_local.write_text(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()) + "\n")
        lftp("mkdir -p tmp", check=False)  # fails harmlessly if it already exists
        lftp(f"put {restart_local} -o {RESTART}")

    if os.environ.get("DEPLOY_DEBUG", "1") != "0":
        # Diagnostics: what is actually on the server for the pages and stylesheets (no secrets printed).
        res = lftp(
            "cls -l --time-style=full-iso apps/web/.next/server/app/login.html apps/web/.next/server/app/index.html "
            "apps/web/.next/server/app/register.html apps/web/.next/static/chunks/*.css tmp/restart.txt "
            ".deploy-manifest.json apps/web/server.js\npwd",
            check=False,
        )
        print("Remote state:\n" + res.stdout + res.stderr)
    site = os.environ.get("SITE_URL")
    if site:
        smoke_test(site)
    print("Deploy finished.")


if __name__ == "__main__":
    main()
