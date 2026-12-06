import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { readPlayer, mediaUrl, offers, fileName } from "../extension/formats.mjs";
import { muxTracks } from "../extension/mux.mjs";
import { inspectMedia, saveSingle, verifyOffers } from "../extension/media.mjs";
import { BlobSource, Input, MP4, WEBM, UrlSource } from "../extension/vendor/mediabunny.min.mjs";

const id = "sPoJYG3N9Es";
const media = "https://rr1---sn.example.googlevideo.com/videoplayback";
const video = (height, query, mime = 'video/mp4; codecs="avc1.640028"') =>
  ({ url: media + "?" + query, height, mime, length: 1000, bitrate: 1000 });
const audio = { url: media + "?id=audio", mime: 'audio/mp4; codecs="mp4a.40.2"', length: 500 };

test("manifest opens a browser-only MV3 extension with local modules", async () => {
  const root = new URL("../extension/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("manifest.json", root)));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, "Media Saver");
  assert.equal(manifest.action.default_title, manifest.name);
  assert.deepEqual(manifest.action.default_icon, {
    "16": manifest.icons["16"],
    "32": manifest.icons["32"],
  });
  assert.deepEqual(Object.keys(manifest.icons), ["16", "32", "48", "128"]);
  for (const [size, path] of Object.entries(manifest.icons)) {
    const png = await readFile(new URL(path, root));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.subarray(12, 16).toString("ascii"), "IHDR");
    assert.equal(png.readUInt32BE(16), Number(size));
    assert.equal(png.readUInt32BE(20), Number(size));
  }
  assert.ok(manifest.permissions.includes("activeTab"));
  assert.ok(!manifest.permissions.includes("cookies"));
  assert.deepEqual(manifest.host_permissions, ["https://*.googlevideo.com/*"]);
  for (const page of [manifest.action.default_popup, "job.html"]) {
    const html = await readFile(new URL(page, root), "utf8");
    for (const [, source] of html.matchAll(/src="([^"]+)"/g)) {
      assert.ok(!source.includes("://"));
      await readFile(new URL(source, root));
    }
  }
});

test("inspects only the response for the current page and keeps both matching player responses", () => {
  const response = (videoId, formats) => ({
    videoDetails: { videoId, title: "Test", lengthSeconds: "12" },
    playabilityStatus: { status: "OK" }, streamingData: { formats },
  });
  globalThis.location = { href: "https://www.youtube.com/watch?v=" + id };
  globalThis.document = { getElementById: () => ({
    getPlayerResponse: () => response(id, [{ mimeType: audio.mime, url: audio.url }]),
  }) };
  globalThis.window = { ytInitialPlayerResponse: response("notCurrent1", [
    { mimeType: "video/mp4", url: media + "?stale" },
  ]) };
  try {
    assert.deepEqual(readPlayer().formats.map((item) => item.url), [audio.url]);
    window.ytInitialPlayerResponse = response(id, [{ mimeType: "video/mp4", url: media + "?current" }]);
    assert.deepEqual(readPlayer().formats.map((item) => item.url), [audio.url, media + "?current"]);
  } finally {
    delete globalThis.window;
    delete globalThis.location;
    delete globalThis.document;
  }
});

test("selects 1080 and 720, prefers a single combined stream, and rejects unrelated sources", () => {
  const combined = video(720, "id=combined", 'video/mp4; codecs="avc1.4d001f, mp4a.40.2"');
  const tracks = [video(720, "id=video"), video(1080, "id=hd"), video(480, "id=low"), combined, audio];
  assert.deepEqual(offers({ formats: tracks }).map(({ height, audio: sound, size }) => [height, sound, size]),
    [[1080, audio.url, 1500], [720, null, 1000], [480, audio.url, 1500]]);
  assert.deepEqual(offers({ formats: [video(480, "id=low"), audio] }).map(({ height }) => height), [480]);
  assert.deepEqual(offers({ formats: [{ ...combined, protected: true }, video(720, "id=silent")] }), []);
  assert.equal(mediaUrl(media + "?range=0-1023"), null);
  assert.equal(mediaUrl(media + "?sq=1"), null);
  assert.equal(mediaUrl(media + "?expire=1"), null);
  assert.equal(mediaUrl("https://googlevideo.com.example.net/videoplayback"), null);
  assert.equal(mediaUrl("https://other.example/videoplayback"), null);
  assert.equal(fileName("../My video: test?"), "My video test.mp4");
});

