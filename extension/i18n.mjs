const messages = {
  en: {
    temporaryFiles: "Temporary files", cleanScratch: "Clear interrupted downloads",
    checkingScratch: "Checking browser storage…",
    noScratch: "No interrupted downloads to clear.",
    foundScratch: (size) => "Interrupted downloads use " + size + " in browser storage.",
    clearedScratch: (size) => "Cleared " + size + " from browser storage.",
    scratchError: "Some temporary files could not be checked or cleared.",
    language: "Interface language", quality: "Video quality", progress: "Save progress",
    checkVideo: "Checking the open video…", openVideo: "Open a YouTube video and click the extension again.",
    recording: "Open the recording after the livestream ends.",
    reloadSabr: "Reload the tab, play the video, and reopen the extension.",
    noLinks: "The player hasn't provided any downloadable video links.",
    checkingFiles: "Checking available files…", checkTimeout: "Checking the links took too long.",
    network: "Couldn't connect to the video server.", noFiles: "No downloadable files are available.",
    directHint: "The extension can save video when YouTube provides a direct file link.",
    hdHint: "If HD is available in the player, select it, play the video, and reopen the extension.",
    available: "Available qualities", download: "Download", opening: "Opening the save tab…", video: "YouTube video",
    popupError: "Couldn't read the player data. Reload the YouTube tab and reopen the extension.",
    openError: "Couldn't start the download. Reload the YouTube tab and try again.",
    saveTitle: "Save video", checkingTracks: "Checking tracks…", checkingAccess: "Checking file access…",
    ready: "Choose where to save the video with audio.", save: "Save file",
    cancel: "Cancel", pause: "Pause", resume: "Resume", paused: "Paused", cancelling: "Cancelling…",
    chooseFile: "Choose a file to start saving.", cancelled: "Download cancelled.",
    downloading: "Downloading video…", tracks: "Downloading tracks…", mux: "Combining tracks…",
    written: "Written", elapsed: "Elapsed", remaining: "Estimated time left", stepRemaining: "Time left in this step",
    estimating: "Estimating…", unavailable: "Unavailable", totalTime: "Download time", underSecond: "Less than 1 sec",
    saved: "Video saved.", file: "File", folder: "Folder", verifyFolder: "Confirm folder",
    pickedFolder: "Folder selected in Chrome’s save dialog",
    wrongFolder: "The saved file is in a different folder.", folderError: "Chrome couldn't determine the file’s folder.",
    fromVideo: "Open the save tab from a video page.", expired: "The links expired. Reopen the extension on YouTube.",
    noPicker: "This browser doesn't support saving files here.", videoType: (format) => format + " video",
    noSave: "Couldn't save the video.", timeout: "YouTube took too long to respond.",
    retry: "Reload the YouTube tab and reopen the extension.",
    rejected: (status) => "YouTube rejected the file request (HTTP " + status + ").",
    noMedia: "YouTube returned a response without video or audio.",
    badFile: (format) => "YouTube didn't return a valid " + format + " file.",
    partial: "YouTube returned only part of the file.", interrupted: "The file download was interrupted.",
    noSabr: "Play the video and reopen the extension to get its SABR stream.",
    expiredSabr: "The SABR stream link expired.", emptySabr: "The SABR stream didn't return video and audio.",
    incompatible: "The player returned incompatible tracks.", trackParams: "Couldn't read the track settings.",
    emptyTrack: "One of the tracks is empty.",
  },
  ru: {
    temporaryFiles: "Временные файлы", cleanScratch: "Очистить остатки прерванных загрузок",
    checkingScratch: "Проверяем хранилище браузера…",
    noScratch: "Остатков прерванных загрузок нет.",
    foundScratch: (size) => "Прерванные загрузки занимают " + size + " в хранилище браузера.",
    clearedScratch: (size) => "Освобождено в хранилище браузера — " + size + ".",
    scratchError: "Часть временных файлов не удалось проверить или очистить.",
    language: "Язык интерфейса", quality: "Качество видео", progress: "Прогресс сохранения",
    checkVideo: "Проверяем открытое видео…", openVideo: "Откройте видео на YouTube и нажмите значок ещё раз.",
    recording: "Откройте запись после окончания трансляции.",
    reloadSabr: "Обновите вкладку, запустите видео и откройте расширение снова.",
    noLinks: "Плеер пока не предоставил доступных ссылок на видео.",
    checkingFiles: "Проверяем доступные файлы…", checkTimeout: "Проверка ссылок заняла слишком много времени.",
    network: "Не удалось подключиться к серверу видео.", noFiles: "Доступных файлов для скачивания нет.",
    directHint: "Расширение может сохранить видео, когда YouTube предоставляет прямую ссылку на файл.",
    hdHint: "Если HD есть в плеере, выберите его, запустите видео и снова откройте панель.",
    available: "Доступные качества", download: "Скачать", opening: "Открываем вкладку сохранения…", video: "Видео YouTube",
    popupError: "Не удалось прочитать данные плеера. Обновите вкладку YouTube и откройте расширение снова.",
    openError: "Не удалось начать загрузку. Обновите вкладку YouTube и попробуйте ещё раз.",
    saveTitle: "Сохранение видео", checkingTracks: "Проверяем дорожки…", checkingAccess: "Проверяем доступ к файлу…",
    ready: "Выберите, куда сохранить видео со звуком.", save: "Сохранить файл",
    cancel: "Отменить", pause: "Пауза", resume: "Продолжить", paused: "На паузе", cancelling: "Отменяем…",
    chooseFile: "Выберите файл для сохранения.", cancelled: "Загрузка отменена.",
    downloading: "Скачиваем видео…", tracks: "Скачиваем дорожки…", mux: "Объединяем дорожки…",
    written: "Записано", elapsed: "Прошло", remaining: "Примерно осталось", stepRemaining: "Осталось на этом этапе",
    estimating: "Оцениваем…", unavailable: "Нет оценки", totalTime: "Время скачивания", underSecond: "Меньше 1 с",
    saved: "Видео сохранено.", file: "Файл", folder: "Папка", verifyFolder: "Уточнить папку",
    pickedFolder: "Папка, выбранная в окне сохранения Chrome",
    wrongFolder: "Сохранённый файл находится в другой папке.", folderError: "Chrome не смог определить папку файла.",
    fromVideo: "Откройте сохранение со страницы видео.", expired: "Ссылки устарели. Снова откройте панель на YouTube.",
    noPicker: "Этому браузеру недоступно сохранение файла.", videoType: (format) => "Видео " + format,
    noSave: "Не удалось сохранить видео.", timeout: "YouTube не ответил вовремя.",
    retry: "Обновите вкладку YouTube и снова откройте расширение.",
    rejected: (status) => "YouTube отклонил запрос к файлу (HTTP " + status + ").",
    noMedia: "YouTube вернул ответ без видео или аудио.",
    badFile: (format) => "Ответ YouTube не содержит корректный файл " + format + ".",
    partial: "YouTube вернул только часть файла.", interrupted: "Загрузка файла прервалась.",
    noSabr: "Запустите видео и снова откройте расширение, чтобы получить поток SABR.",
    expiredSabr: "Ссылка на поток SABR устарела.", emptySabr: "Поток SABR не вернул видео и звук.",
    incompatible: "Плеер вернул несовместимые дорожки.", trackParams: "Не удалось прочитать параметры дорожек.",
    emptyTrack: "Одна из дорожек пуста.",
  },
};

