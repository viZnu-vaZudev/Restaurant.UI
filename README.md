# Restaurant.UI

The Angular 22 applications build separately under Node 24.

| Application | Route | Purpose |
| --- | --- | --- |
| `Restaurant.Customer` | `/` | Anonymous mobile dining PWA |
| `Restaurant.Portal` | `/portal/` | Restaurant staff and owners |
| `Restaurant.GlobalAdmin` | `/global-admin/` | Platform administrators |

Run `npm ci`, `npm run build`, and `npm test` in the application directory. Each static build is emitted to that application's `dist/browser` directory.

For a local preview, run `npm start` in the application directory and open its configured route on port 4200. For backend calls set `FOUNDATION_API_ORIGIN` to the local API HTTPS origin and, if using a locally trusted development CA, point `NODE_EXTRA_CA_CERTS` to its public certificate. The proxy verifies the upstream TLS certificate. Use a trusted same-origin HTTPS gateway for the full sign-in and sign-out flow. The gateway must forward `/api`, `/identity`, `/connect`, `/.well-known`, and `/signin-oidc` to the API and serve the three static builds at their configured routes.

## API contract

The pinned Foundation v1 contract lives in `contracts/foundation-v1.openapi.json`. CI compares generated types to this snapshot. Paired repository verification also compares it with `Restaurant.API/contracts/foundation-v1.openapi.json` before integrated checks.

After updating the pinned snapshot, run `npm ci` in `tools`, then `npm run generate:api` in any application directory. Run `npm run check:api` with the API snapshot path as an optional argument to check the generated types against that snapshot. The generated types are shared by the three Fetch clients. The staff applications use the same-origin session cookie and retain anti-forgery tokens only for the current sign-out request. The dining service worker caches only application assets.
