import { executeCode } from "../lib/execute.js";
import { validateRunRequest } from "../lib/languages.js";

const rateLimit = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

function isRateLimited(request) {
  const forwardedFor = request.headers["x-forwarded-for"];
  const key = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor?.split(",")[0]?.trim() || request.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (rateLimit.get(key) || []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS
  );

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimit.set(key, recent);
    return true;
  }

  recent.push(now);
  rateLimit.set(key, recent);
  return false;
}

async function readBody(request) {
  if (request.body && typeof request.body === "object") return request.body;
  if (typeof request.body === "string") return JSON.parse(request.body || "{}");

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 128 * 1024) {
      const error = new Error("Request body is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  if (isRateLimited(request)) {
    return response.status(429).json({
      error: "Too many run requests. Please wait a minute and try again."
    });
  }

  try {
    const body = await readBody(request);
    const validation = validateRunRequest(body);
    if (!validation.ok) {
      return response.status(400).json({ error: validation.error });
    }

    const result = await executeCode(validation.value);
    return response.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || (error instanceof SyntaxError ? 400 : 502);
    return response.status(statusCode).json({
      error:
        statusCode === 400
          ? "Request body must be valid JSON."
          : error.message || "Code execution failed. Please try again."
    });
  }
}
