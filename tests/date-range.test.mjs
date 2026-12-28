import test from "node:test";
import assert from "node:assert/strict";
import {startOfZonedDay, startOfZonedMonth, dayOfMonthInZone} from "../src/lib/date-range.ts";

test("zoned month starts respect standard and daylight offsets", () => {
  assert.equal(
    startOfZonedMonth("Europe/Vienna", new Date("2026-01-15T12:00:00.000Z")).toISOString(),
    "2025-12-31T23:00:00.000Z"
  );
  assert.equal(
    startOfZonedMonth("Europe/Vienna", new Date("2026-07-15T12:00:00.000Z")).toISOString(),
    "2026-06-30T22:00:00.000Z"
  );
});

test("zoned day boundaries account for daylight-saving changes", () => {
  const before = startOfZonedDay("America/New_York", new Date("2026-03-09T16:00:00.000Z"), 1);
  const afterTransitionDay = startOfZonedDay("America/New_York", new Date("2026-03-09T16:00:00.000Z"));
  assert.equal(before.toISOString(), "2026-03-08T05:00:00.000Z");
  assert.equal(afterTransitionDay.toISOString(), "2026-03-09T04:00:00.000Z");
  assert.equal((afterTransitionDay.getTime() - before.getTime()) / 3_600_000, 23);
});

test("completion day labels use the organization timezone", () => {
  assert.equal(dayOfMonthInZone("Europe/Vienna", new Date("2026-06-30T22:30:00.000Z")), 1);
});
