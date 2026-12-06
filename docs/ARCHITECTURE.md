# Architecture

[简体中文](zh-CN/ARCHITECTURE.md)

```mermaid
flowchart LR
  Page["YouTube tab and recent playback metadata"] --> Popup["Toolbar popup and format selection"]
  Popup --> Session["Chrome session storage"]
  Session --> Job["Save tab and file picker"]
  Job --> Copy["Direct write or local track combination"]
  Copy --> File["User-selected file"]
  Copy -. "Some separate tracks" .-> Scratch["Chrome-private temporary storage"]
  Popup -. "Review and clear interrupted jobs" .-> Scratch
```

- `sabr-session.js` runs in the page context and associates recent player request metadata with the current source.
- `formats.mjs` builds compatible offers. `popup.mjs` verifies direct offers where available and hands a selected job to the save tab.
- `job.mjs` reads and removes the job record, then coordinates file selection, cancellation, progress, and folder confirmation.
- `media.mjs` validates and streams direct files. `sabr.mjs` processes eligible separate streams and can stage tracks in the extension's origin-private filesystem. `mux.mjs` combines tracks locally with Mediabunny.
- `download-time.mjs` measures progress by phase. `i18n.mjs` contains English and Russian messages.
- `scratch.mjs` scans only temporary track directories. Each save holds a browser lock for its directory from creation through removal. The popup uses the same lock when inspecting or cleaning up interrupted jobs.

File writes are finalized on completion. Cancel and handled failures abort writes and clean up temporary tracks. See [privacy](../PRIVACY.md) for what persists across sessions.
