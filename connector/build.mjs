// アプリのロジック(../src)ごと 1 ファイルにまとめ、Vercel にそのまま置ける形(.vercel/output)にする。
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = dirname(fileURLToPath(import.meta.url));
const test = process.argv.includes("--test");
const output = join(root, ".vercel/output");
const functionDir = join(output, "functions/mcp.func");

const options = {
  absWorkingDir: root,
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  define: { "import.meta.env.BASE_URL": '"/"' },
  banner: {
    js: [
      // 日付と時刻の計算(アプリ側のコードも含む)を、すべて日本時間で行う。
      'process.env.TZ = "Asia/Tokyo";',
      'import { createRequire as __createRequire } from "node:module";',
      "const require = __createRequire(import.meta.url);",
    ].join("\n"),
  },
  plugins: [
    {
      name: "no-browser-storage",
      setup: (b) => b.onResolve({ filter: /\/appRoleStorage$/ }, () => ({ path: join(root, "src/storageStub.ts") })),
    },
  ],
  logLevel: "warning",
};

if (test) {
  await rm(join(root, ".test"), { recursive: true, force: true });
  const files = (await readdir(join(root, "test"))).filter((name) => name.endsWith(".test.ts"));
  await build({ ...options, entryPoints: files.map((name) => join("test", name)), outdir: ".test", outExtension: { ".js": ".mjs" } });
} else {
  await rm(output, { recursive: true, force: true });
  await mkdir(functionDir, { recursive: true });
  await build({ ...options, entryPoints: ["src/vercel.ts"], outfile: join(functionDir, "index.mjs"), minifySyntax: true });
  await writeFile(
    join(functionDir, ".vc-config.json"),
    JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, maxDuration: 60, regions: ["hnd1"] }),
  );
  await writeFile(
    join(output, "config.json"),
    JSON.stringify({ version: 3, routes: [{ src: "/mcp/.*", dest: "/mcp" }] }),
  );
  console.log("built .vercel/output");
}
