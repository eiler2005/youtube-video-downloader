# Product demo

The 20-second recording uses the real popup and save pages in Chrome, driven by Storygro. A loopback server supplies a synthetic 720p clip with an original test tone. The harness supplies playback metadata and a test save location in Chrome's private storage. The save page writes the MP4 and playback reads back that saved file. The edit mixes the source test tone at the playback cue. The demonstration uses no YouTube account or third-party video.

To reproduce with Node.js 22, Chrome, uv, and an installed [Storygro checkout](https://github.com/eiler2005/Storygro), run these from the root of this repository.

```sh
uv run --with imageio-ffmpeg python docs/demo/render.py sample
node docs/demo/serve.mjs /path/to/Storygro
uv run --with imageio-ffmpeg python docs/demo/render.py
```

Video output is `dist/youtube-video-downloader-demo.mp4`. Recorded frames stay in `docs/demo/.reel/`.

The illustrated workflow was created with built-in GPT Image. The prompt describes three connected stages on a midnight mountain backdrop, with the labels “Choose quality”, “Save in Chrome”, and “Play your file”.
