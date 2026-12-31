// 最初の 1 回だけ実行する: 最初のイベントのルームコードを聞き、鍵を作り、Vercel に登録して公開し、
// Claude に登録する URL を表示する。もう一度実行すると鍵が新しくなり、前の URL は使えなくなる。
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { vercel } from "./cli.mjs";

const SITE = "https://phone-3514.github.io/live-timetable/";
const PROJECT = "live-timetable-connector";
const cwd = dirname(fileURLToPath(import.meta.url));

function stop(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}
/** 値は引数ではなく標準入力で渡す(プロセス一覧に残さないため)。 */
function run(command, args, { input, allowFail = false } = {}) {
  const result = command === "vercel" ? vercel(args, { input }) : spawnSync(command, args, { cwd, input, encoding: "utf8" });
  if (result.status !== 0 && !allowFail) stop(`${command} ${args.join(" ")} が失敗しました。\n${result.stderr || result.stdout}`);
  return result;
}

/** 公開中のアプリから Firebase のプロジェクト ID を読み取る(もともと公開されている値)。 */
async function findProjectId() {
  const load = async (url) => (await fetch(url)).text();
  const queue = [...(await load(SITE)).matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => new URL(m[1], SITE).href);
  const seen = new Set();
  for (const url of queue) {
    if (seen.has(url)) continue;
    seen.add(url);
    const code = await load(url);
    const found = /projectId:\s*[`"']([a-z0-9-]+)[`"']/.exec(code)?.[1];
    if (found) return found;
    for (const m of code.matchAll(/["'`](?:\.\/|assets\/)([\w.-]+\.js)["'`]/g)) queue.push(new URL(`assets/${m[1]}`, SITE).href);
  }
  return stop("公開中のアプリから Firebase の設定を読み取れませんでした。");
}

if (!process.stdin.isTTY || !process.stdout.isTTY) stop("ターミナルで実行してください。ここではルームコードを入力できず、秘密の URL が記録に残ってしまいます。");
const login = run("vercel", ["whoami"], { allowFail: true });
if (login.status !== 0) stop(`Vercel にログインしているか確認できませんでした。vercel login を実行してから、もう一度試してください。\n${login.stderr}`);

const ask = createInterface({ input: process.stdin, output: process.stdout });
const code = (await ask.question("最初につなぐイベントの運営用ルームコード(8 文字): ")).replace(/[\s-]+/g, "").toLowerCase();
if (!/^[a-z0-9]{8}$/.test(code)) stop("ルームコードは英数字 8 文字です。");

const projectId = await findProjectId();
const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/rooms/${code}`);
if (response.status === 404) stop("そのコードのイベントが見つかりません。観客用のコードではなく、運営用のコードを入れてください。");
if (!response.ok) stop(`Firestore を読めませんでした(${response.status})。`);
const { fields } = await response.json();
const answer = await ask.question(`イベント「${fields.liveName?.stringValue || "(名前なし)"}」につなぎます。よろしいですか？ (y/n): `);
ask.close();
if (answer.trim().toLowerCase() !== "y") stop("中止しました。何も変更していません。");

console.log("Vercel に登録しています…");
run("vercel", ["project", "create", PROJECT], { allowFail: true }); // すでにあれば、そのまま使う
run("vercel", ["link", "--yes", "--project", PROJECT]);
const secret = randomBytes(32).toString("base64url");
for (const [name, value] of [["FIREBASE_PROJECT_ID", projectId], ["ROOM_CODE", code], ["CONNECTOR_SECRET", secret]]) {
  run("vercel", ["env", "add", name, "production", "--force", "--sensitive"], { input: value });
}

console.log("公開しています…");
run(process.execPath, ["build.mjs"]);
const deployed = run("vercel", ["deploy", "--prebuilt", "--prod", "--yes"]);
const deployment = deployed.stdout.match(/https:\/\/[\w.-]+\.vercel\.app/)?.[0] ?? stop("公開先の URL が分かりませんでした。");

async function connects(url) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_overview", arguments: {} } }),
      signal: AbortSignal.timeout(20_000),
    });
    return response.ok && (await response.text()).includes("live_name");
  } catch {
    return false;
  }
}

// 公開した直後は URL の割り当てや設定の反映が間に合わないことがあるので、少し待って試し直す。
for (let attempt = 0; attempt < 6; attempt++) {
  if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 3000));
  const { aliases } = JSON.parse(run("vercel", ["inspect", deployment, "--json"]).stdout);
  for (const host of [...(aliases ?? [])].sort((a, b) => a.length - b.length)) {
    const url = `https://${host.replace(/^https?:\/\//, "")}/mcp/${secret}`;
    if (!(await connects(url))) continue;
    console.log(`\n✔ 準備できました。次の URL を Claude の「カスタムコネクタを追加」に貼り付けてください。\n\n${url}\n`);
    console.log("この URL を知っている人は誰でもイベントを編集できます。ほかの人に見せたり、チャットに貼ったりしないでください。");
    process.exit(0);
  }
}
stop("公開はできましたが、接続を確認できませんでした。Vercel の画面で Deployment Protection の設定を確かめてください。");