export function translate(lang, key, ...args) {
  const value = (messages[lang] || messages.en)[key];
  return typeof value === "function" ? value(...args) : value;
}

export function uiError(key, ...args) {
  return Object.assign(new Error(translate("en", key, ...args)), { uiKey: key, uiArgs: args });
}

export function createLocale(onChange = () => {}) {
  const storageKey = "ytms-language";
  const selector = document.querySelector("#language");
  const dynamic = new Map();
  let lang = localStorage.getItem(storageKey) === "ru" ? "ru" : "en";
  const t = (key, ...args) => translate(lang, key, ...args);
  function refresh() {
    document.documentElement.lang = lang;
    selector.value = lang;
    for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll("[data-i18n-label]")) node.setAttribute("aria-label", t(node.dataset.i18nLabel));
    for (const [node, render] of dynamic) node.textContent = render();
  }
  function update(value) {
    lang = value === "ru" ? "ru" : "en";
    refresh();
    onChange();
  }
  selector.addEventListener("change", () => {
    localStorage.setItem(storageKey, selector.value);
    update(selector.value);
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) update(event.newValue);
  });
  refresh();
  return {
    t,
    get lang() { return lang; },
    set(node, render) {
      dynamic.set(node, render);
      node.textContent = render();
    },
    describe(error, fallback) {
      return error?.uiKey ? t(error.uiKey, ...error.uiArgs) : error?.message || t(fallback);
    },
  };
}
