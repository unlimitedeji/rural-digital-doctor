# LanDu Admin (website)

The admin dashboard for LanDu, for a laptop. It talks to the same Supabase database as the app.
Every page and action is checked again inside the database: admin role **and** two-step sign-in.
Admins see operational data only (names, contacts, dates, money, status), never clinical records.

## Hosting: Cloudflare Pages (free)

In Cloudflare: Workers & Pages > Create > Pages > Connect to Git > choose this repository, then:

| Setting | Value |
|---|---|
| Framework preset | Vite (or None) |
| Root directory | `admin` |
| Build command | `npm run build` |
| Build output directory | `dist` |

Every push to `main` redeploys. `public/_headers` sets strict security headers
(no framing, strict content policy, no indexing); `public/_redirects` serves the single page.

## Local

    cd admin && npm install && npm run dev
