# Media Saver · YouTube 视频下载扩展

[English](README.md) · [Русский](README.ru.md)

Media Saver 是一款免费、开源的桌面版 Chrome 扩展。它可以将符合条件的 YouTube 视频保存为带声音的 MP4 或 WebM。你可以选择当前视频可用的清晰度，查看进度和预计剩余时间，并将文件保存到自己指定的文件夹。

[下载 Chrome 扩展 ZIP](https://github.com/eiler2005/youtube-video-downloader/releases/latest/download/media-saver-chrome.zip) · [安装与更新](docs/zh-CN/INSTALL.md) · [使用与故障排除](docs/zh-CN/USAGE.md)

需要桌面版 Chrome 131 或更新版本。扩展界面提供英语和俄语，本页及链接中的指南采用简体中文。安装包和更新统一通过 GitHub Releases 提供。扩展的所有功能均免费。

## 视频演示

这段 20 秒的演示展示了如何选择 720p、查看下载进度，以及播放保存后的《Alpine dusk》。点击下方播放器即可观看。

https://github.com/user-attachments/assets/e304d109-42f7-4f82-b51a-1d2262527952

## 快速开始

1. 下载并解压 `media-saver-chrome.zip`，将文件保留在固定位置。
2. 打开 `chrome://extensions`，开启**开发者模式**，点击**加载已解压的扩展程序**，选择直接包含 `manifest.json` 的文件夹。
3. 在 Chrome 工具栏固定 **Media Saver**。刷新已打开的 YouTube 页面，开始播放视频，再点击扩展图标。
4. 选择可用的清晰度，点击 **Download**（下载）。在新标签页点击 **Save file**（保存文件），确认文件名和位置。
5. 保持保存标签页打开。出现 **Video saved**（视频已保存）后，可从所选位置打开文件。

## 工作原理

扩展读取当前视频的播放信息并列出可用格式。如果视频和音频已在同一个文件中，扩展会直接写入该文件。如果它们是独立的兼容轨道，扩展会在本机合并。部分下载会在 Chrome 的扩展专用存储中暂存轨道。下载意外中断后，可以打开 **Temporary files**（临时文件）查看和清理残留数据。

| 我想了解 | 中文文档 |
|---|---|
| 安装、校验 ZIP、更新或卸载 | [安装与更新](docs/zh-CN/INSTALL.md) |
| 文件存在哪、如何暂停、为什么只有 360p | [使用与故障排除](docs/zh-CN/USAGE.md) |
| Chrome 权限、网络请求和本地存储 | [隐私与权限](docs/zh-CN/PRIVACY.md) |
| 下载流程、代码结构、本地开发与测试 | [架构与开发](docs/zh-CN/ARCHITECTURE.md) |

## 合理使用与许可

请使用 YouTube 允许的下载方式，并仅在拥有所需内容权利时保存个人副本。分享或重新发布前，请取得所需授权。若要导出自己上传的内容，可以使用 YouTube 工作室或 Google 导出。本项目独立于 YouTube 和 Google。[YouTube 服务条款](https://www.youtube.com/static?template=terms) · [导出自己上传的视频](https://support.google.com/youtube/answer/56100?hl=zh-Hans)

项目原创代码采用 MIT 许可证。随附的第三方依赖保留各自的许可证和署名。[MIT 许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md) · [版本记录（英文）](CHANGELOG.md)
