/** Something only readable with a code. The site is public, so the code has to be the key itself rather than a check that could be skipped. */
export interface Sealed { rounds: number; salt: string; iv: string; data: string }

const rounds = 600000;
const pack = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
const unpack = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function keyFrom(code: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.trim().normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function seal(content: unknown, code: string): Promise<Sealed> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(code, salt, rounds), new TextEncoder().encode(JSON.stringify(content)));
  return { rounds, salt: pack(salt), iv: pack(iv), data: pack(new Uint8Array(data)) };
}

/** The content, or null when the code is wrong. */
export async function unseal<T>(sealed: Sealed, code: string): Promise<T | null> {
  const key = await keyFrom(code, unpack(sealed.salt), sealed.rounds);
  try {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unpack(sealed.iv) }, key, unpack(sealed.data))));
  } catch {
    return null;
  }
}
