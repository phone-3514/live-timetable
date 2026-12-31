// アプリ側のコード(../src)が参照する Vite の変数。ビルド時に build.mjs が置き換える。
interface ImportMeta {
  readonly env: { readonly BASE_URL: string };
}
