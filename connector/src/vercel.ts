// Vercel の関数の入口(Node の req / res と、Web 標準の Request / Response をつなぐ)。
import type { IncomingMessage, ServerResponse } from "node:http";
import { firestoreStore } from "./docStore";
import { createEndpoint } from "./http";

const DEFAULT_APP_URL = "https://phone-3514.github.io/live-timetable/";
let endpoint: ReturnType<typeof createEndpoint> | undefined;

function configured() {
  const { FIREBASE_PROJECT_ID, ROOM_CODE, CONNECTOR_SECRET, APP_URL } = process.env;
  const roomCode = (ROOM_CODE ?? "").replace(/[\s-]+/g, "").toLowerCase();
  // 短い鍵は総当たりで破られうるので、設定ミスとして扱う。
  if (!FIREBASE_PROJECT_ID || !/^[a-z0-9]{8}$/.test(roomCode) || (CONNECTOR_SECRET ?? "").length < 32) return undefined;
  return createEndpoint({
    store: firestoreStore(FIREBASE_PROJECT_ID),
    roomCode,
    secret: CONNECTOR_SECRET!,
    appUrl: APP_URL || DEFAULT_APP_URL,
  });
}

export default async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    endpoint ??= configured();
    if (!endpoint) {
      res.writeHead(503, { "content-type": "text/plain; charset=utf-8" }).end("not configured");
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
    const response = await endpoint(
      new Request(`https://${req.headers.host ?? "localhost"}${req.url}`, {
        method: req.method,
        headers,
        ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) for await (const chunk of response.body) res.write(chunk);
    res.end();
  } catch (error) {
    console.error("connector failed", error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}
