# Deploying the web app to cPanel

The app is a Next.js server (not static files), so it runs as a cPanel **Node.js application**. The build is done on GitHub, never on the shared server.

## One-time setup in cPanel
1. **Subdomain:** create one for the app, for example `app.buatkerja.my`. Leave `replymate.buatkerja.my` and its app alone.
2. **Node.js application** (Software > Setup Node.js App > Create Application):
   - Node.js version: 22; mode: Production
   - Application root: `buatkerja-web` (becomes `/home/<user>/buatkerja-web`)
   - Application URL: the subdomain above
   - Application startup file: `apps/web/server.js`
   - Environment variables (later, once Supabase is connected): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never put a service-role key in the web app.
3. **SSH key for GitHub:** Security > SSH Access > Manage SSH Keys > Generate, then Authorize it. Copy the private key.
4. In the GitHub repo, Settings > Secrets and variables > Actions, add `CPANEL_HOST`, `CPANEL_USER`, `CPANEL_SSH_PORT` (often 22), `CPANEL_APP_DIR` (the full application root path) and `CPANEL_SSH_KEY` (the private key).

## Each deploy
Actions tab > "Deploy to cPanel" > Run workflow. It runs every check, builds, uploads the bundle and restarts the app. Do not run "Run NPM Install" in cPanel: the bundle already contains what it needs.

## If the host has no SSH
Download the bundle, upload and extract it in File Manager over the application root, then press Restart on the Node.js app page.
