---
'e2e': patch
---

For Next.js apps using `next dev --experimental-https`, `e2e init` now suggests an HTTPS `APP_URL` for local runs and keeps the production service in CI when the build and start scripts match.
