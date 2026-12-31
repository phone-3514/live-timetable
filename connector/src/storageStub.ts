// アプリの appRoleStorage.ts の代わり(build.mjs が差し替える)。サーバーには localStorage が
// なく、前のリクエストの状態を持ち越してもいけないので、何も保存しない。
import type { StateStorage } from "zustand/middleware";

export const organizerStateStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
