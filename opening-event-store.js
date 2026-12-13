"use strict";

const fs = require("node:fs");
const path = require("node:path");

function readOpeningEvent(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") return null;
    throw error;
  }

  let value;
  try {
    value = JSON.parse(raw);
  } catch (_) {
    throw new Error("Opening event state is not valid JSON.");
  }

  if (
    !value ||
    value.version !== 1 ||
    value.status !== "opened" ||
    typeof value.openedAt !== "string" ||
    !Number.isFinite(Date.parse(value.openedAt))
  ) {
    throw new Error("Opening event state has an invalid structure.");
  }

  return {
    version: 1,
    status: "opened",
    openedAt: new Date(value.openedAt).toISOString()
  };
}

function activateOpeningEvent(filePath, now = new Date()) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError("A valid activation date is required.");
  }

  const existing = readOpeningEvent(filePath);
  if (existing) return { activated: false, event: existing };

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const event = {
    version: 1,
    status: "opened",
    openedAt: now.toISOString()
  };
  const temporaryPath = filePath + "." + process.pid + ".tmp";

  try {
    fs.writeFileSync(temporaryPath, JSON.stringify(event) + "\n", {
      encoding: "utf8",
      flag: "wx",
      mode: 0o600
    });
    fs.renameSync(temporaryPath, filePath);
  } catch (error) {
    try {
      if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
    } catch (_) {}

    // If another request completed the one-time activation first, return its state.
    const winner = readOpeningEvent(filePath);
    if (winner) return { activated: false, event: winner };
    throw error;
  }

  return { activated: true, event };
}

module.exports = { readOpeningEvent, activateOpeningEvent };
