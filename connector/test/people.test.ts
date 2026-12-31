import assert from "node:assert/strict";
import test from "node:test";
import { setup, slotNames } from "./helpers";

const POST = `田中 — 2026/12/01 12:00
バンド名：エコー
演奏時間：15分
希望日程：14日
2年 Vo. 中村さくら
3年 Gt. 山田太郎
1. 青い空/バンドX
2. 夜の街/バンドY`;

test("取り込み → 承認 → 編集 → 取り消し", async () => {
  const { store, ok, fail } = await setup();
  const imported = await ok("import_applications", { text: POST });
  assert.equal(imported.added, 1, JSON.stringify(imported));
  assert.equal(imported.applications[0].band, "エコー");
  assert.equal(imported.applications[0].members.length, 2);
  assert.equal((await ok("import_applications", { text: POST })).added, 0);
  await fail("import_applications", { text: "こんにちは" }, /読み取れません/);

  await ok("approve_applications", { applications: "all_pending" });
  const band = store.room.bands.find((item: any) => item.name === "エコー");
  assert.equal(band.durationMinutes, 15);
  assert.deepEqual(band.allowedDayIds, [store.room.days[1].id]);

  await ok("update_band", { band: "エコー", name: "エコー改", members: ["中村さくら", { name: "新人", part: "Ba.", grade: "1年" }] });
  const app = store.room.applications[0];
  assert.equal(app.bandName, "エコー改", "申請側もそろう");
  assert.equal(app.members[0].part, store.room.bands.at(-1).memberDetails[0].part);
  assert.notEqual(app.members[0].part, "", "名前だけでもパートを引き継ぐ");
  assert.equal(app.members[1].part, "Ba.");

  await ok("update_application", { application: "エコー改", duration_minutes: 25, desired: "" });
  assert.equal(store.room.bands.at(-1).durationMinutes, 25);
  assert.deepEqual(store.room.bands.at(-1).allowedDayIds, []);

  await ok("unapprove_applications", { applications: ["エコー改"] });
  assert.equal(store.room.bands.length, 4);
  assert.equal(store.room.applications[0].approved, false);
});
test("バンドの追加と編集", async () => {
  const { store, ok, fail } = await setup();
  await ok("add_band", { name: "フォックス", members: ["渡辺"], duration_minutes: 12, allowed_days: ["2日目"], rating: 5 });
  const band = store.room.bands.at(-1);
  assert.deepEqual([band.durationMinutes, band.allowedDayIds, band.liveCompositionRating], [12, [store.room.days[1].id], 5]);
  await fail("add_band", { name: "フォックス" }, /すでにあります/);
  await ok("update_band", { band: "フォックス", allowed_days: ["1日目"] });
  assert.deepEqual(store.room.bands.at(-1).allowedDayIds, [store.room.days[0].id]);
  await ok("update_band", { band: "フォックス", allowed_days: ["1日目", "2日目"], duration_minutes: null });
  assert.deepEqual(store.room.bands.at(-1).allowedDayIds, []);
  assert.equal(store.room.bands.at(-1).durationMinutes, undefined);
  const result = await ok("update_band", { band: "アルファ", allowed_days: ["2日目"] });
  assert.match(result.note, /未配置に戻りました/);
  assert.equal(slotNames(store)[0], "空き");
});
test("メンバー名の統一", async () => {
  const { store, ok, fail } = await setup();
  const result = await ok("rename_member", { from: "山田太郎", to: "山田 タロウ" });
  assert.equal(result.bands, 2);
  assert.equal(store.room.bands[0].members[0], "山田 タロウ");
  assert.equal(store.room.bands[3].members[0], "山田 タロウ");
  await fail("rename_member", { from: "誰か", to: "x" }, /見つかりません/);
});
