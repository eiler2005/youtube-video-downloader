# 安装、更新与卸载

[中文首页](../../README.zh-CN.md) · [English](../INSTALL.md)

## 安装桌面版 Chrome 扩展

1. 确认 Chrome 版本为 131 或更新版本。可以在地址栏输入 `chrome://settings/help` 查看。
2. 下载 `media-saver-chrome.zip`，然后将它解压到一个准备长期保留的文件夹。[下载扩展 ZIP](https://github.com/eiler2005/youtube-video-downloader/releases/latest/download/media-saver-chrome.zip) · [GitHub Releases](https://github.com/eiler2005/youtube-video-downloader/releases/latest)
3. 在 Chrome 地址栏输入 `chrome://extensions`。打开右上角的**开发者模式**（Developer mode），点击**加载已解压的扩展程序**（Load unpacked）。
4. 选择解压后直接包含 `manifest.json` 的文件夹。加载成功后，列表中会出现 **Media Saver**。
5. 点击 Chrome 工具栏的扩展程序图标，将 **Media Saver** 固定到工具栏。刷新安装前已经打开的 YouTube 标签页。

![Chrome 扩展管理页面，显示已开启的开发者模式和“加载已解压的扩展程序”按钮](../assets/chrome-install.jpg)

如果 Chrome 提示找不到清单，请打开解压后的文件夹，确认所选层级下直接有 `manifest.json`。如果下载的是 GitHub 自动生成的 **Source code (zip)**，请回到发布页的 **Assets** 下载 `media-saver-chrome.zip`。

## 校验安装包

可从同一版本的发布页下载 `SHA256SUMS.txt`，放在 ZIP 旁边，然后在该目录执行对应系统的命令。此步骤可用于确认下载的 ZIP 与该版本发布的文件一致。

| 系统 | 命令 |
|---|---|
| macOS | `shasum -a 256 -c SHA256SUMS.txt` |
| Linux | `sha256sum -c SHA256SUMS.txt` |
| Windows PowerShell | `Get-FileHash .\media-saver-chrome.zip -Algorithm SHA256` |

Windows 下，将命令输出的哈希值与 `SHA256SUMS.txt` 中同一文件的值逐位比较，字母大小写可以忽略。

## 更新与卸载

1. 等当前下载结束，再下载并解压最新的 ZIP。
2. 用新版文件替换原安装文件夹中的内容，保留原来的文件夹路径。
3. 回到 `chrome://extensions`，在 **Media Saver** 卡片上点击**重新加载**（Reload）。确认显示的新版本号，然后刷新 YouTube 页面。

卸载时，在同一页面点击 **Media Saver** 卡片上的**移除**（Remove）。如果只想删除下载中断后留下的临时数据，可以使用扩展中的清理入口。[清理临时文件](USAGE.md#清理临时文件)

## 下一步

[使用与故障排除](USAGE.md) · [隐私与权限](PRIVACY.md)
