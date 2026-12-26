---
'e2e': patch
---

Fix `e2e init` writing an `http://` target for a Next.js app whose `dev` script uses `--experimental-https`.

The run could never reach that app. `init` now says that the script serves HTTPS, keeps the `APP_URL` target, as it does for a Vite app, and prints the `https://` URL to set.
