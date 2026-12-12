// Local Node entry point (Node 20+). For development and sandbox testing only: it binds to 127.0.0.1 by
// default and takes the client IP from the socket (no proxy headers are trusted).
//
//   npm start            (reads .env with node --env-file)
//
// Production runs on Supabase Edge Functions (adapters/supabase) or Cloudflare Workers (adapters/cloudflare).

import { createServer } from "node:http";
import { Readable } from "node:stream";
import { buildApp } from "../bootstrap.js";
import { SECURITY_HEADERS } from "../../src/http/headers.js";

// Methods the app routes; anything else (TRACE, CONNECT, made-up methods) is answered here with 405.
const KNOWN_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

/** A fixed JSON error with the same security headers the app puts on every response. */
export function fallbackResponse(res, status, code, message) {
  if (!res.headersSent) res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: { code, message } }));
}

const MAX_BODY = 300 * 1024; // a hard ceiling above the app's own limits (16 KB API, 256 KB webhooks)

export function toRequest(req, origin) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) for (const item of v) headers.append(k, item);
    else if (typeof v === "string") headers.set(k, v);
  }
  const init = { method: req.method, headers };
  if (req.method !== "GET" && req.method !== "HEAD") {
    let seen = 0;
    const capped = Readable.toWeb(req).pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          seen += chunk.byteLength;
          if (seen > MAX_BODY) controller.error(new Error("body too large"));
          else controller.enqueue(chunk);
        },
      }),
    );
    init.body = capped;
    init.duplex = "half";
  }
  return new Request(new URL(req.url || "/", origin), init);
}

export async function writeResponse(res, response) {
  const headers = {};
  response.headers.forEach((v, k) => {
    headers[k] = v;
  });
  res.writeHead(response.status, headers);
  if (response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    res.end(buf);
  } else {
    res.end();
  }
}

export function startServer(env = process.env) {
  const { app, logger } = buildApp(env);
  const host = env.HOST || "127.0.0.1";
  const port = Number(env.PORT || 8787);
  const server = createServer(async (req, res) => {
    if (!KNOWN_METHODS.has(req.method)) {
      fallbackResponse(res, 405, "method_not_allowed", "That isn't supported.");
      return;
    }
    try {
      const request = toRequest(req, `http://${host}:${port}`);
      const response = await app.fetch(request, { clientIp: req.socket.remoteAddress || "unknown" });
      await writeResponse(res, response);
    } catch (err) {
      logger.error("node.request_failed", { err });
      fallbackResponse(res, 500, "internal_error", "Something went wrong on our side. Please try again.");
    }
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;
  server.listen(port, host, () => logger.info("node.listening", { host, port }));
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    startServer();
  } catch (err) {
    // loadConfig names the variables that are missing or wrong, never their values.
    console.error(err && err.message ? err.message : "startup failed");
    process.exit(1);
  }
}
