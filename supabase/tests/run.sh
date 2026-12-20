#!/usr/bin/env bash
# Rebuild a scratch database from the migrations and run the tests.
# CI mode:  set PGHOST (and PGPORT/PGUSER/PGPASSWORD) to use an existing Postgres 16 server.
# Local:    with PGHOST unset, starts a throwaway Postgres 16 under /tmp (needs the binaries).
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "${PGHOST:-}" ]; then
  BIN=/usr/lib/postgresql/16/bin; PORT=54329; D=/tmp/pgdata_bk
  if ! $BIN/pg_isready -h /tmp -p $PORT >/dev/null 2>&1; then
    [ -d $D ] || { mkdir -p $D; chown postgres $D; su postgres -c "$BIN/initdb -D $D -A trust >/dev/null"; }
    su postgres -c "$BIN/pg_ctl -D $D -o '-p $PORT -k /tmp' -l /tmp/pg_bk.log start >/dev/null"; sleep 2
  fi
  export PGHOST=/tmp PGPORT=$PORT PGUSER=postgres
fi
P="psql -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists bk" -c "create database bk"
$P -d bk -f "$DIR/tests/00_supabase_stub.sql"
for f in "$DIR"/migrations/*.sql; do $P -d bk -f "$f"; done
for t in "$DIR"/tests/0[1-9]_*.sql; do $P -d bk -f "$t"; done
