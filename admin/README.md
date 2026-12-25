# LanDu Admin (website)

The admin dashboard for LanDu, for a laptop. It talks to the same Supabase database as the app.
Every page and action is checked again inside the database: admin role **and** two-step sign-in.
Admins see operational data only (names, contacts, dates, money, status), never clinical records.

## Hosting: Cloudflare Workers static site (free)

In Cloudflare: Workers & Pages > Create application > From Git repository > Connect GitHub >
choose this repository, then:

| Setting | Value |
|---|---|
| Project name | `landu-admin` (must match `wrangler.jsonc`) |
| Root directory (path) | `admin` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Every push to `main` redeploys. `wrangler.jsonc` serves `dist/` as a single-page app;
`public/_headers` sets strict security headers (no framing, strict content policy, no indexing).

## Local

    cd admin && npm install && npm run dev
