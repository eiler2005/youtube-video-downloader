import { uiError } from "./i18n.mjs";
export const requestOptions = { credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" };

async function openMedia(url, extension, range, signal) {
  const response = await fetch(url, { ...requestOptions, headers: { Range: range }, signal });
  const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  const invalidType = type !== "application/octet-stream" &&
    type !== "video/" + extension && type !== "audio/" + extension;
  if (!response.ok || !response.body || invalidType) {
    await response.body?.cancel().catch(() => {});
    if (!response.ok) throw uiError("rejected", response.status);
    throw uiError("noMedia");
  }
  return response;
}

async function readHeader(reader, extension) {
  const magic = extension === "webm" ? [0x1a, 0x45, 0xdf, 0xa3] : [0x66, 0x74, 0x79, 0x70];
  const offset = extension === "webm" ? 0 : 4;
  const header = new Uint8Array(offset + magic.length);
  const chunks = [];
  let bytes = 0;
  while (bytes < header.length) {
    const { done, value } = await reader.read();
    if (done) break;
    header.set(value.subarray(0, header.length - bytes), bytes);
    chunks.push(value);
    bytes += value.length;
  }
  if (bytes < header.length || !magic.every((byte, index) => byte === header[offset + index])) {
    throw uiError("badFile", extension.toUpperCase());
  }
  return chunks;
}

export async function inspectMedia(url, extension, signal) {
  const response = await openMedia(url, extension, "bytes=0-4095", signal);
  const reader = response.body.getReader();
  try {
    await readHeader(reader, extension);
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function verifyOffers(candidates, signal) {
  const checks = new Map();
  const groups = Map.groupBy(candidates, ({ height }) => height);
  let failure;
  function check(url, extension) {
    const key = extension + " " + url;
    if (!checks.has(key)) checks.set(key, inspectMedia(url, extension, signal));
    return checks.get(key);
  }
  const results = await Promise.all([...groups.values()].map(async (formats) => {
    for (const format of formats) {
      try {
        signal.throwIfAborted();
        await check(format.video, format.extension);
        if (format.audio) await check(format.audio, format.extension);
        return format;
      } catch (error) {
        failure ??= error;
      }
    }
    return null;
  }));
  return { formats: results.filter(Boolean), failure };
}

export async function saveSingle(url, extension, writable, { signal, wait, progress }) {
  let reader;
  try {
    const response = await openMedia(url, extension, "bytes=0-", signal);
    const range = response.headers.get("Content-Range")?.match(/^bytes 0-(\d+)\/(\d+)$/i);
    const total = response.status === 206 ? Number(range?.[2]) : Number(response.headers.get("Content-Length"));
    reader = response.body.getReader();
    if (response.status === 206 && (!Number.isSafeInteger(total) || Number(range[1]) + 1 !== total)) {
      throw uiError("partial");
    }
    let bytes = 0;
    async function write(value) {
      await wait();
      signal.throwIfAborted();
      await writable.write(value);
      bytes += value.byteLength;
      progress(bytes, total > 0 ? Math.min(0.99, bytes / total) : null);
    }
    for (const chunk of await readHeader(reader, extension)) await write(chunk);
    while (true) {
      await wait();
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      await write(value);
    }
    signal.throwIfAborted();
    if (total > 0 && bytes !== total) throw uiError("interrupted");
    await writable.close();
    progress(bytes, 1);
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  } finally {
    await reader?.cancel().catch(() => {});
  }
}
