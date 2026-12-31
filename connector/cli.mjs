// vercel コマンドを探して実行する。nvm で入れた vercel は、ターミナルの設定によっては
// PATH に入っていないので、見つからないときのために nvm の場所も PATH の後ろに足す。
// ファイル名を vercel.* にしないこと: Vercel が設定ファイルとして読み込んでしまう。
// 単体でも使える: node cli.mjs deploy --prebuilt --prod
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const nvm = join(homedir(), ".nvm/versions/node");
const extra = existsSync(nvm) ? readdirSync(nvm).map((v) => join(nvm, v, "bin")).filter((d) => existsSync(join(d, "vercel"))) : [];
const env = { ...process.env, PATH: [process.env.PATH, ...extra, "/opt/homebrew/bin", "/usr/local/bin"].filter(Boolean).join(delimiter) };

export function vercel(args, options = {}) {
  const result = spawnSync("vercel", args, { cwd: dirname(fileURLToPath(import.meta.url)), encoding: "utf8", env, ...options });
  if (result.error?.code === "ENOENT") {
    console.error("\n✖ vercel コマンドが見つかりません。npm install -g vercel で入れてから、もう一度試してください。");
    process.exit(1);
  }
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(vercel(process.argv.slice(2), { stdio: "inherit" }).status ?? 1);
