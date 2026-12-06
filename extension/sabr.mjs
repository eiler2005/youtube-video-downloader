import { uiError } from "./i18n.mjs";
import { BlobSource } from "./vendor/mediabunny.min.mjs";
import { BinaryReader, FormatId, SabrStream, VideoPlaybackAbrRequest, buildSabrFormat } from "./vendor/googlevideo.min.mjs";
import { muxTracks } from "./mux.mjs";
import { requestOptions } from "./media.mjs";

function streamUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".googlevideo.com") ||
        url.username || url.password || url.port || url.pathname !== "/videoplayback" ||
        url.searchParams.get("sabr") !== "1") return null;
    const expires = Number(url.searchParams.get("expire"));
    return expires && expires * 1000 <= Date.now() ? null : url.href;
  } catch {
    return null;
  }
}

function base64(bytes) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

function protobufBytes(bytes, field) {
  const reader = new BinaryReader(bytes);
  const matches = [];
  while (reader.pos < reader.len) {
    const [number, wire] = reader.tag();
    if (number === field && wire === 2) matches.push(reader.bytes());
    else reader.skip(wire, number);
  }
  return matches;
}

function catalog(config) {
  // The ustreamer config supplies canonical FormatIds for the playback session.
  try {
    return protobufBytes(config, 1).flatMap((entry) => protobufBytes(entry, 6).map((id) => FormatId.decode(id)));
  } catch {
    return [];
  }
}

export function readSabrSession(session) {
  const url = streamUrl(session?.endpoint);
  if (!url || typeof session?.body !== "string" || session.body.length > 88000) return null;
  try {
    const bytes = Uint8Array.from(atob(session.body), (char) => char.charCodeAt(0));
    const { videoPlaybackUstreamerConfig, streamerContext, selectedVideoFormatIds, selectedAudioFormatIds, clientAbrState } =
      VideoPlaybackAbrRequest.decode(bytes);
    if (!videoPlaybackUstreamerConfig?.length || !streamerContext?.clientInfo) return null;
    return {
      serverAbrStreamingUrl: url,
      videoPlaybackUstreamerConfig: base64(videoPlaybackUstreamerConfig),
      clientInfo: streamerContext.clientInfo,
      poToken: streamerContext.poToken?.length ? base64(streamerContext.poToken) : undefined,
      formatIds: [...selectedVideoFormatIds, ...selectedAudioFormatIds, ...catalog(videoPlaybackUstreamerConfig)],
      activeVideo: selectedVideoFormatIds.map(({ itag }) => itag),
      clientAbrState,
    };
  } catch {
    return null;
  }
}

function trackFormat(track, video, formatIds) {
  const matches = formatIds.filter((entry) => entry.itag === track.itag);
  const identity = matches.find((entry) => entry.lastModified === String(track.lastModified)) || matches[0];
  const format = buildSabrFormat({
    itag: track.itag, lastModified: identity?.lastModified || String(track.lastModified),
    xtags: identity ? identity.xtags : track.xtags, mimeType: track.mime,
    height: track.height, fps: track.fps, averageBitrate: track.bitrate,
    contentLength: track.length, approxDurationMs: track.duration,
    audioTrack: track.audioTrackId ? { id: track.audioTrackId } : undefined,
    qualityLabel: video ? track.height + "p" : undefined,
    audioQuality: video ? undefined : "AUDIO_QUALITY_MEDIUM",
  });
  return format;
}

function openSabr(session, options, signal) {
  const config = readSabrSession(session);
  if (!config) throw uiError("noSabr");
  const { formatIds, activeVideo: _activeVideo, clientAbrState, ...streamConfig } = config;
  const video = trackFormat(options.videoTrack, true, formatIds);
  const audio = trackFormat(options.audioTrack, false, formatIds);
  const stream = new SabrStream({
    ...streamConfig, videoId: options.id, formats: [video, audio],
    fetchFunction(url, init) {
      const target = streamUrl(url);
      if (!target) throw uiError("expiredSabr");
      const request = VideoPlaybackAbrRequest.decode(init.body);
      const state = request.clientAbrState;
      const body = VideoPlaybackAbrRequest.encode({
        ...request,
        clientAbrState: {
          ...clientAbrState, ...state,
          mediaCapabilities: clientAbrState?.mediaCapabilities ?? state?.mediaCapabilities,
        },
      }).finish();
      return fetch(target, { ...init, ...requestOptions,
        body,
        signal: init.signal ? AbortSignal.any([signal, init.signal]) : signal });
    },
  });
  signal.throwIfAborted();
  const abort = () => { void stream.abort().catch(() => {}); };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const { videoStream, audioStream } = stream.start({
      videoFormat: video, audioFormat: audio, isPostLiveDvr: false, maxRetries: 1,
    });
    return {
      tracks: [videoStream, audioStream],
      close() {
        signal.removeEventListener("abort", abort);
        if (!stream.isAborted) abort();
      },
    };
  } catch (error) {
    signal.removeEventListener("abort", abort);
    abort();
    throw error;
  }
}

export async function probeSabr(session, options, signal) {
  const connection = openSabr(session, options, signal);
  const readers = connection.tracks.map((track) => track.getReader());
  try {
    const first = await Promise.all(readers.map((reader) => reader.read()));
    if (first.some(({ done, value }) => done || !value?.byteLength)) {
      throw uiError("emptySabr");
    }
  } finally {
    connection.close();
    for (const reader of readers) reader.releaseLock();
  }
}

export async function saveSabr(session, options, writable, settings) {
  const name = "ytms-sabr-" + crypto.randomUUID();
  return navigator.locks.request(name, () => saveSabrTracks(name, session, options, writable, settings));
}

async function saveSabrTracks(name, session, options, writable, settings) {
  const transfer = new AbortController();
  const signal = AbortSignal.any([settings.signal, transfer.signal]);
  let root;
  let connection;
  const partial = [0, 0];
  let copies = [];
  try {
    root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(name, { create: true });
    connection = openSabr(session, options, signal);
    copies = connection.tracks.map(async (track, index) => {
      const handle = await directory.getFileHandle(index ? "audio" : "video", { create: true });
      const file = await handle.createWritable();
      await track.pipeTo(new WritableStream({
        async write(bytes) {
          await settings.wait();
          signal.throwIfAborted();
          await file.write(bytes);
          partial[index] += bytes.byteLength;
          const total = partial[0] + partial[1];
          const fraction = options.size ? total / options.size : null;
          settings.progress(total, fraction === null ? null : Math.min(0.79, 0.8 * fraction),
            "tracks", fraction);
        },
        close() { return file.close(); },
        abort() { return file.abort(); },
      }), { signal });
      return new BlobSource(await handle.getFile());
    });
    const [video, audio] = await Promise.all(copies);
    await muxTracks(video, audio, writable, {
      ...settings,
      progress(bytes, fraction) {
        settings.progress(bytes, fraction === null ? null : 0.8 + 0.2 * fraction, "mux", fraction);
      },
    });
  } catch (error) {
    transfer.abort();
    await writable.abort().catch(() => {});
    throw error;
  } finally {
    connection?.close();
    await Promise.allSettled(copies);
    await root?.removeEntry(name, { recursive: true }).catch(() => {});
  }
}
