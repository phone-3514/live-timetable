import { createHash, timingSafeEqual } from "node:crypto";
import { createMcpHandler } from "@modelcontextprotocol/server";
import type { DocStore } from "./docStore";
import { Events } from "./events";
import { buildServer } from "./server";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** roomCode は最初につなぐイベント。ほかのイベントは add_event で足す。 */
export type Config = { store: DocStore; roomCode: string; secret: string; appUrl: string };

/** /mcp/<鍵> だけに応える。鍵が違えば、何があるかを明かさずに 404 を返す。 */
export function createEndpoint({ store, roomCode, secret, appUrl }: Config) {
  const expected = digest(secret);
  const handler = createMcpHandler(() => buildServer(new Events(store, roomCode, appUrl)));
  return async (request: Request): Promise<Response> => {
    const given = /^\/mcp\/([^/]+)\/?$/.exec(new URL(request.url).pathname)?.[1] ?? "";
    if (!timingSafeEqual(digest(given), expected)) return new Response("Not found", { status: 404 });
    return handler.fetch(request);
  };
}
