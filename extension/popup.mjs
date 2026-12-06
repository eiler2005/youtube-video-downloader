import { createLocale } from "./i18n.mjs";
import { readPlayer, offers, fileName, sizeText } from "./formats.mjs";
import { verifyOffers } from "./media.mjs";
import { readSabrSession } from "./sabr.mjs";
import { scratchFiles } from "./scratch.mjs";

const message = document.querySelector("#message");
const select = document.querySelector("#quality");
const download = document.querySelector("#download");
const hint = document.querySelector("#hint");

let visibleFormats = [];
const locale = createLocale(renderFormats);
const { t } = locale;
const show = (node, key) => locale.set(node, () => t(key));
show(message, "checkVideo");

const scratch = document.querySelector("#scratch");
const scratchStatus = document.querySelector("#scratch-status");
const scratchClean = document.querySelector("#scratch-clean");

async function updateScratch(clean = false) {
  if (scratchClean.disabled) return;
  scratchClean.disabled = true;
  show(scratchStatus, "checkingScratch");
  try {
    const result = await scratchFiles(clean);
    scratchClean.hidden = clean ? !result.failed : !result.count && !result.failed;
    locale.set(scratchStatus, () => {
      const key = clean ? "clearedScratch" : result.count ? "foundScratch" : "noScratch";
      const message = t(key, sizeText(result.bytes, locale.lang));
      return result.failed ? message + " " + t("scratchError") : message;
    });
  } catch {
    show(scratchStatus, "scratchError");
  } finally {
    scratchClean.disabled = false;
  }
}

scratch.addEventListener("toggle", () => { if (scratch.open) void updateScratch(); });
scratchClean.addEventListener("click", () => void updateScratch(true));

function renderFormats() {
  const selected = select.value;
  select.replaceChildren(...visibleFormats.map((format, index) => new Option(
    format.height + "p · " + format.extension.toUpperCase() + (format.sabr ? " · SABR" : "") +
      (format.size ? " · " + (format.estimated ? "≈ " : "") + sizeText(format.size, locale.lang) : ""),
    String(index),
  )));
  if (selected) select.value = selected;
}

async function load() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https:\/\/(?:www\.|m\.)?youtube\.com\//.test(tab.url || "")) {
    show(message, "openVideo");
    return;
  }
  const [{ result: info }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id }, world: "MAIN", func: readPlayer,
  });
  const candidates = offers(info, { all: true });
  const sabrSession = readSabrSession(info?.sabr);
  const sabrOffers = sabrSession ? offers(info, { transports: "sabr", activeVideo: sabrSession.activeVideo }) : [];
  if (!candidates.length && !sabrOffers.length) {
    show(message, info?.live ? "recording" : info?.hasSabr ? "reloadSabr" : "noLinks");
    return;
  }
  show(message, "checkingFiles");
  const { formats: direct, failure } = await verifyOffers(candidates, AbortSignal.timeout(10000));
  const formats = [...direct, ...sabrOffers.filter(({ height }) => !direct.some((format) => format.height === height))]
    .sort((a, b) => b.height - a.height);
  if (!formats.length) {
    locale.set(message, () => failure?.name === "TimeoutError" ? t("checkTimeout") :
      failure instanceof TypeError ? t("network") : locale.describe(failure, "noFiles"));
    show(hint, info?.hasSabr ? "reloadSabr" : "directHint");
    hint.hidden = false;
    return;
  }
  hint.hidden = formats.some(({ height }) => height >= 720);
  show(hint, "hdHint");
  locale.set(message, () => info.title || t("available"));
  visibleFormats = formats;
  renderFormats();
  select.hidden = download.hidden = document.querySelector("#quality-label").hidden = false;
  download.addEventListener("click", async () => {
    const format = formats[Number(select.value)];
    if (!format || download.disabled) return;
    download.disabled = true;
    const title = info.title || t("video");
    show(message, "opening");
    const name = fileName(info.title, format.extension);
    try {
      const key = "download-" + crypto.randomUUID();
      await chrome.storage.session.set({ [key]: {
        ...format, title, name, id: info.id, duration: info.duration, session: format.sabr ? info.sabr : undefined,
      } });
      try {
        await chrome.tabs.create({ url: chrome.runtime.getURL("job.html") + "#" + key });
      } catch (error) {
        await chrome.storage.session.remove(key);
        throw error;
      }
      window.close();
    } catch {
      show(message, "openError");
    } finally {
      download.disabled = false;
    }
  });
}

load().catch(() => {
  show(message, "popupError");
});
