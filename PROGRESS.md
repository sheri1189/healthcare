# Shifora progress

Status words: DONE, IN PROGRESS, TODO. A second column says whether the user has confirmed it on a real phone: NOT TESTED ON PHONE or CONFIRMED. Only the user can set CONFIRMED.

## Summary

| Phase | Status | Phone |
|---|---|---|
| 0 Foundation | DONE | CONFIRMED |
| 0.5 UI and six languages | DONE | CONFIRMED |
| 1 Patient core | DONE (code) | NOT TESTED ON PHONE |
| 2 AI and follow-up | DONE (code) | NOT TESTED ON PHONE |
| 3 Clinic and dentist | DONE (code, backend) | NOT TESTED ON PHONE |
| 4 Network | TODO | - |
| 5 Student | TODO | - |
| 6 Release | TODO | - |

## Phase 1 steps

| Step | Scope | Status | Phone |
|---|---|---|---|
| 1.1 Auth | Supabase auth, JWT verify, `/me`, onboarding, auth screens | DONE | CONFIRMED (login) |
| B1 Design system | Button variants, Badge, Input presets, PasswordInput, ProgressRing, skeletons | DONE | NOT TESTED ON PHONE |
| B2 Auth screens | Branded scaffold, 6-box code input, keyboard handling | DONE | NOT TESTED ON PHONE |
| B3 Home and Settings | Home without server card, Diagnostics row in Settings | DONE | NOT TESTED ON PHONE |
| C1 Profiles and consents | Migration 0003, `/profiles`, `/consents`, audit log, family screens, switcher, consent screen | DONE | NOT TESTED ON PHONE |
| C2 Documents | Migration 0004, storage, upload, viewer, delete, tier guard | DONE | NOT TESTED ON PHONE |
| C3 Medicines and reminders | Migration 0005, presets, local notifications, dose logging, sync | DONE | NOT TESTED ON PHONE |
| C4 Vitals and charts | Migration 0006, vitals API, charts, table view, adherence analytics | DONE | NOT TESTED ON PHONE |
| C5 Home widgets and tabs | Real widgets, timeline, tab bar | DONE | NOT TESTED ON PHONE |
| C6 Emergency card | Editor, QR, offline card | DONE | NOT TESTED ON PHONE |
| C7 Export and deletion | `/me/export`, `DELETE /me` (immediate erase of data and files, login removed) | DONE | NOT TESTED ON PHONE |
| C8 Wrap-up | Seed script, Maestro flow, final checks | DONE | NOT TESTED ON PHONE |

Manual actions for Phase 1: sync the PC clock, keep the API running with `--reload`, set Supabase email templates to show `{{ .Token }}`, confirm each screen on the phone.

## Phase 2: AI and follow-up (DONE, code)

Phase 1 is code complete but NOT confirmed on a phone, so it is not marked verified.

| Step | Scope | Status | Phone |
|---|---|---|---|
| P2-A AI backend | Migration 0007, DocumentExtractor (Gemini + Mock), JSON schema, hash cache, daily cap, jobs table + APScheduler retries, tier guard, sample documents | DONE | NOT TESTED ON PHONE |
| P2-B Duplicate salt rule | Sample medicine table (migration 0008, 15 rows), rule-based check on active schedules, unknown names reported, pharmacist acknowledgement before save | DONE (code) | NOT TESTED ON PHONE |
| P2-C Scan, review and confirm | Upload and AI consent, sample picker, capture with crop, extract with retry, review beside image, per-field confirmation enforced in app and API, unverified badge, backend Pillow blur check before storage for prescription images, pharmacist review request | DONE (code) | NOT TESTED ON PHONE |
| P2-D Read aloud | expo-speech templates in six languages, large-text fallback, offered right after confirming scanned medicines | DONE (code) | NOT TESTED ON PHONE |
| P2-E Follow-ups | Migration 0009, day 3, 7, 14 check-ins, serialized local notifications for all profiles, worse contact-doctor prompt, refill estimate from quantity (migration 0012) | DONE (code) | NOT TESTED ON PHONE |
| P2-F Caregivers | Migration 0010, profile access with view/manage scope, in-app missed-dose and not-synced alerts, per-user alert delay (migration 0011) | DONE (code) | NOT TESTED ON PHONE |
| P2-G Wrap-up | Export (version 2) and delete cover Phase 2 tables and jobs, Maestro flows, full checks, open risks | DONE (code) | NOT TESTED ON PHONE |

