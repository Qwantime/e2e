---
'e2e': patch
---

Fix `e2e init` writing an `http://` target for a Next.js app whose `dev` script runs `next dev --experimental-https`. `init` now keeps the `APP_URL` target, as it does for a Vite app, and prints the `https://` URL to set.
