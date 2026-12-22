/** Private messages between two devices that have never met, through a relay anyone can listen to. */
export interface Letter { iv: string; data: string }

const pack = (bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) => btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(""));
const unpack = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const curve = { name: "ECDH", namedCurve: "P-256" };

export interface Identity { open: string; pair: CryptoKeyPair }

/** A fresh key pair. `open` is the half that can be shown to everyone. */
export async function identity(): Promise<Identity> {
  const pair = await crypto.subtle.generateKey(curve, false, ["deriveKey"]);
  return { open: pack(await crypto.subtle.exportKey("raw", pair.publicKey)), pair };
}

/** The key only these two can work out. Both sides get the same one. */
export async function agree(mine: Identity, theirs: string): Promise<CryptoKey> {
  const other = await crypto.subtle.importKey("raw", unpack(theirs), curve, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: other }, mine.pair.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function lock(key: CryptoKey, message: unknown): Promise<Letter> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: pack(iv), data: pack(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(message)))) };
}

/** Throws if the letter wasn't written with this key. */
export async function unlock<T>(key: CryptoKey, letter: Letter): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unpack(letter.iv) }, key, unpack(letter.data))));
}
