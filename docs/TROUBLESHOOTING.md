# Troubleshooting

[简体中文](zh-CN/USAGE.md#常见问题)

| Symptom | What to check |
|---|---|
| Popup cannot identify the video | Reload the video page after installing or updating, begin playback, and open the popup again. |
| HD is unavailable | The list depends on eligible streams in the current playback session. Try starting playback at the desired quality and reopening the popup. |
| Link expired or request failed | Reopen the popup on the video page to obtain a fresh set of formats. |
| ETA missing | The extension needs enough recent progress to estimate this phase. |
| Folder confirmation fails | Check the folder you selected in Chrome's save dialog. Confirming the folder is independent of completing the save. |
| Disk space is low | Separate tracks may use temporary browser storage in addition to the output file. Cancel the job and free space before retrying. |
| Download interrupted | Start a new job after closing the interrupted save tab. A pause lasts only while that job remains open. |

If Chrome or the save tab closed unexpectedly, open **Temporary files** in the toolbar popup. Review the space used by interrupted jobs and choose **Clear interrupted downloads** to reclaim it. Active jobs, saved videos, and preferences are outside this cleanup. [Privacy details](../PRIVACY.md)