Manual actions for Phase 2: review the current Gemini terms and get legal advice before any real use. With `GEMINI_TIER=free` only bundled samples are accepted and they are read by the bundled mock extractor, so sample scanning works without a Gemini key; real uploads stay blocked. For paid tier set `GEMINI_API_KEY` and `GEMINI_MODEL` in `apps/api/.env` and restart the API.

### Phase 2 open risks

- Caregiver push backend is built: push_tokens table with RLS (migration 0014), consent-gated token registration, and a server Expo sender with generic lock-screen text ("A family member may need you", no health data) when a caregiver alert is created; in-app alerts remain the fallback. NOT TESTED ON PHONE: receiving a push needs an Expo development build and the owner Expo/EAS steps, so delivery is unverified until then.
- The duplicate-salt medicine list is still a 15-row sample table, not a curated medicine database. A CSV import command now exists (`python -m app.scripts.import_medicines`) requiring source and verified_on per row and rejecting source "sample"; imported rows are marked curated with source name and verified date (migration 0015). No real medicine data has been imported; that needs a licensed or curated source and pharmacist review. Unknown medicines are reported as not checked, matching is exact-brand only, and combination salts are not covered.
- The blur check runs on the server with Pillow before storage, only for prescription images, with `BLUR_THRESHOLD` in config (default 100). The threshold is calibrated on synthetic images and the bundled samples, not on real phone photos, so it needs tuning once real prescriptions are tested on a phone. A blurry photo is rejected with `blurry_image`, is not stored, and never reaches the AI. Tune it after phone testing with `python -m app.scripts.blur_score` as described in docs/blur-threshold-tuning.md.
- A follow-up answer of "worse" now informs the treating clinician when `clinician_alerts` consent is granted (Phase 3 backend); push delivery is NOT TESTED ON PHONE.
- Pharmacist review can be requested (`review_requested_at`, migration 0013) but no pharmacist can act on it until the Phase 4 queue exists; medicines stay `unverified` until then and the badge says so.
- PDF metadata is stripped with pypdf before storage (all document info and XMP removed, pages kept); corrupt or encrypted PDFs are rejected with `invalid_file` and never stored. Images are re-encoded and stripped.
- The upload/AI rate limiter is in-process memory, so it resets on restart and assumes a single API instance. Snooze is recorded on the phone only, not on the server.
- Maestro Phase 2 flows are written but have not run on a device; the blurry and free-tier flows assume seeded gallery images.
- Phase 1 and Phase 2 are code-complete but neither is confirmed on a real phone. The owner pulls and phone-tests after Phase 2 completion.

## Phase 3: Clinic and dentist (DONE, backend code)
- Backend: professional registration pending until admin approval (`users.role='admin'`), clinics/prices/staff, appointments, live queue (one active token per profile/clinic/day, numbers never reuse, estimated wait from last 10 completed), visits gated on active appointment/token, FDI tooth chart, treatment plans/sittings/recalls, clinic analytics, worse follow-up clinician alert with `clinician_alerts` consent. Migration 0017 with RLS on all new tables plus `prescriptions.visit_id`. Export version 3 covers Phase 3 data; account deletion removes it. Seed adds a synthetic demo dental clinic and plan.
- Queue updates broadcast token numbers only over Supabase Realtime HTTP broadcast (`clinic-{id}-queue`, `token_update`) when Supabase is configured; "Your turn is near" push goes to the next 3 waiting profiles with generic text. NOT TESTED ON PHONE: live token change on a second device, push delivery (development build), and Realtime delivery need owner Supabase/EAS setup.
- Manual: designate an admin user (`users.role='admin'`), verify professionals, enable Supabase Realtime, run `alembic upgrade head` (0017).

