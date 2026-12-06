import assert from "node:assert/strict";
import test from "node:test";
import { createDownloadTimer, durationText } from "../extension/download-time.mjs";

test("download time excludes pauses and only estimates from recent, measured progress", () => {
  let now = 0;
  const timer = createDownloadTimer(() => now);
  timer.update(0.125, "download");
  now = 2000;
  timer.update(0.375, "download");
  assert.deepEqual(timer.read(), { elapsed: 2, remaining: 5 });
  timer.pause();
  now = 12000;
  assert.deepEqual(timer.read(), { elapsed: 2, remaining: null });
  timer.resume();
  now = 14000;
  timer.update(0.625, "download");
  assert.deepEqual(timer.read(), { elapsed: 4, remaining: 3 });
  now = 19000;
  assert.deepEqual(timer.read(), { elapsed: 9, remaining: null });
  timer.update(0.75, "mux");
  assert.equal(timer.read().remaining, null);
  now = 21000;
  timer.update(0.875, "mux");
  assert.equal(timer.read().remaining, 2);
  timer.update(null, "mux");
  assert.deepEqual(timer.read(), { elapsed: 11, remaining: null });
  assert.equal(durationText(3665), "1 hr 1 min 5 sec");
  assert.equal(durationText(3665, "ru"), "1 ч 1 мин 5 с");
});

test("remaining time counts down between samples and never reports zero before completion", () => {
  let now = 0;
  const timer = createDownloadTimer(() => now);
  timer.update(0.25, "tracks");
  now = 2000;
  timer.update(0.75, "tracks");
  assert.equal(timer.read().remaining, 1);
  now = 3000;
  assert.equal(timer.read().remaining, 1);
  timer.update(1, "tracks");
  assert.equal(timer.read().remaining, null);
});
