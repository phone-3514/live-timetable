import assert from "node:assert/strict";
import test from "node:test";
import { fromNow, sampleRoom, setup, CODE } from "./helpers";

const near = (actual: string, offset: number) =>
  assert.ok([-1, 0, 1].some((d) => fromNow(offset + d) === actual), `${actual} is not near ${fromNow(offset)}`);

test("5 分遅れで開始すると、以降も 5 分ずれる", async () => {
  const { store, ok } = await setup(sampleRoom(-5));
  const result = await ok("start_performance");
  assert.ok(Math.abs(result.shifted_minutes - 5) <= 1);
  const { days, progress, paConfig } = store.room;
  near(days[0].slots[0].startTime, 0);
  near(days[0].slots[1].startTime, 30);
  assert.equal(progress.phase, "performing");
  assert.equal(progress.updatedBy, "Claude");
  assert.deepEqual(store.read(`publicProgress/${CODE}`), progress);
  assert.equal(paConfig.links.length, 1, "コネクタが知らない項目も残る");
});
test("早く終わると次が前倒しになり、転換のあと次を始められる", async () => {
  const { store, ok, fail } = await setup(sampleRoom(-15));
  await ok("set_stage_position", { action: "jump", slot: "アルファ" });
  await fail("start_performance", {}, /まだ出演中/);
  const ended = await ok("end_performance");
  assert.ok(Math.abs(ended.shifted_minutes + 5) <= 1);
  near(store.room.days[0].slots[1].startTime, 10);
  assert.equal(store.room.progress.phase, "transition");
  await fail("end_performance", {}, /出演中・休憩中ではありません/);
  await ok("start_performance");
  near(store.room.days[0].slots[1].startTime, 0);
  assert.equal(store.room.progress.slotId, store.room.days[0].slots[1].id);
});
test("押しと、定刻へ戻す", async () => {
  const { store, ok, fail } = await setup();
  const before = store.room.days[0].slots.map((slot: any) => slot.startTime);
  await ok("shift_schedule", { minutes: 7, from: "休憩" });
  near(store.room.days[0].slots[3].startTime, 87);
  assert.equal(store.room.days[0].slots[0].startTime, before[0]);
  await ok("shift_schedule", { reset: true });
  assert.deepEqual(store.room.days[0].slots.map((slot: any) => slot.startTime), before);
  await fail("shift_schedule", {}, /どちらか一方/);
  await fail("shift_schedule", { minutes: 5, reset: true }, /どちらか一方/);
});
test("別の日の枠を誤って開始しない", async () => {
  const room = sampleRoom();
  const far = new Date(Date.now() + 6 * 3600_000).getHours();
  (room.days as any)[1].slots[0].startTime = `${String(far).padStart(2, "0")}:00`;
  const { fail } = await setup(room);
  await fail("start_performance", { slot: "1", day: "2日目" }, /3 時間以上/);
});
test("位置の操作", async () => {
  const { store, ok } = await setup(sampleRoom(-25));
  await ok("set_stage_position", { action: "sync_to_clock" });
  assert.equal(store.room.progress.phase, "transition");
  await ok("set_stage_position", { action: "finish" });
  assert.equal(store.room.progress.phase, "finished");
  await ok("set_stage_position", { action: "stop" });
  assert.equal(store.room.progress.slotId, null);
});
