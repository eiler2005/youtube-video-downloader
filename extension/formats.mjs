export function readPlayer() {
  const url = new URL(location.href);
  if (!["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)) return null;
  const id = url.pathname === "/watch" ? url.searchParams.get("v") :
    url.pathname.match(/^\/(?:shorts|live)\/([^/]+)\/?$/)?.[1];
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const pagePlayer = document.getElementById("movie_player");
  let current;
  try {
    current = pagePlayer?.getPlayerResponse?.();
    if (typeof current === "string") current = JSON.parse(current);
  } catch {
    current = null;
  }
  const responses = [...new Set([current, window.ytInitialPlayerResponse])]
    .filter((response) => response?.videoDetails?.videoId === id &&
      response.streamingData && !response.streamingData.licenseInfos?.length &&
      response.playabilityStatus?.status === "OK");
  if (!responses.length) return { id, formats: [] };
  const details = responses[0].videoDetails;
  if (details.isLive) return { id, title: details.title, live: true, formats: [] };
  const sources = responses.flatMap(({ streamingData }) =>
    [...(streamingData.formats || []), ...(streamingData.adaptiveFormats || [])]);
  const playbackUrl = (value) => {
    try {
      const candidate = new URL(value);
      return candidate.protocol === "https:" && candidate.hostname.endsWith(".googlevideo.com") &&
        candidate.pathname === "/videoplayback" ? candidate : null;
    } catch {
      return null;
    }
  };
  const stream = responses.find(({ streamingData }) =>
    playbackUrl(streamingData.serverAbrStreamingUrl)?.searchParams.get("sabr") === "1");
  const streamUrl = playbackUrl(stream?.streamingData.serverAbrStreamingUrl);
  const opaqueId = streamUrl?.searchParams.get("id");
  const getSession = window[Symbol.for("youtube-media-saver.sabr-session")];
  const sabr = opaqueId && typeof getSession === "function" ? getSession(opaqueId) : undefined;
  const seen = new Map();
  for (const entry of window.performance?.getEntriesByType("resource") || []) {
    const request = playbackUrl(entry.name);
    if (!request || !request.searchParams.has("sparams") ||
        request.searchParams.has("sq") || request.searchParams.get("sabr") === "1") continue;
    const signed = new Set(["sparams", "lsparams"].flatMap((key) =>
      (request.searchParams.get(key) || "").split(",")));
    if (signed.has("range")) continue;
    if (request.searchParams.has("range")) {
      request.search = request.search.slice(1).split("&")
        .filter((part) => !part.startsWith("range=")).join("&");
    }
    const mediaId = request.searchParams.get("id");
    const itag = request.searchParams.get("itag");
    if (mediaId && itag) seen.set(mediaId + "/" + itag, request.href);
  }
  function sourceUrl(item) {
    // Reuse a request the player already made for this exact media ID and itag.
    const source = item.url || new URLSearchParams(item.signatureCipher || item.cipher || "").get("url");
    const mediaId = playbackUrl(source)?.searchParams.get("id");
    return (mediaId && seen.get(mediaId + "/" + item.itag)) || item.url;
  }
  return {
    id, title: details.title, duration: Number(details.lengthSeconds),
    hasSabr: Boolean(streamUrl), sabr,
    formats: sources.map((item) => ({
      url: sourceUrl(item), mime: item.mimeType, height: item.height, bitrate: item.averageBitrate || item.bitrate,
      fps: item.fps, length: item.contentLength, duration: item.approxDurationMs,
      itag: item.itag, lastModified: item.lastModified, xtags: item.xtags,
      audioTrackId: item.audioTrack?.id,
      defaultAudio: item.audioTrack?.audioIsDefault === true, drc: Boolean(item.isDrc),
      protected: Boolean(item.drmFamilies?.length || item.drmTrackType || item.isDrm),
    })),
  };
}

export function mediaUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !url.hostname.endsWith(".googlevideo.com") || url.pathname !== "/videoplayback" ||
        url.searchParams.has("range") || url.searchParams.has("sq") || url.searchParams.get("sabr") === "1") return null;
    const expires = Number(url.searchParams.get("expire"));
    return expires && expires * 1000 <= Date.now() ? null : url.href;
  } catch {
    return null;
  }
}

