const siteOrigin = "https://menendez.lat";
const directEndpoint = "https://ulink.direct.vinculo.lat/api/public/direct/assistant";
const bodyLimit = 4_096;

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

function error(code, status) {
  return new Response(JSON.stringify({ error: code }), { status, headers: responseHeaders });
}

async function readQuestion(request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return body + decoder.decode();
      size += value.byteLength;
      if (size > bodyLimit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function onRequest({ request }) {
  const url = new URL(request.url);
  if (url.origin !== siteOrigin || url.search) return error("unavailable", 404);
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response(null, { status: 405, headers: { ...responseHeaders, Allow: "GET, POST" } });
  }

  const headers = { Accept: "application/json", "Accept-Encoding": "identity", Origin: siteOrigin };
  let body;
  if (request.method === "POST") {
    if (request.headers.get("Origin") !== siteOrigin) return error("access_denied", 403);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type") ?? "")) {
      return error("unsupported_content_type", 415);
    }
    body = await readQuestion(request);
    if (body === null) return error("question_too_large", 413);
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(directEndpoint, {
      method: request.method,
      headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(6_000),
    });
    if (response.status === 404) return error("unavailable", 404);
    if (response.status === 409) return error("consent_changed", 409);
    if (response.status === 429) return error("rate_limited", 429);
    if (!response.ok) return error("service_unavailable", 502);
    return Response.json(await response.json(), { headers: responseHeaders });
  } catch {
    return error("service_unavailable", 502);
  }
}
