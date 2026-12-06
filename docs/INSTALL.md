# Install and update

[简体中文](zh-CN/INSTALL.md)

Requires desktop Chrome 131 or later. [Download the free Chrome ZIP](https://github.com/eiler2005/youtube-video-downloader/releases/latest/download/media-saver-chrome.zip) from [GitHub Releases](https://github.com/eiler2005/youtube-video-downloader/releases/latest).

1. Extract the archive to a permanent folder.
2. Open `chrome://extensions`, enable **Developer mode**, then click **Load unpacked**.
3. Select the extracted folder containing `manifest.json`. Pin the extension and reload any YouTube tab that was already open.

![Chrome extensions page showing Developer mode and Load unpacked](assets/chrome-install.jpg)

Optional integrity check from the directory containing both release assets. Run `shasum -a 256 -c SHA256SUMS.txt` on macOS, or `sha256sum -c SHA256SUMS.txt` on Linux. On Windows, use `Get-FileHash` with SHA256 and compare it with the published value.

To update, finish open jobs, download the new ZIP, replace the contents of the same installation folder, then click **Reload** on the extension card. Verify its version and reload the video tab. To uninstall, use **Remove** on the extension card.
