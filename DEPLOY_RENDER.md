# Prime League — Render + Supabase free deployment

The original reference database has been recovered and copied to Supabase. The existing Render service uses the free instance plan in Singapore. No persistent disk is required.

## Finish the private beta configuration

1. In the Supabase PrimeLeague SQL editor, assign a strong unique password to the existing least-privilege login role `prime_league_runtime` using `ALTER ROLE prime_league_runtime WITH PASSWORD 'YOUR_PRIVATE_PASSWORD';`. Replace the placeholder privately. Never commit or share the password.
2. In the Supabase Connect dialog, copy the Session pooler connection string for this project. Replace its username with `prime_league_runtime.<project-ref>` and password with the new runtime password (URL-encode special characters). Keep the actual host and port displayed by Supabase.
3. In the existing Render service's Environment page, set `DATABASE_URL` to that connection string and `BETA_ACCESS_PASSWORD` to a separate strong password of your choice. Save and deploy. The beta HTTP Basic username is `beta`. Do not paste either secret into chat or GitHub.
4. Verify /healthz reports gameReady:true and storage:postgresql. Then verify authenticated /health, /api/sets, /api/media-status, Auction and Arena in a browser.
5. Test multiplayer with two independent sessions, simultaneous bids, the 5-second timer, reconnection, mobile layout and profile/session behavior. Perform a sustained load test, security and asset-license review, and backup/restore drill before public launch.

## Verified migration

279 players, 10 auction sets, 277 matchup rows, 33 game reference rows, 193 stored images, 11 Arena format records, 4 season evidence records and 7 international matchup records. The original D1 database was preserved. The runtime role can read reference data but not change it; private operations table access is denied by default. All 28 tables have RLS enabled. PostgreSQL compatibility tests passed 6/6 on Render; end-to-end database connectivity and gameplay remain unverified.

## Limits

Free Render sleeps when idle; scheduled rooms are generated on demand when asleep. Free Supabase storage and usage limits apply. Do not enable paid add-ons or services without approval. User accounts and previous rooms were not migrated. The recovered dataset has 193 stored photographs, not 279. The current service stays in setup mode without credentials. No public production launch is claimed.
