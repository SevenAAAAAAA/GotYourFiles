export function decodeEscapedText(raw: string) {
  let current = raw;
  for (let i = 0; i < 3; i++) {
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {}
    if (next === current) break;
    current = next;
  }
  if (/[\\][nrt"\\]/.test(current)) {
    current = current
      .replace(/\\r/g, "\r")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, "\"")
      .replace(/\\\\/g, "\\");
  }
  return current;
}

export function tryParseJsonText(v: string) {
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

export function parseSearchParamsLoose(rawQuery: string) {
  const params = new Map<string, string[]>();
  let queryForSplit = rawQuery;
  // Some deep-links encode the whole query once, e.g. data%3D%7B...%7D.
  // Decode only one layer before split, to avoid breaking nested "&" inside JSON values.
  if (!queryForSplit.includes("=") && /%3D/i.test(queryForSplit)) {
    try {
      queryForSplit = decodeURIComponent(queryForSplit);
    } catch {}
  }
  const parts = queryForSplit.split("&");
  for (const part of parts) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const rawKey = eq >= 0 ? part.slice(0, eq) : part;
    const rawValue = eq >= 0 ? part.slice(eq + 1) : "";
    const key = decodeEscapedText(rawKey);
    const value = decodeEscapedText(rawValue);
    const prev = params.get(key) ?? [];
    prev.push(value);
    params.set(key, prev);
  }
  return params;
}

export function parseUrlJsonParam(s: string): null | { url: string; params: Record<string, unknown> } {
  if (!s.includes("://") || !s.includes("?")) return null;
  const qIndex = s.indexOf("?");
  const baseUrl = qIndex >= 0 ? s.slice(0, qIndex) : s;
  const query = qIndex >= 0 ? s.slice(qIndex + 1) : "";
  const params: Record<string, unknown> = {};
  let hasJsonParam = false;
  const candidates = new Set(["data", "payload", "params", "query"]);
  const decodedOnceMap = parseSearchParamsLoose(query);

  for (const [key, values] of decodedOnceMap.entries()) {
    const value = values[0] ?? "";
    if (candidates.has(key) && /^\s*[\{\[]/.test(value)) {
      const parsed = tryParseJsonText(value);
      if (parsed !== null) {
        params[key] = normalizeEscapedValue(parsed);
        hasJsonParam = true;
        continue;
      }
    }
    params[key] = value;
  }

  return hasJsonParam ? { url: baseUrl, params } : null;
}

export function normalizeEscapedValue(value: unknown): unknown {
  if (typeof value === "string") {
    const urlParsedRaw = parseUrlJsonParam(value);
    if (urlParsedRaw) {
      return urlParsedRaw;
    }
    const decoded = decodeEscapedText(value);
    const parsed = tryParseJsonText(decoded);
    if (parsed !== null) {
      return normalizeEscapedValue(parsed);
    }
    const urlParsed = parseUrlJsonParam(decoded);
    if (urlParsed) {
      return urlParsed;
    }
    return decoded;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeEscapedValue(item));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, normalizeEscapedValue(v)]),
    );
  }
  return value;
}