## Phase 4: Network (DONE code, NOT TESTED ON PHONE)
- Screens: pharmacist queue and review, admin panel (Next.js), alerts search, donors, aid directory.
- Endpoints: `/pharmacist/*`, `/alerts`, `/donors`, `/blood-requests`, `/aid`, admin imports.
- Migrations: `pharmacist_reviews`, `drug_alerts`, `alert_reports`, `donors`, `blood_requests`, `aid_programs`.
- Manual: medical reviewer for the donor interval, DRAP alert data, aid data.

## Phase 5: Student (DONE code, NOT TESTED ON PHONE)
- Backend: admin colleges/quotas CRUD, verified colleges list, student/supervisor professional types, student college/year link, quota rings (approved only), cases CRUD/submit, assigned-supervisor approve/reject, logbook PDF, supervised matching with `student_matching` consent (identity hidden until patient confirms), student analytics, export version 5 and account deletion cover Phase 5 data. Migration 0020 with RLS on colleges, quota_requirements, student_profiles, supervisor_colleges, student_cases, match_requests.
- Manual: admin verifies colleges and supervisors, sets quotas per college/year; matching and push NOT TESTED ON PHONE.

## Phase 6: Release (TODO)
- Security review, accessibility pass, crash reporting without health data, privacy policy, store assets, staged rollout, VPS with Nginx and TLS, Expo development build.
- Manual: store accounts, domain, legal text, VPS access.

Audit 2026-12-29 (Phase 0/1/2 vs CLAUDE.md, code-verified): added time-limited share links (migration 0016, 24h default, consent-gated, public read-only summary), documents/timeline search, profile PDF export, sample labeling on review/saved/list/detail, home order per spec, motion cap 250ms, 48px hit areas. Biometric lock still missing, needs expo-local-authentication approval. Real Gemini call still unverified: cleaned JSON schema request, safe error-message logging, dev script `python -m app.scripts.test_gemini_sample` for one bundled synthetic sample; owner runs it with his key/model.

Phase 4 backend code-complete 2026-12-29 (migration 0018, RLS all new tables): verified pharmacist queue with identity hidden, approve/correct/unreadable, history and analytics; drug alerts search/report plus admin CSV/JSON import requiring source_url and alert_date; consent-based donors with hidden phone until accept, DONOR_INTERVAL_DAYS=90 default, block/report; aid directory admin CRUD requiring source and verified date; admin overview. Export version 4 and account deletion cover the new tables. Owner manual: alembic upgrade head, verify pharmacists as admin, import real DRAP alerts and aid data with sources, medical reviewer confirms donor interval, phone/dev-build push test.

Audit 2026-12-30 (Phases 0-5 vs CLAUDE.md): free tier with AI_PROVIDER=gemini and key/model now uses the real Gemini extractor for bundled samples only (guard unchanged, mock fallback without key, paid without key 503); dental radiograph document links on tooth records and treatment plans (migration 0021, profile-owned radiograph validated) and recall reminder push 24h before sittings with dedupe; offline migration SQL test proves every created table has RLS enabled and no client policies, CI migrations job runs alembic upgrade head on empty Postgres plus check_rls; other-user denied tests cover profiles/documents/prescriptions/vitals/followups/consents/clinics/dental/student/pharmacist/donors/admin routes. Phase 6 not started. NOT TESTED ON PHONE: real Gemini sample call with owner key/model, push delivery, live queue second device, Arabic RTL full mirror.

Biometric lock added 2026-12-30 with owner-approved expo-local-authentication ~58.0.3: settings toggle (hardware+enrollment required), lock on launch and resume from background when signed in, device passcode fallback, emergency screen accessible without unlock, unavailable authentication unlocks with a warning instead of trapping the user. NOT TESTED ON PHONE: Face ID needs a development build; test fingerprint/face, cancel/retry, background resume and emergency access on device.
