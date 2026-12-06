import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const chrome = process.env.YTMS_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const extension = new URL("../extension/", import.meta.url);
const id = "download-00000000-0000-4000-8000-000000000000";
const popupSetup = `<script>
  const url = "https://test.googlevideo.com/videoplayback?id=";
  const format = height => ({
    height, url: url + height, length: 1328, mime: 'video/mp4; codecs="avc1.640028, mp4a.40.2"',
  });
  window.chrome.tabs = {
    async query() { return [{ id: 1, url: "https://www.youtube.com/watch?v=fixture0001" }]; },
    async create({ url }) { location.href = url.replace("/job.html#", "/job.html?denied#"); },
  };
  window.chrome.scripting = {
    async executeScript() { return [{ result: {
      id: "fixture0001", title: "Test video: original title", formats: [format(360), format(720), format(1080)],
    } }]; },
  };
  window.chrome.runtime = { getURL(path) { return "/" + path; } };
  window.chrome.storage = { session: {
    async set(record) {
      const job = Object.values(record)[0];
      if (job.height !== 720 || job.name !== "Test video original title.mp4" ||
          job.title !== "Test video: original title" || job.video !== url + "720") {
        throw new Error("Incorrect download details");
      }
      sessionStorage.setItem("job", JSON.stringify(job));
    },
    async remove() {},
  } };
  window.close = () => {};
  const request = window.fetch.bind(window);
  window.fetch = (url, options) => request(url.endsWith("360") ? "/denied" : "/video", options);
</script>`;

const popupVerify = `<script type="module">
  const quality = document.querySelector("#quality");
  const download = document.querySelector("#download");
  try {
    for (let attempt = 0; quality.hidden && attempt < 100; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    const labels = [...quality.options].map(option => option.textContent.split(" · ")[0]);
    if (labels.join(",") !== "1080p,720p" || quality.hidden || download.hidden) {
      throw new Error("Unexpected quality list: " + labels.join(","));
    }
    if (document.documentElement.lang !== "en" || download.textContent !== "Download") throw new Error("English is not the default");
    const root = await navigator.storage.getDirectory();
    const stale = "ytms-sabr-00000000-0000-4000-8000-000000000001";
    const active = "ytms-sabr-00000000-0000-4000-8000-000000000002";
    const other = "unrelated";
    for (const name of [stale, active, other]) {
      const directory = await root.getDirectoryHandle(name, { create: true });
      const file = await (await directory.getFileHandle("video", { create: true })).createWritable();
      await file.write(new Uint8Array(1024 * 1024));
      await file.close();
    }
    const locked = Promise.withResolvers();
    const release = Promise.withResolvers();
    const operation = navigator.locks.request(active, () => {
      locked.resolve();
      return release.promise;
    });
    await locked.promise;
    try {
      const scratch = document.querySelector("#scratch");
      const clean = document.querySelector("#scratch-clean");
      const status = document.querySelector("#scratch-status");
      const waitFor = async (condition) => {
        for (let attempt = 0; attempt < 100; attempt++) {
          if (condition()) return;
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        throw new Error(status.textContent);
      };
      scratch.open = true;
      await waitFor(() => !clean.hidden && !clean.disabled);
      if (!status.textContent.includes("use 1 MiB")) throw new Error(status.textContent);
      clean.click();
      await waitFor(() => clean.hidden && !clean.disabled);
      if (!status.textContent.includes("Cleared 1 MiB")) throw new Error(status.textContent);
      const names = [];
      for await (const name of root.keys()) names.push(name);
      if (names.includes(stale) || !names.includes(active) || !names.includes(other)) {
        throw new Error("Cleanup deleted the wrong entries");
      }
    } finally {
      release.resolve();
      await operation;
    }
    quality.selectedIndex = 1;
    const language = document.querySelector("#language");
    language.value = "ru";
    language.dispatchEvent(new Event("change"));
    if (download.textContent !== "Скачать" || quality.selectedIndex !== 1) {
      throw new Error("Russian switch: " + download.textContent + ", index " + quality.selectedIndex +
        ", lang " + document.documentElement.lang);
    }
    download.click();
  } catch (error) {
    await request("/result", { method: "POST", body: String(error.stack) });
  }
</script>`;

const setup = `<script>
  const denied = new URLSearchParams(location.search).has("denied");
  window.chrome.storage = { session: {
    async get(key) { return { [key]: JSON.parse(sessionStorage.getItem("job")) }; },
    async remove() {},
  } };
  const request = window.fetch.bind(window);
  window.fetch = (url, options) => request(denied ? "/denied" : "/video", options);
  let picked = false;
  let handle;
  let outputDirectory;
  let wrongDirectory;
  let directoryChoices = 0;
  window.showSaveFilePicker = async (options) => {
    if (options.suggestedName !== "Test video original title.mp4") throw new Error("Suggested filename differs from title");
    picked = true;
    const root = await navigator.storage.getDirectory();
    outputDirectory = await root.getDirectoryHandle("Saved videos", { create: true });
    wrongDirectory = await root.getDirectoryHandle("Other videos", { create: true });
    handle = await outputDirectory.getFileHandle("Renamed by the user.mp4", { create: true });
    return handle;
  };
  window.showDirectoryPicker = async ({ startIn, mode }) => {
    if (startIn !== handle || mode !== "read") throw new Error("Incorrect directory-picker options");
    return directoryChoices++ === 0 ? wrongDirectory : outputDirectory;
  };
</script>`;

