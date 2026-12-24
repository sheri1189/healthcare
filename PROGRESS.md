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

## Phase 2: AI and follow-up (TODO)
- Screens: capture with crop and blur check, review extraction beside the image, voice playback, check-in, caregiver alerts, duplicate medicine alert.
- Endpoints: `POST /documents/{id}/extract`, `/prescriptions/{id}/confirm`, `/followups`, `/followups/{id}/answer`.
- Migrations: `extractions`, `followups`, `medicines` reference table, `profile_access`.
- Backend: `DocumentExtractor` interface, `GeminiExtractor`, `MockExtractor`, jobs table runner with APScheduler, hash cache, daily cap, `GEMINI_TIER` blocking.
- Tests: tier blocking, mock extractor, unreadable fields stay null, duplicate salt rule, caregiver authorization.
- Manual: review Gemini terms and legal advice, set `GEMINI_API_KEY` and `GEMINI_MODEL`, decide tier.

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
