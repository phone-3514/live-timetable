import assert from "node:assert/strict";
import test from "node:test";
import { sampleRoom, setup, slotNames } from "./helpers";

test("配置・割り込み・外す", async () => {
  const { store, ok, fail } = await setup();
  const placed = await ok("place_band", { band: "デルタ", day: "1日目" });
  assert.deepEqual(slotNames(store), ["アルファ", "ブラボー", "休憩", "チャーリー", "デルタ"]);
  assert.equal(placed.changed, true);
  await fail("place_band", { band: "デルタ", slot: "休憩" }, /入れられません/);
  const moved = await ok("place_band", { band: "デルタ", slot: "ブラボー" });
  assert.deepEqual(slotNames(store), ["アルファ", "デルタ", "ブラボー", "休憩", "チャーリー", "空き"]);
  assert.match(JSON.stringify(moved.new_warnings), /山田/, "連続出演を知らせる");
  await ok("unplace_band", { band: "デルタ" });
  await fail("unplace_band", { band: "デルタ" }, /配置されていません/);
});
test("日時の条件に合わない配置は理由つきで断る", async () => {
  const { store, ok, fail } = await setup();
  await ok("update_band", { band: "デルタ", desired_time: "14日" });
  const before = JSON.stringify(store.room);
  const today = new Date().getDate();
  if (today !== 14) await fail("place_band", { band: "デルタ", slot: "空き枠", day: "1日目" }, /出演可能日/);
  assert.equal(JSON.stringify(store.room), before);
  await ok("place_band", { band: "デルタ", day: "2日目" });
  assert.deepEqual(slotNames(store, 1), ["デルタ", "空き"]);
});
test("入れ替え・移動・並べ替え", async () => {
  const { store, ok } = await setup();
  await ok("swap_bands", { first: "アルファ", second: "チャーリー" });
  assert.deepEqual(slotNames(store), ["チャーリー", "ブラボー", "休憩", "アルファ", "空き"]);
  await ok("reorder_day", { day: "1", bands: ["アルファ", "ブラボー"] });
  assert.deepEqual(slotNames(store), ["アルファ", "ブラボー", "休憩", "チャーリー", "空き"]);
  await ok("move_slot", { slot: "休憩", position: 2 });
  assert.deepEqual(slotNames(store), ["アルファ", "休憩", "ブラボー", "チャーリー", "空き"]);
  await ok("move_slot", { slot: "休憩", to_day: "2日目", position: 2 });
  assert.deepEqual(slotNames(store, 1), ["空き", "休憩", "空き"]);
});
test("枠の追加・編集・削除", async () => {
  const { store, ok, fail } = await setup();
  await ok("add_slots", { day: "2日目", count: 3 });
  assert.equal(store.room.days[1].slots.length, 5);
  await ok("add_slots", { day: "2日目", label: "昼休み", minutes: 45, position: 2 });
  assert.equal(slotNames(store, 1)[1], "昼休み");
  await ok("add_slots", { day: "2日目", count: 2, position: 1 });
  assert.equal(slotNames(store, 1)[3], "昼休み");
  await ok("update_slot", { slot: "昼休み", label: "休憩時間", minutes: 60 });
  await fail("update_slot", { slot: "アルファ", minutes: 5 }, /update_band/);
  await ok("update_slot", { slot: "休憩時間", start_time: "12:00" });
  assert.equal(store.room.days[1].slots.find((s: any) => s.customLabel === "休憩時間").startTime, "12:00");
  await ok("remove_slot", { slot: "休憩時間" });
  assert.ok(!slotNames(store, 1).includes("休憩時間"));
  await ok("add_show_flow", { day: "2日目" });
  assert.equal(slotNames(store, 1)[0], "幹部集合");
});
test("日とイベントの設定", async () => {
  const { store, ok } = await setup();
  await ok("update_day", { day: "2日目", start_time: "11:00", performance_minutes: 15, deadline: "20:00" });
  assert.equal(store.room.days[1].slots[0].startTime, "11:00");
  assert.equal(store.room.days[1].settings.deadline, "20:00");
  await ok("update_day", { day: "2日目", deadline: null });
  assert.equal(store.room.days[1].settings.deadline, undefined);
  const added = await ok("add_day", { label: "後夜祭" });
  assert.equal(added.day.date, "2030-03-15");
  await ok("update_event", { live_name: "春ライブ" });
  assert.equal(store.room.liveName, "春ライブ");
  assert.equal(store.room.venue, "ホール");
});
test("変わらない操作は書き込まない", async () => {
  const { store, ok } = await setup();
  const before = store.room.updatedAt;
  assert.equal((await ok("update_event", { venue: "ホール" })).changed, false);
  assert.equal(store.room.updatedAt, before);
});
test("古い形のデータでも動く", async () => {
  const room = sampleRoom();
  for (const band of room.bands as any[]) for (const key of ["gearTags", "allowedDayIds", "ngTime"]) delete band[key];
  delete room.applications;
  delete room.progress;
  const { ok } = await setup(room);
  await ok("check_timetable");
  await ok("place_band", { band: "デルタ", day: "1日目" });
});
