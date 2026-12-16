import { LANGUAGES } from "../lib/languages.js";

export default function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  response.setHeader("Cache-Control", "no-store");
  return response.status(200).json({
    ok: true,
    languages: Object.keys(LANGUAGES)
  });
}
