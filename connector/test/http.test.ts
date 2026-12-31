import assert from "node:assert/strict";
import test from "node:test";
import { connect, MemoryStore, sampleRoom, setup, CODE } from "./helpers";

test("鍵が違うとつながらない", async () => {
  await assert.rejects(connect(new MemoryStore({ [`rooms/${CODE}`]: sampleRoom() }), "x".repeat(40)));
});
test("ツールの一覧と注釈", async () => {
  const { client } = await setup();
  const { tools } = await client.listTools();
  assert.equal(new Set(tools.map((tool) => tool.name)).size, tools.length);
  for (const tool of tools) {
    assert.ok(tool.description && tool.annotations, tool.name);
    assert.equal(tool.inputSchema.type, "object", tool.name);
    if (/^(get|list|find|check)_/.test(tool.name)) assert.equal(tool.annotations.readOnlyHint, true, tool.name);
    else assert.equal(tool.annotations.readOnlyHint, false, tool.name);
  }
  console.log(`${tools.length} tools, ${JSON.stringify(tools).length} chars`);
});
test("読み取りは何も書き込まない", async () => {
  const { store, ok } = await setup();
  const before = JSON.stringify([...store.docs]);
  const view = await ok("get_overview");
  assert.equal(view.live_name, "テストライブ");
  assert.deepEqual(view.bands.unplaced, ["デルタ"]);
  assert.equal(view.pamphlet_published, false);
  assert.equal((await ok("get_timetable", { day: "1日目", include_members: true })).days[0].slots.length, 5);
  assert.equal((await ok("list_bands", { placed: false })).count, 1);
  assert.equal((await ok("list_bands", { query: "山田" })).count, 2);
  assert.equal((await ok("get_band", { band: "あるふぁ".replace("あるふぁ", "アルファ") })).setlist.length, 1);
  const found = await ok("find_member", { name: "山田太郎" });
  assert.equal(found.members.length, 1);
  assert.equal(found.members[0].bands.length, 2);
  await ok("check_timetable");
  await ok("list_applications");
  await ok("list_recent_changes");
  assert.equal(JSON.stringify([...store.docs]), before);
});
test("存在しないルームと、あいまいな指定", async () => {
  const empty = await connect(new MemoryStore({}));
  await empty.fail("get_overview", {}, /ルームが見つかりません/);
  const { fail } = await setup();
  await fail("get_band", { band: "ゼータ" }, /見つかりません/);
  await fail("remove_slot", { slot: "空き枠" }, /複数あります/);
});
