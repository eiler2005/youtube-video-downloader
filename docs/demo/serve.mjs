import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const extension = new URL("../../extension/", import.meta.url);
const hero = await readFile(new URL("../assets/youtube-video-downloader-hero.jpg", import.meta.url));
const media = await readFile(new URL("../../dist/demo-source.mp4", import.meta.url));
const chromeSetup = `<script>
  const clip = "https://demo.googlevideo.com/videoplayback?id=sample";
  const items = Object.fromEntries(Object.keys({ ...sessionStorage }).map(key => [key, JSON.parse(sessionStorage[key])]));
  Object.assign(window.chrome, {
    tabs: {
      async query() { return [{ id: 1, url: "https://www.youtube.com/watch?v=fixture0001" }]; },
      async create({ url }) { location.href = url; },
    },
    scripting: {
      async executeScript() { return [{ result: {
        id: "fixture0001", title: "Studio colour test",
        formats: [1080, 720].map(height => ({ height, url: clip + height,
          mime: 'video/mp4; codecs="avc1.640028, mp4a.40.2"', length: ${media.length} })),
      } }]; },
    },
    runtime: { getURL(path) { return "/" + path; } },
    storage: { session: {
      async set(record) {
        for (const [key, value] of Object.entries(record)) sessionStorage[key] = JSON.stringify(value);
      },
      async get(key) { return { [key]: items[key] }; },
      async remove(key) { delete sessionStorage[key]; },
    } },
  });
  window.close = () => {};
  const realFetch = fetch.bind(window);
  window.fetch = (url, options) => realFetch(url.startsWith(clip) ? "/media" : url, options);
  let savedHandle;
  window.showSaveFilePicker = async (options) => {
    const root = await navigator.storage.getDirectory();
    savedHandle = await root.getFileHandle(options.suggestedName, { create: true });
    return savedHandle;
  };
</script>`;

const skin = `<style>
  :root { min-height: 100%; color-scheme: light; background: #101725; }
  body { min-height: 540px; }
  body.popup { width: auto; }
  .demo-label { color: #b6c1d5; font: 600 14px system-ui; padding: 18px 24px; }
  .demo-image { position: absolute; width: 465px; left: 36px; top: 125px; border-radius: 12px; }
  .popup main { position: absolute; width: 355px; right: 42px; top: 100px; background: #fff; border-radius: 16px; }
  .job main { margin-top: 20px; color: #222228; }
  .job .toolbar { color: white; }
  #play-saved { position: fixed; top: 10px; right: 24px; color: white; border-color: #b6c1d5; }
  #playback { margin: 6px auto; width: 708px; color: white; }
  #playback h1 { font-size: 24px; margin-bottom: 4px; }
  #playback p { color: #b6c1d5; margin: 0 0 14px; }
  #saved-video { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; background: #000; }
</style>`;
const controls = `<script>
  const quality = document.querySelector("#quality");
  if (quality) quality.addEventListener("click", () => {
    const selected = [...quality.options].find(option => option.textContent.startsWith("720p"));
    if (selected) quality.value = selected.value;
  }, { once: true });
  const play = document.querySelector("#play-saved");
  if (play) {
    const result = document.querySelector("#saved");
    new MutationObserver(() => { play.hidden = result.hidden; }).observe(result, { attributes: true });
    play.onclick = async () => {
      const video = document.querySelector("#saved-video");
      const file = await savedHandle.getFile();
      video.src = URL.createObjectURL(file);
      document.querySelector("#playback-name").textContent = file.name;
      document.querySelector("main").hidden = true;
      play.hidden = true;
      document.querySelector("#playback").hidden = false;
      video.muted = true;
      await video.play();
    };
  }
</script>`;

const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/media") {
    res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": media.length });
    if (req.headers.range !== "bytes=0-") return res.end(media);
    const pieces = 8;
    for (let i = 0; i < pieces; i++) {
      await new Promise(resolve => setTimeout(resolve, i ? 370 : 0));
      res.write(media.subarray(Math.floor(i * media.length / pieces), Math.floor((i + 1) * media.length / pieces)));
    }
    return res.end();
  }
  if (path === "/preview.jpg") return res.writeHead(200, { "Content-Type": "image/jpeg" }).end(hero);
  if (path === "/popup.html" || path === "/job.html") {
    const popup = path === "/popup.html";
    const page = await readFile(new URL(path.slice(1), extension), "utf8");
    const scenery = '<div class="demo-label">MEDIA SAVER &nbsp; / &nbsp; LOCAL BROWSER DEMO</div>' +
      (popup ? '<img class="demo-image" src="/preview.jpg" alt="Project cover">' : '');
    const playback = popup ? '' :
      '<button id="play-saved" type="button" hidden>Demo · Open saved file</button>' +
      '<section id="playback" hidden><h1>Playing the saved file</h1><p id="playback-name"></p>' +
      '<video id="saved-video" loop></video></section>';
    const html = page.replace("</main>", "</main>" + playback)
      .replace(/(<body[^>]*>)/, "$1" + chromeSetup + skin + scenery)
      .replace("</body>", controls + "</body>");
    return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html);
  }
  if (!/^\/(?:[a-z0-9-]+\.mjs|vendor\/[a-z0-9-]+\.min\.mjs|styles\.css|icons\/icon-32\.png)$/.test(path)) {
    return res.writeHead(404).end();
  }
  const data = await readFile(new URL(path.slice(1), extension));
  const type = path.endsWith(".mjs") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "image/png";
  res.writeHead(200, { "Content-Type": type }).end(data);
});
server.listen(4177, "127.0.0.1", () => {
  const storygro = process.argv[2];
  if (!storygro) {
    console.log("Demo at http://127.0.0.1:4177/popup.html");
    return;
  }
  const spec = fileURLToPath(new URL("./recording.capture.yaml", import.meta.url));
  const capture = spawn("npm", ["--prefix", storygro, "run", "storygro", "--", "capture", spec], { stdio: "inherit" });
  capture.on("error", (error) => { console.error(error); process.exitCode = 1; server.close(); });
  capture.on("exit", (code) => { process.exitCode = code ?? 1; server.close(); });
});
