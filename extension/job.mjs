import { createLocale, uiError } from "./i18n.mjs";
import { UrlSource } from "./vendor/mediabunny.min.mjs";
import { createDownloadTimer, durationText } from "./download-time.mjs";
import { mediaUrl, sizeText } from "./formats.mjs";
import { muxTracks } from "./mux.mjs";
import { inspectMedia, requestOptions, saveSingle } from "./media.mjs";
import { probeSabr, saveSabr } from "./sabr.mjs";

const title = document.querySelector("#title");
const format = document.querySelector("#format");
const status = document.querySelector("#status");
const progress = document.querySelector("#progress");
const downloadTime = document.querySelector("#download-time");
const start = document.querySelector("#start");
const pause = document.querySelector("#pause");
const cancel = document.querySelector("#cancel");
const saved = document.querySelector("#saved");
const savedFile = document.querySelector("#saved-file");
const savedFolder = document.querySelector("#saved-folder");
const folder = document.querySelector("#folder");
const folderMessage = document.querySelector("#folder-message");
let controller;
let pauseGate;
let activity;
let timer;
let completed = false;
let hasEstimate = false;
let videoTitle;
let finalTime;
const percent = document.querySelector("#percent");
const bytesLabel = document.querySelector("#bytes");
const remainingMetric = document.querySelector("#remaining-metric");
const elapsedLabel = document.querySelector("#elapsed-label");
const elapsedValue = document.querySelector("#elapsed");
const remainingLabel = document.querySelector("#remaining-label");
const remainingValue = document.querySelector("#remaining");
const locale = createLocale(() => {
  renderTitle();
  if (timer) showDownloadTime();
  renderPercent();
});
const { t } = locale;
const show = (node, key) => locale.set(node, () => t(key));
show(status, "checkingTracks");
show(pause, "pause");
renderTitle();

function renderTitle() {
  title.textContent = videoTitle || t("saveTitle");
  document.title = title.textContent + " · Media Saver";
}

function renderPercent() {
  percent.hidden = progress.hidden || !progress.hasAttribute("value");
  if (!percent.hidden) percent.textContent = Math.floor(progress.value) + "%";
}

function showDownloadTime() {
  const { elapsed, remaining } = finalTime || timer.read();
  elapsedLabel.textContent = t(completed ? "totalTime" : "elapsed");
  elapsedValue.textContent = completed && !elapsed ? t("underSecond") : durationText(elapsed, locale.lang);
  remainingMetric.hidden = completed;
  remainingLabel.textContent = t(activity === "tracks" ? "stepRemaining" : "remaining");
  remainingValue.textContent = pauseGate ? t("paused")
    : remaining !== null ? durationText(remaining, locale.lang)
      : t(hasEstimate ? "estimating" : "unavailable");
}

function unpause() {
  pauseGate?.resolve();
  pauseGate = undefined;
  show(pause, "pause");
}

pause.addEventListener("click", () => {
  if (pauseGate) {
    unpause();
    timer.resume();
    show(status, activity);
  } else {
    pauseGate = Promise.withResolvers();
    timer.pause();
    show(pause, "resume");
    show(status, "paused");
  }
  showDownloadTime();
});

cancel.addEventListener("click", () => {
  controller?.abort();
  unpause();
  cancel.disabled = true;
  pause.disabled = true;
  show(status, "cancelling");
});

function createSource(url) {
  return new UrlSource(url, {
    requestInit: requestOptions,
    maxCacheSize: 8 * 1024 ** 2, parallelism: 2,
    getRetryDelay: (attempt) => attempt < 2 ? 1 : null,
    handleUnhandledError: () => {},
  });
}

function showSaved(handle) {
  show(status, "saved");
  savedFile.textContent = handle.name;
  show(savedFolder, "pickedFolder");
  saved.hidden = false;
  if (typeof showDirectoryPicker !== "function") return;
  folder.hidden = false;
  folder.addEventListener("click", async () => {
    folder.disabled = true;
    folderMessage.hidden = true;
    try {
      const directory = await showDirectoryPicker({ startIn: handle, mode: "read" });
      const relative = await directory.resolve(handle);
      if (!relative?.length) {
        show(folderMessage, "wrongFolder");
        folderMessage.hidden = false;
        return;
      }
      locale.set(savedFolder, () => [directory.name, ...relative.slice(0, -1)].join(" / "));
      folder.hidden = true;
    } catch (error) {
      if (error.name !== "AbortError") {
        show(folderMessage, "folderError");
        folderMessage.hidden = false;
      }
    } finally {
      folder.disabled = false;
    }
  });
}

