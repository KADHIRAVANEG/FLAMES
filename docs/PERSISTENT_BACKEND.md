# Persistent FLAMES backend with a Vercel frontend

This setup keeps accounts, authored content, completion evidence and certificates on a persistent server. Vercel serves the static frontend and forwards same-origin `/api/*` requests to the server's HTTPS API. It replaces the temporary serverless SQLite demonstration only after the API is ready.

## Current status

Deployment files and a validated Vercel configuration generator are delivered. No server has been provisioned or changed by this update. A read-only AWS check on 2026-12-15 found running instances tagged for another project, not a confirmed FLAMES target. Use a dedicated host and HTTPS hostname before deploying; do not put student records on an unrelated server or claim the current Vercel function is persistent.

The account reports a Paid plan with promotional credits. Available credits are not a guarantee of zero charges. The user's constraint is no out-of-pocket spending; confirm the target's compute, disk, IPv4 and transfer costs against remaining credits before provisioning. This guide does not authorize plan upgrades or resource purchases.

## Server preparation

Use an existing approved Linux host with Docker Compose, persistent disk and DNS for an HTTPS API hostname. Point the hostname to that server and expose only HTTP/HTTPS; keep database/API container ports private. Administrative access must use the operator's approved method. Do not reuse the two-day Academy test database for the standalone demonstration.

Copy `deploy/persistent/environment.example` to an ignored `.env.flames-server` file at the repo root and restrict it with `chmod 600`. Set the exact Vercel frontend origin, API DNS hostname, TLS email and a unique instructor password of at least 12 characters. Keep registration disabled until staff decide to open it. Do not commit real secrets.

```bash
docker compose --env-file .env.flames-server -f deploy/persistent/compose.yml config --quiet
docker compose --env-file .env.flames-server -f deploy/persistent/compose.yml up -d --build
```

Caddy obtains HTTPS for the configured hostname and proxies `/api/*` to the backend. `standalone-data` stores the two SQLite databases; named TLS volumes retain certificates. Restarting containers preserves them. Never use `down -v` when retaining student data.

Check the live API health and integration settings before changing Vercel. Confirm `mode: standalone` and that `ephemeralDemo` is absent. Set up coordinated backups with the existing [operations runbook](OPERATIONS_RUNBOOK.md); completion evidence and certificate replacement history are in the content database and must be included. Keep copies off the host and test restoration into a separate directory.

## Generate the Vercel configuration

At the repository root:

```bash
node scripts/configure-vercel-proxy.cjs https://api.your-domain.example /tmp/flames-vercel-proxy.json
```

Review the generated file. It builds the engine/frontend, serves `packages/frontend/dist`, routes `/api/*` to the fixed HTTPS API, and sends application routes to `index.html`. It contains no Vercel backend service. The script refuses to overwrite files and rejects insecure origins or embedded credentials.

After API checks pass, replace root `vercel.json` with the reviewed generated file and deploy through the normal Git workflow. Set Vercel's project root to the repository root and remove conflicting build/output overrides. No runtime API key belongs in frontend variables. Cookies remain scoped to the frontend because browser requests use its `/api` URLs; the server should not set a separate cookie domain. Responses containing accounts/progress remain `Cache-Control: no-store`.

## Academy and standalone separation

Use the existing `compose.academy.yml` under a separate Compose project, separate volume, separate host/port routing and `PLATFORM_MODE=academy` for the temporary integration test. Its parent identity/progress remain Academy-owned. Stop/remove only that Compose project after the two-day exercise; export any instructor content intentionally before removal. Do not delete the standalone project's volume or change the standalone Vercel proxy to the Academy API.

## Acceptance before declaring deployment complete

Verify two isolated accounts, logout/expiry, server-checked task completion, restart persistence, certificate issuance/reissue and backups. Test an API outage: the UI must report failure rather than claim saved data. Check the deployed revision and rollback image. Real mobile, screen-reader, socket alignment and instructor/student pilot acceptance still require human review; no Playwright run is implied here.

Official reference: [Vercel external rewrites](https://vercel.com/docs/routing/rewrites).
