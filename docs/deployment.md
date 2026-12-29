# Shifora Deployment Guide (no Docker)

Costs are approximate ranges checked at writing time. Verify current pricing on each provider page before buying; prices change.

## Architecture
- Mobile app: Expo EAS builds, stores.
- API: FastAPI on one VPS behind Nginx with TLS, systemd service, no Docker.
- Database/Auth/Storage/Realtime: Supabase hosted.
- Admin panel: Next.js on Vercel or the same VPS.
- Push: Expo push service with FCM (Android) and APNs (iOS) credentials in EAS.

## 1. Supabase (production project, separate from development)
1. Create a production project; choose the region closest to users after legal review of data residency.
2. Run migrations against it: set DATABASE_URL to the Session pooler connection string, then `alembic upgrade head`.
3. Create the private storage bucket named in SUPABASE_STORAGE_BUCKET.
4. Enable Realtime; confirm row-level security is on for every public table and no client policies exist.
5. Configure Auth email templates; the verification code template must include the token placeholder.
Cost: free tier exists; Pro is about $25/month per project at writing time. Verify at supabase.com/pricing.

## 2. API on a VPS
Providers: Hetzner (about EUR 4-8/month small VPS) or DigitalOcean (about $6-12/month). Verify current pricing.
1. Create Ubuntu LTS VPS, add your SSH key, disable password login, enable firewall (22, 80, 443 only).
2. Install Python 3.12, Nginx, certbot. Create a `shifora` system user.
3. Clone/copy the repo to /opt/shifora, create apps/api/.venv, install dependencies from pyproject.
4. Write apps/api/.env on the server only (never commit): DATABASE_URL, SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_STORAGE_BUCKET, GEMINI_TIER=free until the AI checklist is complete, PUSH_ENABLED, REALTIME_ENABLED, BLUR_THRESHOLD.
5. Run `alembic upgrade head` once per release.
6. systemd unit running uvicorn on 127.0.0.1:8000 with restart on failure, one worker to start (the rate limiter is in-process; scale only after moving it to the database).
7. Nginx reverse proxy for api.yourdomain to 127.0.0.1:8000, certbot TLS certificate, automatic renewal.
8. Backups: enable provider snapshots and Supabase backups/PITR per plan; test a restore.
9. Monitoring: uptime check on /health, disk and memory alerts, log rotation. Never log health data or secrets.

## 3. Admin panel
Option A Vercel: import apps/admin, set NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY. Hobby is free for personal use; Pro about $20/user/month. Verify at vercel.com/pricing. Confirm plan terms allow commercial use.
Option B same VPS: build apps/admin and run next start behind Nginx on admin.yourdomain with TLS.
Restrict access: only admin accounts pass the in-app gate; consider IP allowlisting at Nginx.

## 4. Mobile release builds
1. EAS project init, set production env (EXPO_PUBLIC_API_URL https, Supabase publishable key).
2. FCM service account and APNs key in EAS credentials.
3. `eas build --profile production` for Android and iOS; submit through Play Console and App Store Connect.
Cost: EAS free tier has limited builds; paid plans start around $19-99/month. Verify at expo.dev/pricing. Google Play developer account is a one-time $25; Apple Developer Program is $99/year. Verify current fees.

## 5. Release order
Migrations first, then API, then admin, then mobile build. Keep the previous API version able to run against the new schema for rollback.