function measure(formats, videoDuration) {
  const sizes = formats.map((item) => Number(item.length) ||
    Math.round(Number(item.bitrate) * (Number(item.duration) / 1000 || videoDuration) / 8));
  return {
    size: sizes.every((size) => Number.isSafeInteger(size) && size > 0) ? sizes.reduce((a, b) => a + b, 0) : 0,
    estimated: formats.length > 1 || formats.some((item) => !Number(item.length)),
  };
}

export function offers(info, { all = false, transports = "direct", activeVideo = [] } = {}) {
  const sabr = transports === "sabr";
  const formats = (info?.formats || []).flatMap((item) => {
    const url = mediaUrl(item.url);
    const available = sabr ? Number.isInteger(item.itag) && /^\d+$/.test(item.lastModified) : url;
    return available && !item.protected && typeof item.mime === "string" ? [{ ...item, url }] : [];
  });
  const byAudio = (a, b) => Number(b.defaultAudio) - Number(a.defaultAudio) ||
    Number(a.drc) - Number(b.drc) || (b.bitrate || 0) - (a.bitrate || 0);
  const audioCodecs = { mp4: /\bmp4a\./i, webm: /\b(?:opus|vorbis)\b/i };
  const videoCodecs = { mp4: /\b(?:avc[13]|av01)\./i, webm: /\b(?:vp8|vp9|vp08|vp09|av01)\b/i };
  const audio = new Map();
  for (const item of formats.filter((item) => /^audio\//i.test(item.mime)).sort(byAudio)) {
    const extension = item.mime.match(/^audio\/(mp4|webm)\b/i)?.[1].toLowerCase();
    if (extension && audioCodecs[extension].test(item.mime) && !audio.has(extension)) audio.set(extension, item);
  }
  const video = formats.flatMap((item) => {
    const extension = item.mime.match(/^video\/(mp4|webm)\b/i)?.[1].toLowerCase();
    if (!extension || !videoCodecs[extension].test(item.mime) ||
        !Number.isInteger(item.height) || item.height < 1 || item.height > 1080) return [];
    const combined = audioCodecs[extension].test(item.mime);
    return (!sabr && combined) || (audio.has(extension) && !combined) ? [{ ...item, extension, combined }] : [];
  }).sort((a, b) => b.height - a.height || Number(b.combined) - Number(a.combined) ||
    (sabr ? Number(activeVideo.includes(b.itag)) - Number(activeVideo.includes(a.itag)) : 0) ||
    (sabr ? Number(/\bavc[13]\./i.test(b.mime)) - Number(/\bavc[13]\./i.test(a.mime)) : 0) ||
    Number(b.extension === "mp4") - Number(a.extension === "mp4") || (b.bitrate || 0) - (a.bitrate || 0));
  const ranked = video.map((track) => {
    const sound = track.combined ? null : audio.get(track.extension);
    const sources = sabr ? { sabr: true, videoTrack: track, audioTrack: sound } :
      { video: track.url, audio: sound?.url || null };
    return {
      height: track.height, extension: track.extension, ...sources,
      ...measure(sound ? [track, sound] : [track], info.duration),
    };
  }).sort((a, b) => Number([1080, 720].includes(b.height)) - Number([1080, 720].includes(a.height)));
  return all ? ranked : ranked.filter((item, index) => !index || ranked[index - 1].height !== item.height);
}

export function fileName(title, extension = "mp4") {
  const clean = String(title || "YouTube").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").trim();
  const bytes = new TextEncoder().encode(clean);
  const stem = new TextDecoder().decode(bytes.slice(0, 250 - extension.length)).replace(/[\uFFFD.\s]+$/, "");
  const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(stem);
  return (reserved ? "_" : "") + (stem || "YouTube") + "." + extension;
}

const sizes = Object.fromEntries(["en", "ru"].map((lang) => [lang, new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })]));
export function sizeText(bytes, lang = "ru") {
  const format = sizes[lang];
  const units = lang === "ru" ? ["КиБ", "МиБ", "ГиБ"] : ["KiB", "MiB", "GiB"];
  const power = bytes >= 1024 ** 3 ? 3 : bytes >= 1024 ** 2 ? 2 : 1;
  return format.format(bytes / 1024 ** power) + " " + units[power - 1];
}