test("keeps WebM and AV1 HD offers above a combined 360p MP4", () => {
  const webmAudio = { ...audio, url: media + "?id=opus", mime: 'audio/webm; codecs="opus"' };
  const webmVideo = video(1080, "id=vp9", 'video/webm; codecs="vp09.00.40.08"');
  const av1Video = video(720, "id=av1", 'video/mp4; codecs="av01.0.05M.08"');
  const low = video(360, "id=360", 'video/mp4; codecs="avc1.4d401e, mp4a.40.2"');
  assert.deepEqual(offers({ formats: [low, webmVideo, av1Video, audio, webmAudio] })
    .map(({ height, extension, audio }) => [height, extension, audio]),
  [[1080, "webm", webmAudio.url], [720, "mp4", audio.url], [360, "mp4", null]]);
  assert.equal(fileName("Test", "webm"), "Test.webm");
  assert.equal(mediaUrl(media + "?sabr=1"), null);
});

test("uses the YouTube title as the filename with a filesystem-safe extension", () => {
  assert.equal(fileName("Как устроен ИИ — выпуск № 1"), "Как устроен ИИ — выпуск № 1.mp4");
  assert.equal(fileName("CON"), "_CON.mp4");
  assert.equal(fileName("///"), "YouTube.mp4");
  assert.equal(fileName("🎬".repeat(100)), "🎬".repeat(61) + ".mp4");
});

test("checks server status and bytes before saving a complete progressive file", async (t) => {
  const [mp4] = await fixtures();
  const fetch = t.mock.method(globalThis, "fetch", async (url, { headers }) => {
    if (url === "forbidden") return new Response("Unavailable", { status: 403 });
    if (url === "text") return new Response("This is a CDN error");
    if (url === "fake") return new Response("This is a CDN error", {
      headers: { "Content-Type": "video/mp4" },
    });
    assert.ok(["bytes=0-4095", "bytes=0-"].includes(headers.Range));
    const end = url === "partial" ? 15 : mp4.length - 1;
    return new Response(mp4.subarray(0, end + 1), { status: 206, headers: {
      "Content-Type": "video/mp4",
      "Content-Range": "bytes 0-" + end + "/" + mp4.length,
    } });
  });
  const signal = AbortSignal.timeout(5000);
  await assert.rejects(inspectMedia("forbidden", "mp4", signal), /HTTP 403/);
  await assert.rejects(inspectMedia("text", "mp4", signal), /without video/);
  await assert.rejects(inspectMedia("fake", "mp4", signal), /valid MP4/);
  await inspectMedia("video", "mp4", signal);
  const output = destination();
  let fraction;
  await saveSingle("video", "mp4", output, { signal, wait() {}, progress(_bytes, value) { fraction = value; } });
  assert.deepEqual(Buffer.concat(output.chunks), mp4);
  assert.equal(output.saved, true);
  assert.equal(fraction, 1);
  for (const url of ["partial", "fake"]) {
    const badOutput = destination();
    await assert.rejects(saveSingle(url, "mp4", badOutput, { signal, wait() {}, progress() {} }));
    assert.equal(badOutput.aborted, true);
    assert.equal(badOutput.saved, false);
    assert.equal(badOutput.chunks.length, 0);
  }
  assert.equal(fetch.mock.callCount(), 7);
});

test("verifies fallbacks for each quality and checks shared audio only once", async (t) => {
  const [mp4] = await fixtures();
  const denied = media + "?id=denied";
  const fake = media + "?id=fake";
  const combined = 'video/mp4; codecs="avc1.640028, mp4a.40.2"';
  const fetch = t.mock.method(globalThis, "fetch", async (url) => {
    if (url === denied) return new Response("Forbidden", { status: 403 });
    return new Response(url === fake ? "HTML page" : mp4, { headers: { "Content-Type": "video/mp4" } });
  });
  const candidates = offers({ formats: [
    video(1080, "id=denied", combined), video(1080, "id=1080"),
    video(720, "id=720"), video(360, "id=fake", combined), audio,
  ] }, { all: true });
  const { formats } = await verifyOffers(candidates, AbortSignal.timeout(5000));
  assert.deepEqual(formats.map(({ height, video }) => [height, video]), [
    [1080, media + "?id=1080"], [720, media + "?id=720"],
  ]);
  assert.equal(fetch.mock.calls.filter(({ arguments: args }) => args[0] === audio.url).length, 1);
  const result = await verifyOffers(candidates.filter(({ video }) => video === denied), AbortSignal.timeout(5000));
  assert.deepEqual(result.formats, []);
  assert.match(result.failure.message, /HTTP 403/);
});

