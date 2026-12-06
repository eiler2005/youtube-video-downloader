<h1 align="center">
  <img src="docs/assets/youtube-video-downloader-hero.jpg" alt="YouTube video downloader — Media Saver for Chrome" width="1280">
</h1>

<p align="center"><strong>Free, open-source YouTube video downloader for Chrome.</strong><br>
Save eligible video as MP4 or WebM with audio. Choose the quality, save to your folder, and see how long is left.</p>
<p align="center">
  <a href="https://github.com/eiler2005/youtube-video-downloader/releases/latest/download/media-saver-chrome.zip"><strong>Download for Chrome (.zip)</strong></a>
  · <a href="#install">Installation guide</a>
  · <a href="README.ru.md">Русский</a>
  · <a href="README.zh-CN.md">简体中文</a>
</p>
<p align="center">
  <a href="https://github.com/eiler2005/youtube-video-downloader/actions/workflows/ci.yml"><img src="https://github.com/eiler2005/youtube-video-downloader/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  · <a href="LICENSE">MIT license</a>
</p>

- **Choose the quality and format.** Available tracks can include 720p or 1080p.
- **Keep control of the download.** See progress and estimated time remaining, and pause, resume, or cancel from the save tab.
- **Save straight to the folder you choose.** Chrome combines separate audio and video tracks locally when needed.

## See it in action

[![Watch the 20-second demo of selecting 720p, saving an MP4, and playing the saved file](docs/assets/demo-preview.jpg)](https://github.com/eiler2005/youtube-video-downloader/releases/download/v0.3.5/youtube-video-downloader-demo-v2.mp4)

[Watch the MP4 demo](https://github.com/eiler2005/youtube-video-downloader/releases/download/v0.3.5/youtube-video-downloader-demo-v2.mp4) · [How the demo was recorded](docs/demo/README.md)

## Install

1. Download `media-saver-chrome.zip` and extract it to a permanent folder.
2. Open `chrome://extensions` in Chrome 131 or later and enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin **Media Saver** in Chrome and reload the existing YouTube tab. The extension and all features are free.

GitHub Releases is the distribution channel for installs and updates. [Update and verification instructions](docs/INSTALL.md)

## Save a video

1. Open a video and begin playback. Click the extension icon.
2. Select an available quality and click **Download**.
3. In the save tab, click **Save file**, then pick a filename and folder.
4. Keep that tab open until it shows **Video saved**. Use **Pause**, **Resume**, or **Cancel** while it is open.

720p and 1080p appear when eligible streams are available. The file size and time remaining may be estimates. For some videos Chrome combines separate audio and video tracks locally. See the [usage guide](docs/USAGE.md) and [troubleshooting](docs/TROUBLESHOOTING.md).

## How it works

![Illustrated workflow. Choose quality, save in Chrome, then play the file from your folder.](docs/assets/how-it-works.jpg)

| What you do | What Media Saver does |
|---|---|
| Open the toolbar on a playing video | Reads playback information for that video and lists available quality and format options. |
| Choose 720p, 1080p, or a lower option and pick a destination | Writes a combined stream directly when available. It combines separate video and audio tracks on your device when needed. |
| Wait for **Video saved** | Shows progress, an ETA when measurable, and the actual filename once Chrome finishes writing. Pause and resume work while the save tab stays open. |
| Open **Temporary files** in the toolbar | Shows leftover tracks in Chrome storage after an interrupted job and lets you clear them while other downloads continue. |

[Architecture and data flow](docs/ARCHITECTURE.md) · [Privacy and permissions](PRIVACY.md)

## Responsible use

Use a download method permitted by YouTube and make personal copies only when you have the necessary rights to the media. Obtain the required permission before sharing or republishing a copy. For your own uploads, YouTube provides Studio and Google Takeout. Media Saver is independent of YouTube and Google. [YouTube terms](https://www.youtube.com/static?template=terms) · [Export your uploads](https://support.google.com/youtube/answer/56100)

## Privacy and development

The browser makes media requests to Google's video servers and writes to the destination you choose. Combining tracks takes place on your device. The interface supports English and Russian. [Privacy and permissions](PRIVACY.md)

To contribute, run `npm test` with Node.js 22 or later. [Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Changelog](CHANGELOG.md)

## License

The project's original code is [MIT licensed](LICENSE). Bundled dependencies retain their respective licenses and source notices. [Third-party notices](THIRD_PARTY_NOTICES.md)
