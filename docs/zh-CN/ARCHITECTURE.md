# 架构与本地开发

[中文首页](../../README.zh-CN.md) · [English](../ARCHITECTURE.md)

## 从播放页面到本地文件

```mermaid
flowchart LR
  YT["当前 YouTube 视频"] --> Popup["扩展弹窗与格式选择"]
  Popup --> Session["Chrome 会话存储"]
  Session --> Save["保存标签页与文件选择器"]
  Save --> Transfer["直接写入或本机合并轨道"]
  Transfer --> File["用户选定的文件"]
  Transfer -.-> Temp["扩展专用临时存储"]
  Popup -.-> Temp
```

1. **识别当前视频。** 页面脚本将近期播放信息和当前视频关联。弹窗根据可用的媒体数据列出清晰度与容器选项，并检查可直接读取的媒体响应。
2. **传递任务。** 用户点击 **Download** 后，弹窗将所选格式和标题写入 Chrome 会话存储。保存页读取并移除该记录，然后等待用户选择目标文件。
3. **保存或合并。** 对已有音视频的单一媒体文件，扩展检查格式后流式写入。对符合条件的独立轨道，扩展在本地将音频和视频封装到 MP4 或 WebM。部分流式轨道需要在扩展专用的浏览器文件系统中暂存。
4. **提交输出并回收临时文件。** 正常结束后完成写入并显示实际文件名。取消或发生已处理的错误时中止写入并尝试清理。对于异常退出后遗留的目录，弹窗会尝试取得与下载任务相同的浏览器锁，再检查或删除目录。

## 代码入口

| 模块 | 职责 |
|---|---|
| [`sabr-session.js`](../../extension/sabr-session.js) | 在页面上下文中将近期播放元数据和当前视频关联。 |
| [`formats.mjs`](../../extension/formats.mjs)、[`popup.mjs`](../../extension/popup.mjs) | 选择兼容格式、检查可用媒体，并将用户选择传给保存页。 |
| [`job.mjs`](../../extension/job.mjs)、[`download-time.mjs`](../../extension/download-time.mjs) | 管理保存对话框、下载状态、暂停和取消，以及分阶段的进度和耗时估算。 |
| [`media.mjs`](../../extension/media.mjs)、[`sabr.mjs`](../../extension/sabr.mjs)、[`mux.mjs`](../../extension/mux.mjs) | 检查并读取媒体流，在需要时暂存轨道，然后通过 Mediabunny 在本地封装。 |
| [`scratch.mjs`](../../extension/scratch.mjs) | 统计和清理扩展内部的残留任务目录。 |
| [`i18n.mjs`](../../extension/i18n.mjs) | 管理扩展的英语和俄语界面文案。 |

## 本地开发与测试

1. 使用 Node.js 22 或更新版本，从仓库根目录运行 `npm test`。
2. 如果测试没有找到 Chrome，将 `YTMS_CHROME` 设置为 Chrome **可执行文件**的完整路径再运行测试。例如，在 macOS 上可以使用下面的命令。

   ```sh
   YTMS_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm test
   ```

3. 手动验证界面时，建议使用单独的 Chrome 配置文件，将源码中的 `extension/` 作为已解压的扩展加载。改动界面文案时，请同时检查英语和俄语。
4. 构建安装包时，从仓库根目录运行 `python3 scripts/package-release.py`。输出位于 `dist/`，包含安装用 ZIP 和 SHA-256 校验文件。

自动化测试涵盖格式选择、响应校验、MP4 与 WebM 的轨道合并、进度估算、取消和临时文件清理。Chrome 测试使用真实浏览器和本地测试数据，验证扩展界面、浏览器存储和清理锁。测试素材可在本地运行，无需 YouTube 账号。

[如何贡献（英文）](../../CONTRIBUTING.md) · [测试说明（英文）](../TESTING.md) · [发布流程（英文）](../RELEASING.md) · [演示录制流程（英文）](../demo/README.md)
