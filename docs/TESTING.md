# Testing

Run `npm test` with Node.js 22 or later. On macOS, the Chrome test defaults to the standard Google Chrome application path. Set `YTMS_CHROME` explicitly when Chrome is elsewhere.

The suite covers quality selection, invalid media responses, MP4 and WebM track combination, cancellation, temporary storage cleanup, and time estimates. The browser test runs the real popup and save scripts against local HTTP with extension API fixtures. It uses real browser storage and locks to verify that cleanup skips an active save and unrelated data. The separate release smoke check loads the extracted extension in a clean Chrome profile.

Regenerate the original color-field and tone fixtures using `uv run --with imageio-ffmpeg==0.6.0 python scripts/generate-fixtures.py`. The protocol fixtures are synthetic and do not require a YouTube account.
