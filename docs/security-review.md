# Security review — Phase 6

Date: 2026-12-30. Scope: API, mobile, admin, tracked files. No deployment was performed.

## Checked and already sound

- Auth: Supabase JWT verified by JWKS for asymmetric algorithms with audience, issuer, expiry and subject required; HS256 tokens are verified against the Supabase auth server. Unknown algorithms are rejected. Suspended and deleted users are blocked after token verification.
- Ownership and roles: routes use the authenticated user dependency; only `/health` and the token-gated shared profile are public. Cross-user denied tests cover profiles, documents, prescriptions, vitals, follow-ups, consents, clinics, dental, pharmacist, student, admin and blood requests.
- Uploads: 8 MB cap enforced while reading, magic-byte sniffing for JPG/PNG/PDF only, images re-encoded with EXIF removed, PDF metadata and XMP stripped with pypdf, corrupt and encrypted PDFs rejected, blur check before storage for prescription images, private bucket with short-lived signed URLs after ownership checks.
- Errors: API errors use a fixed `{code, message}` shape; validation errors do not echo submitted values; unhandled errors return a generic message with no stack trace.
- Logs: application log lines carry codes and counts only, no health data, names, medicine names or document content. Gemini error logging records the provider message with key-like values redacted.
- RLS: offline migration SQL proof shows every created table enables row level security and no client policies are created. CI runs migrations on an empty Postgres and checks RLS.
- Secrets: tracked files contain only `.env.example` files with blank values. Pattern scan found no real keys, tokens or private keys; test fixtures use obvious fake values.
- AI tier guard: free tier accepts bundled samples only; real uploads are rejected before any AI call.

## Fixed in this review

- Security headers on every API response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, a restrictive content security policy and permissions policy, and HSTS on HTTPS requests.
- CORS: explicit origin allowlist from `CORS_ALLOWED_ORIGINS`, wildcard entries are dropped, credentials are not allowed, only the methods and headers the admin panel needs. Production must set this to the real admin origin.
- Production mode: `APP_ENV=production` disables `/docs`, `/redoc` and `/openapi.json`.
- Rate limits extended to sensitive routes: share-link creation, appointment and queue-token creation, student match requests and professional registration (30/hour/user); account export and deletion (5/hour/user). Existing upload, extraction, access-accept, alert-report and blood-request limits remain.
- Log redaction filter: bearer tokens, JWT-shaped strings and key/secret/password/token assignments are redacted from log output.

## Dependency audit

- `pip-audit` is not installed and installing packages needs owner approval, so no Python vulnerability scan ran. `pip list --outdated` shows minor updates available for anyio, fastapi, httpcore2, httpx, httpx2, tenacity and websockets; none were upgraded in this review.
- `npm audit` for mobile and admin was blocked by the package registry policy in this environment (403), so no JavaScript vulnerability result is available. Run `npm audit` for both apps and `pip-audit` for the API from an unrestricted network before release, and treat findings as release blockers until triaged.

## Demo and seed data inventory

- Seed auth user `seed.patient@example.com` created by `apps/api/app/seed.py`, with Demo profiles, Samplecillin/Demovit prescriptions, dose logs and vitals.
- Seed demo dentist professional `DEMO-DENTIST-001`, Demo Dental Clinic, Demo consultation price, Demo treatment plan and sitting.
- Sample documents created from bundled samples (`documents.is_sample`) and prescriptions linked to them, in any account that tried a sample.
- Sample medicine reference rows (`medicines.source = 'sample'`) from migration 0008.
- Removal: `python -m app.scripts.remove_demo_data` prints an inventory and deletes nothing by default. Actual removal needs owner approval, then `REMOVE_DEMO_DATA=1 python -m app.scripts.remove_demo_data --confirm`. It was not run in this review.

## Remaining before real patient data

- Run the dependency audits above and fix or formally accept findings.
- Set `APP_ENV=production` and `CORS_ALLOWED_ORIGINS` to the real admin origin; serve the API only over HTTPS behind the reverse proxy.
- Rate limiting is in-process memory: it resets on restart and assumes one API instance. Move to a shared store before scaling beyond one instance.
- Confirm Supabase project settings: RLS on, private storage bucket, auth email confirmation, and that the secret key exists only on the server.
- Gemini: keep free tier on bundled samples until the paid tier, terms for medical use and legal review are complete.
- Rotate any credential that was ever shared outside the server environment, and keep `.env` files out of git and backups shared with third parties.
