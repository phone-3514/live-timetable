import assert from "node:assert/strict";
import test from "node:test";
import { connect, CODE, MemoryStore, sampleRoom, setup } from "./helpers";
import { parseRoomCode } from "../src/events";

const OTHER = "spring27";
const two = () => setup(sampleRoom(), {
  [`rooms/${OTHER}`]: { ...sampleRoom(), liveName: "新歓ライブ" },
  "viewerCodes/viewer01": { organizerRoomId: OTHER },
});
const other = (store: MemoryStore) => store.read(`rooms/${OTHER}`);

test("コードの読み取り", () => {
  for (const text of ["spring27", " SPRING27 ", "spri-ng27", "ｓｐｒｉｎｇ２７", "https://a.example/live-timetable/?room=spring27", "https://a.example/?x=1&room=spring27#top"]) {
    assert.equal(parseRoomCode(text), OTHER, text);
  }
  for (const text of ["", "short", "spring277", "https://a.example/?room=bad", "rooms/abc", "spring2/"]) assert.equal(parseRoomCode(text), null, text);
});
test("何も登録していなくても、最初のイベントがそのまま使える", async () => {
  const { store, ok } = await setup();
  assert.deepEqual((await ok("list_events")).events.map((one: any) => [one.no, one.name, one.current]), [[1, "テストライブ", true]]);
  assert.equal((await ok("get_overview")).event, "テストライブ");
  assert.equal(store.read(`rooms/${CODE}--events`), null, "読み取りでは一覧を書き込まない");
});
test("追加 → 名前で指定 → 切り替え", async () => {
  const { store, ok } = await two();
  const added = await ok("add_event", { code: "Spring27" });
  assert.equal(added.event, "新歓ライブ");
  assert.ok(!JSON.stringify([added, await ok("list_events")]).includes(OTHER), "コードは返さない");
  assert.equal((await ok("get_overview")).event, "新歓ライブ");
  assert.equal((await ok("get_overview", { event: "テスト" })).event, "テストライブ");
  assert.equal((await ok("get_overview", { event: "1" })).event, "テストライブ");
  assert.equal((await ok("get_overview")).event, "新歓ライブ", "event の指定では既定は変わらない");
  assert.equal((await ok("switch_event", { event: "テストライブ" })).event, "テストライブ");
  assert.equal((await ok("get_overview")).event, "テストライブ");
  assert.equal((await ok("add_event", { code: OTHER })).total, 2, "二重に登録しない");
  assert.equal((await (await connect(store)).ok("get_overview")).event, "新歓ライブ", "別の接続にも引き継ぐ");
});
test("変更・元に戻す・下見は、指定したイベントだけに効く", async () => {
  const { store, ok, fail } = await two();
  await ok("add_event", { code: OTHER });
  await ok("switch_event", { event: "テストライブ" });
  const home = JSON.stringify(store.room);
  const changed = await ok("unplace_band", { band: "アルファ", event: "新歓ライブ" });
  assert.equal(changed.event, "新歓ライブ");
  assert.equal(JSON.stringify(store.room), home);
  assert.equal(other(store).days[0].slots[0].bandId, null);
  await fail("undo_last_change", {}, /元に戻せる変更がありません.*対象のイベント: テストライブ/);
  await ok("undo_last_change", { event: "新歓ライブ" });
  assert.notEqual(other(store).days[0].slots[0].bandId, null);

  const { proposal_id } = await ok("preview_delete_bands", { bands: ["アルファ"], event: "新歓ライブ" });
  await fail("confirm_change", { proposal_id }, /見つかりません/);
  assert.equal(JSON.stringify(store.room), home);
  assert.equal((await ok("confirm_change", { proposal_id, event: "新歓ライブ" })).event, "新歓ライブ");
  assert.equal(other(store).bands.length, 3);
  assert.equal(JSON.stringify(store.room), home);
});
test("名前を変えたら、結果も一覧も新しい名前になる", async () => {
  const { ok } = await two();
  await ok("add_event", { code: OTHER });
  assert.equal((await ok("update_event", { live_name: "春ライブ" })).event, "春ライブ");
  assert.equal((await ok("get_overview", { event: "春ライブ" })).event, "春ライブ");
});
test("同時に来た別イベントの処理が混ざらない", async () => {
  const { store, ok } = await two();
  await ok("add_event", { code: OTHER });
  await Promise.all(Array.from({ length: 10 }, (_, i) =>
    ok("get_overview", { event: i % 2 ? "新歓ライブ" : "テストライブ" }).then((view) => assert.equal(view.live_name, view.event))));
  await Promise.all([ok("update_event", { venue: "A", event: "新歓ライブ" }), ok("update_event", { venue: "B", event: "テストライブ" })]);
  assert.deepEqual([other(store).venue, other(store).liveName, store.room.venue, store.room.liveName], ["A", "新歓ライブ", "B", "テストライブ"]);
});
test("間違ったコード・名前", async () => {
  const { store, fail } = await two();
  await fail("add_event", { code: "zzzzzzzz" }, /見つかりません/);
  await fail("add_event", { code: "viewer01" }, /一般閲覧用/);
  await fail("add_event", { code: `${CODE}--undo-1` }, /8 文字/);
  await fail("get_overview", { event: "新歓ライブ" }, /登録されていません.*テストライブ/);
  assert.equal(store.read(`rooms/${CODE}--events`), null);
});
test("同じ名前のイベントは番号で選ぶ", async () => {
  const { store, ok, fail } = await two();
  store.docs.set(`rooms/${OTHER}`, JSON.stringify({ ...other(store), liveName: "テストライブ", venue: "別会場" }));
  await ok("add_event", { code: OTHER });
  await fail("get_overview", { event: "テストライブ" }, /複数あります: 1\. .*2\. /);
  assert.equal((await ok("get_overview", { event: "2" })).venue, "別会場");
});
test("一覧から外す・アプリで消されたイベント", async () => {
  const { store, ok, fail } = await two();
  await fail("remove_event", { event: "テストライブ" }, /最後の 1 件/);
  await ok("add_event", { code: OTHER });
  store.docs.delete(`rooms/${OTHER}`);
  await fail("get_overview", {}, /ルームが見つかりません/);
  assert.ok((await ok("list_events")).events[1].problem);
  await fail("switch_event", { event: "新歓ライブ" }, /削除された/);
  assert.equal((await ok("remove_event", { event: "新歓ライブ" })).current, "テストライブ");
  assert.equal((await ok("get_overview")).event, "テストライブ");
  assert.ok(store.room, "イベントのデータは消えない");
});
