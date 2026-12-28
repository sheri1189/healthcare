# Shifora progress

Status words: DONE, IN PROGRESS, TODO. A second column says whether the user has confirmed it on a real phone: NOT TESTED ON PHONE or CONFIRMED. Only the user can set CONFIRMED.

## Summary

| Phase | Status | Phone |
|---|---|---|
| 0 Foundation | DONE | CONFIRMED |
| 0.5 UI and six languages | DONE | CONFIRMED |
| 1 Patient core | DONE (code) | NOT TESTED ON PHONE |
| 2 AI and follow-up | TODO | - |
| 3 Clinic and dentist | TODO | - |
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

## Phase 2: AI and follow-up (IN PROGRESS)

Phase 1 is code complete but NOT confirmed on a phone, so it is not marked verified.

| Step | Scope | Status | Phone |
|---|---|---|---|
| P2-A AI backend | Migration 0007, DocumentExtractor (Gemini + Mock), JSON schema, hash cache, daily cap, jobs table + APScheduler retries, tier guard, sample documents | DONE | NOT TESTED ON PHONE |
| P2-B Duplicate salt rule | Curated sample medicine table (migration 0008), rule-based check | DONE | NOT TESTED ON PHONE |
| P2-C Scan, review and confirm | AI consent, sample picker, capture, extract, review beside image, confirm each medicine | DONE | NOT TESTED ON PHONE |
| P2-D Read aloud | expo-speech templates in six languages, large-text fallback | DONE | NOT TESTED ON PHONE |
| P2-E Follow-ups | Migration 0009, day 3, 7, 14 check-ins, local notification | DONE | NOT TESTED ON PHONE |
| P2-F Caregivers | Migration 0010, profile access, in-app missed-dose and not-synced alerts | DONE | NOT TESTED ON PHONE |
| P2-G Wrap-up | Export and delete cover new tables, Maestro flow, full checks, open risks | DONE | NOT TESTED ON PHONE |

Manual actions for Phase 2: review the current Gemini terms and get legal advice before any real use; set `GEMINI_API_KEY`, `GEMINI_MODEL` and `AI_PROVIDER` in `apps/api/.env`; `GEMINI_TIER=free` accepts only bundled samples.

## Phase 3: Clinic and dentist (TODO)
- Screens: clinic setup, price list, booking, live token, queue, visit form, tooth chart, tooth detail, plan builder, analytics.
- Endpoints: `/clinics`, `/appointments`, `/queue/*`, `/dental/*`, `/analytics/clinic`, admin professional approval.
- Migrations: `professionals`, `clinics`, `clinic_staff`, `price_items`, `appointments`, `queue_tokens`, `visits`, `tooth_records`, `treatment_plans`, `plan_sittings`.
- Tests: queue order, one active token per profile per clinic per day, authorization between clinics.
- Manual: Supabase Realtime enabled, admin verification of professionals.

## Phase 4: Network (TODO)
- Screens: pharmacist queue and review, admin panel (Next.js), alerts search, donors, aid directory.
- Endpoints: `/pharmacist/*`, `/alerts`, `/donors`, `/blood-requests`, `/aid`, admin imports.
- Migrations: `pharmacist_reviews`, `drug_alerts`, `alert_reports`, `donors`, `blood_requests`, `aid_programs`.
- Manual: medical reviewer for the donor interval, DRAP alert data, aid data.

## Phase 5: Student (TODO)
- Screens: quota rings, cases, logbook PDF, supervisor approvals.
- Endpoints: `/student/*`. Migrations: `colleges`, `quota_requirements`, `student_cases`.
- Manual: college and supervisor verification.

## Phase 6: Release (TODO)
- Security review, accessibility pass, crash reporting without health data, privacy policy, store assets, staged rollout, VPS with Nginx and TLS, Expo development build.
- Manual: store accounts, domain, legal text, VPS access.
