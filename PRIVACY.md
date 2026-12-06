# Privacy and permissions

[简体中文](docs/zh-CN/PRIVACY.md)

Media Saver has no project-operated processing server or analytics. Chrome sends media requests to Google's video servers. Track combination happens locally.

| Access | Purpose |
|---|---|
| YouTube page script | Keeps recent player metadata in page memory for matching the active video. |
| `activeTab` and `scripting` | Read format information for the active tab when the popup opens. |
| `storage` | Pass the selected job to the save tab using Chrome session storage. The save tab removes the record after reading it. |
| `https://*.googlevideo.com/*` | Verify media responses and retrieve eligible media. |
| Chrome file and folder pickers | Save to a user-selected file and optionally confirm the chosen folder. |

The browser stores the interface language locally. Temporary tracks in origin-private storage are normally removed after completion, cancellation or a handled error. After an abrupt shutdown, use **Temporary files** in the toolbar popup to review and remove interrupted jobs. The cleanup holds a browser lock on each directory, so active jobs are skipped. It accesses only the extension's private browser storage.
