# AI Real Patient Data Checklist

Current state: GEMINI_TIER=free. The free tier processes only bundled synthetic samples; real uploads are rejected for AI. Keep it that way until every item below is done and signed off by the owner with legal advice.

## Before any real document goes to AI
1. Legal review of the current Gemini API terms, including the restriction on clinical/medical use, and written advice on whether prescription transcription is permitted.
2. Move to the paid tier or an enterprise agreement with data-processing terms: no training on inputs, defined retention/deletion, region pinning, sub-processor list, breach notification.
3. Confirm where images are processed and stored, and whether cross-border transfer is lawful for Pakistani patient data and any other launch country.
4. Privacy policy and in-app consent updated to name the provider, purpose (transcription only), retention and withdrawal.
5. Verify the exact model ID in Google AI Studio, run the dev sample script, record output; set GEMINI_MODEL and GEMINI_TIER=paid only then.
6. Keep safeguards: per-field user confirmation, unverified badge, pharmacist review option, null for unreadable fields, no diagnosis or advice in prompts, daily caps, audit logs, no health data in logs or push text.
7. Security review of the upload path: file type/size checks, metadata stripping, private storage, signed URLs, rate limits.
8. Incident plan: provider outage falls back to manual entry; a wrong transcription must be correctable and reportable.
9. Store declarations updated: Play Data safety and Health declaration, Apple privacy labels and third-party AI disclosure with explicit permission.
10. Pilot with synthetic and consented test documents before general rollout; measure field accuracy with pharmacist review.
