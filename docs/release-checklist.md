# Shifora Release Checklist (owner steps)

## Accounts and legal
- [ ] Legal entity for store accounts; Play organization account with D-U-N-S; Apple organization enrollment.
- [ ] Privacy policy and terms legal review; publish privacy policy on a public URL; fill operator details.
- [ ] Gemini terms/legal review before real AI data (docs/ai-real-data-checklist.md).
- [ ] Donor interval confirmed by a medical reviewer; medicine/DRAP/aid data imported with source and verified dates.
- [ ] Translation native review for de/ar/fr/es/tr.

## Infrastructure
- [ ] Production Supabase project, migrations applied, private bucket, Realtime on, backups tested.
- [ ] API VPS with Nginx/TLS/systemd per docs/deployment.md; admin deployed; domains and certificates.
- [ ] EAS project, FCM/APNs credentials, production env values set in EAS (not in git).
- [ ] Admin user designated; professionals/pharmacists/students/supervisors/colleges verified; quotas set.

## App verification
- [ ] Phone test Phases 1-5 checklist on Android and iOS, Arabic RTL, large font, dark mode, airplane mode.
- [ ] Dev build push test: caregiver, queue, review, recall.
- [ ] Live token change on a second device.
- [ ] Demo/seed data removed with the removal script after owner approval; reviewer demo account created separately.
- [ ] Screenshots taken from the real app per docs/store-listing.md.

## Store submission
- [ ] Play: Health apps declaration, Data safety, privacy policy URL, account deletion URL, target API level, closed testing if required.
- [ ] Apple: privacy labels, account deletion in app, regulated medical device declaration, demo account for review, age rating.
- [ ] Staged rollout with monitoring; rollback plan ready.
