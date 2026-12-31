import assert from "node:assert/strict";
import test from "node:test";
import { band, day, sampleRoom, setup, slot, slotNames, CODE } from "./helpers";

const content = (room: any) => {
  const { updatedAt: _a, connectorUndo: _b, ...rest } = room;
  return rest;
};

test("続けて元に戻せる", async () => {
  const { store, ok, fail } = await setup();
  await ok("update_event", { live_name: "名前0" });
  const first = content(store.room);
  await ok("unplace_band", { band: "アルファ" });
  await ok("remove_slot", { slot: "休憩" });
  assert.equal((await ok("list_recent_changes")).changes.length, 3);
  await ok("undo_last_change");
  await ok("undo_last_change");
  assert.deepEqual(content(store.room), first);
  await ok("undo_last_change");
  assert.equal(store.room.liveName, "テストライブ");
  await fail("undo_last_change", {}, /元に戻せる変更がありません/);
});
test("控えは 10 個まで。古いものから消える", async () => {
  const { store, ok, fail } = await setup();
  for (let i = 1; i <= 12; i++) await ok("update_event", { live_name: `名前${i}` });
  for (let i = 0; i < 10; i++) await ok("undo_last_change");
  assert.equal(store.room.liveName, "名前2");
  await fail("undo_last_change", {}, /ありません/);
});
test("アプリ側の変更を黙って消さない", async () => {
  const { store, ok, fail } = await setup();
  await ok("unplace_band", { band: "アルファ" });
  store.docs.set(`rooms/${CODE}`, JSON.stringify({ ...store.room, venue: "別会場", updatedAt: store.room.updatedAt + 5 }));
  await fail("undo_last_change", {}, /アプリ側でも変更/);
  assert.equal(store.room.venue, "別会場");
  await ok("undo_last_change", { force: true });
  assert.equal(slotNames(store)[0], "アルファ");
});
test("下見は何も変えず、確定で反映され、元に戻せる", async () => {
  const { store, ok, fail } = await setup();
  const before = JSON.stringify(store.room);
  const preview = await ok("preview_delete_bands", { bands: ["アルファ", "ブラボー"] });
  assert.equal(JSON.stringify(store.room), before);
  assert.equal(preview.will_delete.length, 2);
  await fail("confirm_change", { proposal_id: "deadbeef" }, /見つかりません/);
  await ok("confirm_change", { proposal_id: preview.proposal_id });
  assert.equal(store.room.bands.length, 2);
  assert.equal(store.room.proposal, undefined);
  await fail("confirm_change", { proposal_id: preview.proposal_id }, /データが変わった/);
  await ok("undo_last_change");
  assert.deepEqual(content(store.room), content(JSON.parse(before)));
});
test("下見のあとにデータが変わったら確定しない", async () => {
  const { store, ok, fail } = await setup();
  const { proposal_id } = await ok("preview_reset_timetable", { mode: "delete_all_slots" });
  await ok("update_event", { venue: "別会場" });
  await fail("confirm_change", { proposal_id }, /データが変わった/);
  assert.equal(store.room.days[0].slots.length, 5);
});
test("日程の削除", async () => {
  const { store, ok } = await setup();
  await ok("set_stage_position", { action: "jump", slot: "アルファ" });
  const { proposal_id } = await ok("preview_remove_day", { day: "1日目" });
  await ok("confirm_change", { proposal_id });
  assert.equal(store.room.days.length, 1);
  assert.equal(store.room.progress.slotId, null);
});
test("自動配置は、下見と同じ結果になる", async () => {
  const bands = Array.from({ length: 24 }, (_, i) => band(i + 1, `バンド${i + 1}`, [`人${i % 15}`, `人${(i * 7 + 3) % 15}`, `一人${i}`]));
  const slots = (from: number) => Array.from({ length: 13 }, (_, i) => (i === 6 ? slot(from + i, null, "休憩", 40) : slot(from + i, null)));
  const room = { ...sampleRoom(), bands, days: [day(1, "2030-03-13", "10:00", slots(1), bands), day(2, "2030-03-14", "10:00", slots(50), bands)] };
  const { store, ok, fail } = await setup(room);
  const started = Date.now();
  const preview = await ok("preview_auto_schedule");
  console.log(`auto schedule: ${Date.now() - started}ms, unplaced ${preview.still_unplaced.length}`);
  assert.deepEqual(slotNames(store).filter((name) => name !== "空き"), ["休憩"]);
  assert.equal(preview.newly_placed + preview.still_unplaced.length, 24);
  await ok("confirm_change", { proposal_id: preview.proposal_id });
  const shown = preview.days.map((one: any) => one.slots.map((text: string) => text.split(" ").slice(1).join(" ").replace("空き枠", "空き")));
  assert.deepEqual([slotNames(store, 0), slotNames(store, 1)], shown);
  if (preview.still_unplaced.length === 0) await fail("preview_auto_schedule", {}, /未配置のバンドがありません/);
});
test("パンフレットの公開と、その後の自動反映", async () => {
  const { store, ok } = await setup();
  const { proposal_id } = await ok("preview_publish_pamphlet", { theme: "christmas-art", layout: "board" });
  assert.equal(store.read(`publicPamphlets/${CODE}`), null);
  const { url } = await ok("confirm_change", { proposal_id });
  const viewer = store.read(`roomViewerCodes/${CODE}`).viewerCode;
  assert.equal(url, `https://app.example/${viewer}/public`);
  assert.equal(store.read(`viewerCodes/${viewer}`).organizerRoomId, CODE);
  await ok("update_event", { live_name: "改名" });
  const pamphlet = store.read(`publicPamphlets/${CODE}`);
  assert.equal(pamphlet.liveName, "改名");
  assert.deepEqual(pamphlet.design, { themeId: "christmas-art", layoutId: "board" });
  assert.equal((await ok("get_overview")).pamphlet_url, url);
  assert.ok(!JSON.stringify(pamphlet).includes("desiredTime"), "運営だけの情報は公開しない");
});
