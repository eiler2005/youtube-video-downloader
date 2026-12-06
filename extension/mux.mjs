import { uiError } from "./i18n.mjs";
import {
  EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource, Input,
  MP4, WEBM, Mp4OutputFormat, WebMOutputFormat, Output, StreamTarget,
} from "./vendor/mediabunny.min.mjs";

export async function muxTracks(videoSource, audioSource, writable, { signal, wait, progress, duration, extension = "mp4" }) {
  const webm = extension === "webm";
  const formats = [webm ? WEBM : MP4];
  const videoInput = new Input({ formats, source: videoSource });
  const audioInput = new Input({ formats, source: audioSource });
  const inputs = [videoInput, audioInput];
  const dispose = () => { for (const input of inputs) input.dispose(); };
  const stopped = Promise.withResolvers();
  let halting = false;
  function halt() {
    halting = true;
    stopped.resolve();
    dispose();
  }
  signal.addEventListener("abort", halt, { once: true });

  // Output cancellation can close its target. Keep the file stream separate so only success commits it.
  const stream = new WritableStream({
    write(chunk) { return writable.write({ type: "write", position: chunk.position, data: chunk.data }); },
  });
  const target = new StreamTarget(stream, { chunked: true });
  const format = webm ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: false });
  const output = new Output({ format, target });
  let pumps = [];
  try {
    signal.throwIfAborted();
    const [video, audio] = await Promise.all([videoInput.getPrimaryVideoTrack(), audioInput.getPrimaryAudioTrack()]);
    const [videoCodec, audioCodec] = await Promise.all([video?.getCodec(), audio?.getCodec()]);
    if (!format.getSupportedVideoCodecs().includes(videoCodec) ||
        !format.getSupportedAudioCodecs().includes(audioCodec)) {
      throw uiError("incompatible");
    }
    const [videoDecoder, audioDecoder] = await Promise.all([video.getDecoderConfig(), audio.getDecoderConfig()]);
    if (!videoDecoder || !audioDecoder) throw uiError("trackParams");
    const videoOutput = new EncodedVideoPacketSource(videoCodec);
    const audioOutput = new EncodedAudioPacketSource(audioCodec);
    output.addVideoTrack(videoOutput);
    output.addAudioTrack(audioOutput);
    await output.start();

    const processed = [0, 0];
    let bytes = 0;
    let lastProgress = 0;
    target.onwrite = (_start, end) => { bytes = Math.max(bytes, end); };
    async function pump(track, source, decoderConfig, index) {
      let first = true;
      for await (const packet of new EncodedPacketSink(track).packets()) {
        await Promise.race([wait(), stopped.promise]);
        signal.throwIfAborted();
        if (halting) return;
        await source.add(packet, first ? { decoderConfig } : undefined);
        first = false;
        processed[index] = Math.max(processed[index], packet.timestamp + packet.duration);
        if (performance.now() - lastProgress >= 200) {
          lastProgress = performance.now();
          progress(bytes, duration > 0 ? Math.min(...processed) / duration : null);
        }
      }
      if (first) throw uiError("emptyTrack");
      source.close();
    }
    pumps = [pump(video, videoOutput, videoDecoder, 0), pump(audio, audioOutput, audioDecoder, 1)];
    await Promise.all(pumps);
    signal.throwIfAborted();
    await output.finalize();
    signal.throwIfAborted();
    await writable.close();
    progress(bytes, 1);
  } catch (error) {
    halt();
    await output.cancel().catch(() => {});
    await Promise.allSettled(pumps);
    await writable.abort().catch(() => {});
    throw error;
  } finally {
    signal.removeEventListener("abort", halt);
    dispose();
  }
}
