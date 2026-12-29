# Blur threshold tuning

The prescription blur check rejects a photo before it is stored when its
score is below `BLUR_THRESHOLD` in `apps/api/.env` (default 100). The score
is the variance of a signed Laplacian at 512 px width; sharper photos score
higher. The default was calibrated on synthetic images and the bundled
samples (about 3400-4600), not on real phone photos, so tune it after phone
testing.

## Steps

1. On the phone, take several real prescription photos in good light that a
   person can read easily (sharp set), and several deliberately blurry or
   out-of-focus ones that are hard to read (blurry set). Use synthetic or
   sample prescriptions, not real patient documents, while `GEMINI_TIER=free`.
2. Copy the photos to the computer running the API.
3. Score them:

   ```bash
   cd apps/api
   .venv/bin/python -m app.scripts.blur_score sharp/*.jpg blurry/*.jpg
   ```

   Each line prints the score and whether it passes the current threshold.
4. Pick a threshold between the lowest sharp score and the highest blurry
   score, closer to the blurry end so readable photos are not rejected. If
   the sets overlap, keep the threshold low (rejecting only clearly unreadable
   photos) and rely on the review screen.
5. Set `BLUR_THRESHOLD=<value>` in `apps/api/.env` and restart the API.
6. Retest on the phone: a sharp photo must be accepted and a blurry one must
   show the retake message. Record the chosen value and the scores behind it
   in PROGRESS.md.