test("writes a WebM with both VP9 and Opus tracks", async () => {
  const sources = await Promise.all(["video-only.webm", "audio-only.webm"].map(async (name) =>
    new BlobSource(new Blob([await readFile(new URL("fixtures/" + name, import.meta.url))]))));
  const output = destination();
  await muxTracks(...sources, output, {
    extension: "webm", signal: AbortSignal.timeout(5000), duration: 2, wait() {}, progress() {},
  });
  assert.equal(output.saved, true);
  const input = new Input({ formats: [WEBM], source: new BlobSource(new Blob([output.output()])) });
  try {
    assert.equal(await (await input.getPrimaryVideoTrack()).getCodec(), "vp9");
    assert.equal(await (await input.getPrimaryAudioTrack()).getCodec(), "opus");
    assert.ok(await input.computeDuration() >= 1.9);
  } finally {
    input.dispose();
  }
});

test("reuses only browser requests for the exact current media, leaving signed parameters intact", () => {
  const base = media + "?id=opaque";
  const cipher = (itag) => new URLSearchParams({ url: base + "&itag=" + itag, s: "ciphertext" }).toString();
  const data = {
    videoDetails: { videoId: id }, playabilityStatus: { status: "OK" }, streamingData: {
      adaptiveFormats: [137, 136].map((itag) => ({ itag, signatureCipher: cipher(itag),
        mimeType: 'video/mp4; codecs="avc1.640028"' })),
    },
  };
  const signed = base + "&itag=137&sparams=id,itag&sig=real%2Bsigned%3D";
  globalThis.location = { href: "https://www.youtube.com/watch?v=" + id };
  globalThis.document = { getElementById: () => null };
  globalThis.window = { ytInitialPlayerResponse: data, performance: {
    getEntriesByType: () => [
      { name: signed + "&range=0-4095" },
      { name: base + "&itag=136&sparams=id,itag,range&range=0-4095" },
      { name: media + "?id=unrelated&itag=136&sparams=id,itag" },
    ],
  } };
  try {
    assert.equal(readPlayer().formats[0].url, signed);
    assert.equal(readPlayer().formats[1].url, undefined);
  } finally {
    delete globalThis.window;
    delete globalThis.location;
    delete globalThis.document;
  }
});

function destination() {
  const chunks = [];
  return {
    chunks, saved: false, aborted: false,
    async write(chunk) { chunks.push(chunk); },
    async close() { this.saved = true; },
    async abort() { this.aborted = true; },
    output() {
      const end = Math.max(...chunks.map(({ position, data }) => position + data.length));
      const bytes = new Uint8Array(end);
      for (const { position, data } of chunks) bytes.set(data, position);
      return bytes;
    },
  };
}

async function fixtures() {
  return Promise.all(["video-only.mp4", "audio-only.m4a"].map((name) =>
    readFile(new URL("fixtures/" + name, import.meta.url))));
}

test("reads two local HTTP tracks with Range and writes a playable MP4 with both codecs", async () => {
  const sources = await fixtures();
  const ranges = [];
  const server = createServer((request, response) => {
    const value = sources[request.url === "/audio" ? 1 : 0];
    const range = request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (!range) {
      response.writeHead(200, { "Content-Length": value.length }).end(value);
      return;
    }
    ranges.push(request.url);
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), value.length - 1) : value.length - 1;
    response.writeHead(206, {
      "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${value.length}`,
      "Content-Length": end - start + 1,
    }).end(value.subarray(start, end + 1));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const base = "http://127.0.0.1:" + server.address().port;
    const output = destination();
    let fraction;
    await muxTracks(new UrlSource(base + "/video", { getRetryDelay: () => null }),
      new UrlSource(base + "/audio", { getRetryDelay: () => null }), output, {
        signal: AbortSignal.timeout(5000), duration: 2, wait() {},
        progress(_bytes, value) { fraction = value; },
      });
    assert.equal(output.saved, true);
    assert.equal(output.aborted, false);
    assert.equal(fraction, 1);
    assert.ok(ranges.includes("/video") && ranges.includes("/audio"));
    const result = output.output();
    assert.equal(Buffer.from(result.subarray(4, 8)).toString(), "ftyp");
    const input = new Input({ formats: [MP4], source: new BlobSource(new Blob([result])) });
    assert.equal(await (await input.getPrimaryVideoTrack()).getCodec(), "avc");
    assert.equal(await (await input.getPrimaryAudioTrack()).getCodec(), "aac");
    assert.ok(await input.computeDuration() >= 1.9);
    input.dispose();
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("cancelling while paused aborts the output file without committing it", async () => {
  const sources = (await fixtures()).map((bytes) => new BlobSource(new Blob([bytes])));
  const output = destination();
  const controller = new AbortController();
  const enter = Promise.withResolvers();
  const transfer = muxTracks(...sources, output, {
    signal: controller.signal, duration: 2, progress() {},
    wait() { enter.resolve(); return new Promise(() => {}); },
  });
  await enter.promise;
  controller.abort();
  await assert.rejects(transfer);
  assert.equal(output.saved, false);
  assert.equal(output.aborted, true);
});