const verify = `<script type="module">
  const status = document.querySelector("#status");
  const start = document.querySelector("#start");
  const wait = async (condition) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (condition()) return;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw new Error(status.textContent);
  };
  try {
    if (denied) {
      await wait(() => status.textContent.includes("HTTP 403"));
      if (!start.hidden || picked) throw new Error("Server rejection offered a save dialog");
      location.href = "/job.html?allowed#${id}";
    } else {
      await wait(() => !start.hidden);
      if (document.documentElement.lang !== "ru" || start.textContent !== "Сохранить файл") {
        throw new Error("Saved language was not applied to the save tab");
      }
      const language = document.querySelector("#language");
      language.value = "en";
      language.dispatchEvent(new Event("change"));
      start.click();
      await wait(() => /^\\d+ sec$/.test(document.querySelector("#remaining").textContent));
      if (document.querySelector("#percent").hidden) throw new Error("Missing progress percentage");
      await wait(() => status.textContent.startsWith("Video saved"));
      const text = id => document.getElementById(id).textContent;
      if (document.querySelector("#download-time").hidden || text("elapsed-label") !== "Download time") {
        throw new Error("Completed download is missing its duration");
      }
      const folder = document.querySelector("#folder");
      if (text("title") !== "Test video: original title" || text("format") !== "720p · MP4" ||
          text("saved-file") !== "Renamed by the user.mp4" || document.querySelector("#saved").hidden ||
          text("saved-folder") !== "Folder selected in Chrome’s save dialog") {
        throw new Error("Incorrect file summary");
      }
      folder.click();
      await wait(() => !document.querySelector("#folder-message").hidden);
      if (text("saved-folder") !== "Folder selected in Chrome’s save dialog") {
        throw new Error("Accepted a folder that does not contain the file");
      }
      folder.click();
      await wait(() => text("saved-folder") === "Saved videos");
      const saved = new Uint8Array(await (await handle.getFile()).arrayBuffer());
      const source = new Uint8Array(await (await request("/video")).arrayBuffer());
      if (!picked || saved.length !== source.length || !saved.every((byte, index) => byte === source[index])) {
        throw new Error("Saved file differs from the media");
      }
      await request("/result", { method: "POST", body: "ok" });
    }
  } catch (error) {
    await request("/result", { method: "POST", body: String(error.stack) });
  }
</script>`;

test("Chrome saves a verified HD offer and reports the title, actual filename, and confirmed folder", {
  skip: !existsSync(chrome), timeout: 20000,
}, async () => {
  const profile = await mkdtemp(join(tmpdir(), "ytms-extension-"));
  const result = Promise.withResolvers();
  const video = await readFile(new URL("fixtures/video-only.mp4", import.meta.url));
  const job = await readFile(new URL("job.html", extension), "utf8");
  const popup = await readFile(new URL("popup.html", extension), "utf8");
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname === "/result") {
      let body = "";
      for await (const chunk of req) body += chunk;
      res.writeHead(204).end();
      result.resolve(body);
    } else if (pathname === "/denied") {
      res.writeHead(403, { "Content-Type": "text/plain" }).end("access denied");
    } else if (pathname === "/video") {
      res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": video.length });
      if (req.headers.range === "bytes=0-") {
        res.write(video.subarray(0, Math.floor(video.length / 4)));
        setTimeout(() => res.write(video.subarray(Math.floor(video.length / 4), Math.floor(video.length / 2))), 1150);
        setTimeout(() => res.end(video.subarray(Math.floor(video.length / 2))), 1750);
      } else res.end(video);
    } else if (pathname === "/job.html") {
      const page = job.replace('<script type="module" src="job.mjs"></script>',
        setup + '<script type="module" src="job.mjs"></script>' + verify);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page);
    } else if (pathname === "/popup.html") {
      const page = popup.replace('<script type="module" src="popup.mjs"></script>',
        popupSetup + '<script type="module" src="popup.mjs"></script>' + popupVerify);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page);
    } else if (/^\/(?:[a-z0-9-]+|vendor\/(?:mediabunny|googlevideo)\.min)\.mjs$/.test(pathname)) {
      res.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(new URL(pathname.slice(1), extension)));
    } else if (pathname === "/styles.css" || pathname === "/icons/icon-32.png") {
      res.writeHead(200, { "Content-Type": pathname.endsWith(".css") ? "text/css" : "image/png" })
        .end(await readFile(new URL(pathname.slice(1), extension)));
    } else {
      res.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const page = "http://127.0.0.1:" + server.address().port + "/popup.html";
  const browser = spawn(chrome, ["--headless", "--no-first-run", "--disable-background-networking",
    "--user-data-dir=" + profile, page], { stdio: "ignore" });
  browser.once("error", result.reject);
  browser.once("exit", () => result.reject(new Error("Chrome exited before completing the test")));
  const timer = setTimeout(() => result.reject(new Error("Chrome test timed out")), 15000);
  try {
    assert.equal(await result.promise, "ok");
  } finally {
    clearTimeout(timer);
    if (browser.pid && browser.exitCode === null && browser.signalCode === null) {
      browser.kill();
      await once(browser, "exit");
    }
    await new Promise(resolve => server.close(resolve));
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
  }
});
