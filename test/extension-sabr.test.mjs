import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { offers, readPlayer } from "../extension/formats.mjs";
import { probeSabr, readSabrSession, saveSabr } from "../extension/sabr.mjs";
import { VideoPlaybackAbrRequest } from "../extension/vendor/googlevideo.min.mjs";
import { BlobSource, Input, MP4 } from "../extension/vendor/mediabunny.min.mjs";

const id = "fixture0001";
const endpoint = "https://rr1.example.googlevideo.com/videoplayback?id=same&sabr=1";
const fixture = (file) => readFile(new URL("fixtures/" + file, import.meta.url));
const videoTrack = { itag: 136, lastModified: "900", height: 720, mime: 'video/mp4; codecs="avc1.640028"' };
const audioTrack = { itag: 140, lastModified: "901", mime: 'audio/mp4; codecs="mp4a.40.2"' };
const download = { id, videoTrack, audioTrack, extension: "mp4", duration: 2 };

test("captures only an ordinary SABR POST and associates it with the active video", async () => {
  const script = await readFile(new URL("../extension/sabr-session.js", import.meta.url), "utf8");
  const calls = [];
  const window = { fetch(url) { calls.push(url); return Promise.resolve(); } };
  const location = { href: "https://www.youtube.com/watch?v=" + id };
  class Xhr { open() {} send() {} }
  const context = { window, location, URL, Request, Blob, ArrayBuffer, XMLHttpRequest: Xhr, btoa };
  runInNewContext(script, context);
  await window.fetch(endpoint);
  const snapshot = window[Symbol.for("youtube-media-saver.sabr-session")];
  assert.equal(snapshot("same"), undefined);
  await window.fetch(endpoint, { method: "POST", body: new Uint8Array([1, 2, 3]) });
  assert.equal(calls.length, 2);
  const raw = { videoDetails: { videoId: id }, playabilityStatus: { status: "OK" },
    streamingData: { serverAbrStreamingUrl: endpoint } };
  window.ytInitialPlayerResponse = raw;
  context.document = { getElementById() { return null; } };
  const read = () => runInNewContext("(" + readPlayer.toString() + ")()", context);
  assert.equal(read().sabr.body, "AQID");
  raw.streamingData.serverAbrStreamingUrl = endpoint.replace("id=same", "id=distinct");
  assert.equal(read().sabr, undefined);
});

test("SABR offers HD without direct URLs and excludes protected tracks", async () => {
  const session = { endpoint, body: (await fixture("sabr-session.bin")).toString("base64") };
  const capture = readSabrSession(session);
  assert.deepEqual(capture.activeVideo, [136]);
  assert.ok(capture.formatIds.some(({ itag, lastModified }) => itag === 136 && lastModified === "112"));
  assert.equal(readSabrSession({ ...session, endpoint: "https://example.com/videoplayback?sabr=1" }), null);
  assert.equal(readSabrSession({ ...session, body: "not protobuf" }), null);
  const info = { formats: [{ ...videoTrack, itag: 137, height: 1080, protected: true }, videoTrack, audioTrack] };
  assert.deepEqual(offers(info), []);
  const formats = offers(info, { transports: "sabr" });
  assert.equal(formats.length, 1);
  assert.equal(formats[0].height, 720);
  assert.equal(formats[0].audioTrack.itag, 140);
});

test("SABR probes and writes a playable MP4 from two UMP tracks, then removes scratch files", async (t) => {
  const session = { endpoint, body: (await fixture("sabr-session.bin")).toString("base64") };
  const response = await fixture("sabr-response.ump");
  let pendingRequest;
  const requests = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).hostname, "rr1.example.googlevideo.com");
    assert.equal(init.method, "POST");
    const request = VideoPlaybackAbrRequest.decode(init.body);
    assert.equal(request.selectedVideoFormatIds[0].lastModified, "112");
    assert.equal(request.selectedAudioFormatIds[0].lastModified, "113");
    if (pendingRequest) {
      pendingRequest.resolve();
      return new Promise((_, reject) => init.signal.addEventListener("abort",
        () => reject(init.signal.reason), { once: true }));
    }
    return new Response(response, { headers: { "Content-Type": "application/vnd.yt-ump" } });
  });
  const removed = [];
  const originalLocks = Object.getOwnPropertyDescriptor(navigator, "locks");
  Object.defineProperty(navigator, "locks", { configurable: true, value: {
    request: (_name, run) => run(),
  } });
  t.after(() => {
    if (originalLocks) Object.defineProperty(navigator, "locks", originalLocks);
    else delete navigator.locks;
  });
  Object.defineProperty(navigator, "storage", { configurable: true, value: {
    async getDirectory() {
      return {
        async getDirectoryHandle() {
          return {
            async getFileHandle() {
              const chunks = [];
              return {
                async createWritable() {
                  return { async write(chunk) { chunks.push(chunk); }, async close() {}, async abort() {} };
                },
                async getFile() { return new Blob(chunks); },
              };
            },
          };
        },
        async removeEntry(name) { removed.push(name); },
      };
    },
  } });
  t.after(() => { delete navigator.storage; });
  const signal = AbortSignal.timeout(5000);
  await probeSabr(session, download, signal);
  const output = [];
  let committed = false;
  await saveSabr(session, download, {
    async write(chunk) { output.push(chunk); },
    async close() { committed = true; },
    async abort() {},
  }, { extension: "mp4", duration: 2, signal, wait() {}, progress() {} });
  assert.equal(committed, true);
  assert.equal(removed.length, 1);
  assert.ok(requests.mock.callCount() >= 2);
  const bytes = new Uint8Array(Math.max(...output.map(({ position, data }) => position + data.length)));
  for (const { position, data } of output) bytes.set(data, position);
  const file = new Input({ formats: [MP4], source: new BlobSource(new Blob([bytes])) });
  try {
    assert.equal(await (await file.getPrimaryVideoTrack()).getCodec(), "avc");
    assert.equal(await (await file.getPrimaryAudioTrack()).getCodec(), "aac");
    assert.ok(await file.computeDuration() >= 1.9);
  } finally {
    file.dispose();
  }

  pendingRequest = Promise.withResolvers();
  const controller = new AbortController();
  let cancelled = false;
  committed = false;
  const transfer = saveSabr(session, download, {
    async write() {},
    async close() { committed = true; },
    async abort() { cancelled = true; },
  }, { extension: "mp4", duration: 2, signal: controller.signal, wait() {}, progress() {} });
  await pendingRequest.promise;
  controller.abort();
  await assert.rejects(transfer, { name: "AbortError" });
  assert.equal(cancelled, true);
  assert.equal(committed, false);
  assert.equal(removed.length, 2);
});
