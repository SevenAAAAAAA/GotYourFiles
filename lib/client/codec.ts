import iconvLite from "iconv-lite";
import "iconv-lite/encodings";
import { Buffer } from "buffer";

export function bytesToBase64(arr: Uint8Array) {
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s);
}

export function base64ToBytes(b64: string) {
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

export function normalizeBase64Input(raw: string) {
  let v = raw.trim();
  const md5Pos = v.search(/\s+md5:/i);
  if (md5Pos > 0) v = v.slice(0, md5Pos).trim();
  v = v.replace(/\s+/g, "");
  v = v.replace(/-/g, "+").replace(/_/g, "/");
  const mod = v.length % 4;
  if (mod !== 0) v += "=".repeat(4 - mod);
  return v;
}

export function isValidBase64(v: string) {
  if (!v) return false;
  if (v.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]*={0,2}$/.test(v);
}

export function encodeTextToBytes(text: string, charset: string) {
  if (charset.toLowerCase() === "utf-8") return new TextEncoder().encode(text);
  try {
    const u8 = iconvLite.encode(text, charset);
    return u8 instanceof Uint8Array ? u8 : Uint8Array.from(u8 as unknown as ArrayLike<number>);
  } catch {
    return new TextEncoder().encode(text);
  }
}

export function decodeBytesToText(bytes: Uint8Array, charset: string) {
  try {
    const dec = new TextDecoder(charset);
    return dec.decode(bytes);
  } catch {
    try {
      return iconvLite.decode(Buffer.from(bytes), charset);
    } catch {
      return new TextDecoder().decode(bytes);
    }
  }
}
