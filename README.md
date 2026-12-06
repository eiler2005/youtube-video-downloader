# Media Saver

[Русский](README.ru.md) · [简体中文](README.zh-CN.md)

Save eligible YouTube videos with audio as MP4 or WebM in desktop Chrome. Choose an available quality and a destination, then follow progress in a separate tab. **Free to use, with every feature included.**

[Download the Chrome ZIP from GitHub Releases](https://github.com/eiler2005/youtube-video-downloader/releases/latest)

## Install

1. Download `media-saver-chrome-vX.Y.Z.zip` from the release assets and extract it to a permanent folder.
2. Open `chrome://extensions` in Chrome 131 or later and enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin Media Saver and reload the existing YouTube tab.

GitHub Releases is the distribution channel for installs and updates. [Update and verification instructions](docs/INSTALL.md)

## Save a video

1. Open a video and begin playback. Click the extension icon.
2. Select an available quality and click **Download**.
3. In the save tab, click **Save file**, then pick a filename and folder.
4. Keep that tab open until it shows **Video saved**. Use **Pause**, **Resume**, or **Cancel** while it is open.

720p and 1080p appear when eligible streams are available. The file size and time remaining may be estimates. For some videos Chrome combines separate audio and video tracks locally. See the [usage guide](docs/USAGE.md) and [troubleshooting](docs/TROUBLESHOOTING.md).

## Responsible use

Use a download method permitted by YouTube and make personal copies only when you have the necessary rights to the media. Obtain the required permission before sharing or republishing a copy. For your own uploads, YouTube provides Studio and Google Takeout. Media Saver is independent of YouTube and Google. [YouTube terms](https://www.youtube.com/static?template=terms) · [Export your uploads](https://support.google.com/youtube/answer/56100)

## Privacy and development

The browser makes media requests to Google's video servers and writes to the destination you choose. Combining tracks takes place on your device. The interface supports English and Russian. [Privacy and permissions](PRIVACY.md)

To contribute, run `npm test` with Node.js 22 or later. [Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Changelog](CHANGELOG.md)

## License

The project's original code is [MIT licensed](LICENSE). Bundled dependencies retain their respective licenses and source notices. [Third-party notices](THIRD_PARTY_NOTICES.md)