async function setup() {
  const key = location.hash.slice(1);
  if (!/^download-[a-f0-9-]{36}$/.test(key)) throw uiError("fromVideo");
  const options = (await chrome.storage.session.get(key))[key];
  await chrome.storage.session.remove(key);
  history.replaceState(null, "", location.pathname);
  const video = mediaUrl(options?.video);
  const audio = options?.audio ? mediaUrl(options.audio) : null;
  const extension = options?.extension;
  if (!["mp4", "webm"].includes(extension) || (!options.sabr && (!video || (options.audio && !audio)))) {
    throw uiError("expired");
  }
  if (typeof showSaveFilePicker !== "function") throw uiError("noPicker");
  videoTitle = options.title;
  renderTitle();
  if (options.height) {
    format.textContent = options.height + "p · " + extension.toUpperCase();
    format.hidden = false;
  }
  show(status, "checkingAccess");
  const verification = AbortSignal.timeout(15000);
  if (options.sabr) await probeSabr(options.session, options, verification);
  else await Promise.all((audio ? [video, audio] : [video]).map((url) => inspectMedia(url, extension, verification)));
  show(status, "ready");
  start.hidden = false;
  start.addEventListener("click", async () => {
    if (controller || start.disabled) return;
    start.disabled = true;
    let ticker;
    try {
      const handle = await showSaveFilePicker({
        suggestedName: options.name, startIn: "downloads", id: "youtube-media-saver",
        types: [{ description: t("videoType", extension.toUpperCase()), accept: { ["video/" + extension]: ["." + extension] } }],
        excludeAcceptAllOption: true,
      });
      controller = new AbortController();
      timer = createDownloadTimer();
      completed = false;
      finalTime = undefined;
      hasEstimate = true;
      activity = options.sabr ? "tracks" : audio ? "mux" : "downloading";
      downloadTime.hidden = false;
      showDownloadTime();
      ticker = setInterval(showDownloadTime, 1000);
      progress.hidden = pause.hidden = cancel.hidden = false;
      pause.disabled = cancel.disabled = false;
      start.hidden = true;
      show(status, activity);
      const writable = await handle.createWritable();
      const settings = {
        signal: controller.signal, duration: options.duration, extension,
        wait: async () => { await pauseGate?.promise; },
        progress(bytes, fraction, stage, phaseFraction = fraction) {
          if (pauseGate || controller.signal.aborted) return;
          timer.update(phaseFraction, stage);
          hasEstimate = Number.isFinite(phaseFraction) && phaseFraction < 1;
          if (stage && activity !== stage) {
            activity = stage;
            show(status, activity);
          }
          if (fraction === null) progress.removeAttribute("value");
          else progress.value = Math.max(progress.value, 100 * Math.min(1, fraction));
          bytesLabel.hidden = false;
          locale.set(bytesLabel, () => sizeText(bytes, locale.lang) + " · " + t("written"));
          renderPercent();
          showDownloadTime();
        },
      };
      if (options.sabr) await saveSabr(options.session, options, writable, settings);
      else if (audio) await muxTracks(createSource(video), createSource(audio), writable, settings);
      else await saveSingle(video, extension, writable, settings);
      showSaved(handle);
      progress.value = 100;
      completed = true;
      finalTime = timer.read();
      showDownloadTime();
      renderPercent();
    } catch (error) {
      if (error.name === "AbortError") show(status, controller ? "cancelled" : "chooseFile");
      else locale.set(status, () => locale.describe(error, "noSave"));
      progress.hidden = percent.hidden = bytesLabel.hidden = true;
      downloadTime.hidden = true;
      progress.removeAttribute("value");
      start.hidden = false;
    } finally {
      clearInterval(ticker);
      if (!completed) timer = undefined;
      unpause();
      controller = undefined;
      pause.hidden = cancel.hidden = true;
      start.disabled = false;
    }
  });
}

window.addEventListener("beforeunload", (event) => {
  if (controller) event.preventDefault();
});

setup().catch((error) => {
  locale.set(status, () => {
    const reason = error.name === "TimeoutError" ? t("timeout") :
      error instanceof TypeError ? t("network") : locale.describe(error, "noSave");
    return reason + " " + t("retry");
  });
});
