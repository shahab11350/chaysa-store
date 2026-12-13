"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { readOpeningEvent, activateOpeningEvent } = require("../opening-event-store");

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "chaysa-opening-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return path.join(directory, "state", "opening-event.json");
}

test("opening event is pending when no state file exists", (t) => {
  const file = fixture(t);
  assert.equal(readOpeningEvent(file), null);
});

test("activation persists one global opening event", (t) => {
  const file = fixture(t);
  const date = new Date("2026-12-13T10:00:00.000Z");
  const result = activateOpeningEvent(file, date);

  assert.equal(result.activated, true);
  assert.equal(result.event.status, "opened");
  assert.equal(result.event.openedAt, date.toISOString());
  assert.deepEqual(readOpeningEvent(file), result.event);
});

test("activation is one-time and never overwrites the first timestamp", (t) => {
  const file = fixture(t);
  const first = activateOpeningEvent(file, new Date("2026-12-13T10:00:00.000Z"));
  const second = activateOpeningEvent(file, new Date("2026-12-14T10:00:00.000Z"));

  assert.equal(first.activated, true);
  assert.equal(second.activated, false);
  assert.equal(second.event.openedAt, first.event.openedAt);
});

test("corrupt state fails closed instead of silently reopening", (t) => {
  const file = fixture(t);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "{broken", "utf8");

  assert.throws(() => readOpeningEvent(file), /not valid JSON/);
  assert.throws(() => activateOpeningEvent(file), /not valid JSON/);
});
