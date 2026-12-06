export function durationText(seconds, lang = "en") {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = seconds % 60;
  const [hour, minute, second] = lang === "ru" ? ["ч", "мин", "с"] : ["hr", "min", "sec"];
  return [
    hours && hours + " " + hour,
    minutes && minutes + " " + minute,
    (rest || !hours && !minutes) && rest + " " + second,
  ].filter(Boolean).join(" ");
}

export function createDownloadTimer(now = () => performance.now()) {
  const startedAt = now();
  let pausedAt;
  let pausedMs = 0;
  let phase;
  let first;
  let last;
  const elapsed = () => (pausedAt ?? now()) - startedAt - pausedMs;

  return {
    pause() {
      pausedAt ??= now();
    },
    resume() {
      if (pausedAt === undefined) return;
      pausedMs += now() - pausedAt;
      pausedAt = undefined;
    },
    update(fraction, stage) {
      if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
        first = last = undefined;
        return;
      }
      const sample = { fraction, at: elapsed() };
      if (!first || phase !== stage || fraction < last.fraction) {
        phase = stage;
        first = last = sample;
      } else if (fraction > last.fraction) {
        last = sample;
      }
    },
    read() {
      const activeMs = elapsed();
      const measuredMs = last ? last.at - first.at : 0;
      const fresh = last && activeMs - last.at < 5000;
      const remaining = pausedAt === undefined && fresh && measuredMs >= 1000 && last.fraction < 1
        ? Math.max(1, Math.ceil((measuredMs * (1 - last.fraction) / (last.fraction - first.fraction) - (activeMs - last.at)) / 1000))
        : null;
      return { elapsed: Math.floor(activeMs / 1000), remaining };
    },
  };
}
