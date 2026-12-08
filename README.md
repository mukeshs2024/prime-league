# Prime League

Multiplayer IPL auction and all-time XI Arena. v0.31.0 private-beta source snapshot (2026-12-08).

## Features

- Multiplayer and solo auction; automated opponents; configurable timer and auction rooms.
- Historical IPL and international XI Arena.
- Account and social features.
- Black/green Auction theme and black/blue Arena theme.
- Cloudflare Workers backend and D1 database.

## Local development

1. Install Node.js 22+ and run `npm install`.
2. Copy `wrangler.toml.example` to `wrangler.toml`; configure a separate development D1 database.
3. Run `npm run db:init` to initialize the local schema.
4. Import authorized reference records as described in [database/README.md](database/README.md). An empty schema is not a playable game.
5. Copy `.dev.vars.example` to `.dev.vars`; set BETA_AUTH_HASH to the SHA-256 hexadecimal digest of the string `beta:<your-new-password>`. Use your own newly generated password.
6. Run `npm test` and `npm run dev`.

The Worker requires HTTP Basic authentication for private beta access. Do not commit the actual secret, password, database ID or live data.

## Release status

This is the application source, not a fully self-contained production release. The data seed, images, previous source bundles, user accounts, private records and secrets are excluded. Browser and sustained load tests, security and asset licensing audits, remaining name corrections, historical prediction validation, and production monitoring/backup configuration remain open. No automatic deployment is configured. Third-party branding, images and datasets require separate rights review. No open-source license has been selected.
