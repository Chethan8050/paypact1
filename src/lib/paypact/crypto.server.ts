import { getConfig } from "./config.server";

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
const unhex = (s: string) => {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
};

async function aesKey() {
  const secret = getConfig().bankEncryptionKey;
  if (!secret) throw new Error("BANK_ENCRYPTION_KEY is not set");
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** AES-256-GCM. Format: v2:iv:ciphertext+tag (hex). */
export async function encryptSecret(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), enc.encode(plain));
  return `v2:${hex(iv)}:${hex(ct)}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [v, ivHex, ctHex] = payload.split(":");
  if (v !== "v2" || !ivHex || !ctHex) throw new Error("Unsupported encrypted payload");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unhex(ivHex) }, await aesKey(), unhex(ctHex));
  return new TextDecoder().decode(pt);
}

export async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
