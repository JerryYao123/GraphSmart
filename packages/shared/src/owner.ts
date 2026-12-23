import { unseal, type Sealed } from "./vault.ts";

/**
 * Lets the site's owner run any Imposter game by joining under a private name. The name isn't written here: it unlocks a signing key,
 * and the host's device checks the signature, so the name itself is never sent to anyone.
 */
const locked: Sealed = {"rounds":600000,"salt":"vcyy/6P4EAS/XAr/0PXkcQ==","iv":"BsHf82wreXzbl3ZL","data":"4zvo2QX+MGq/dW7sFGK/U4NW7sbnPGV8SQfdMWLfGmsOGa45kPpiPuLOZPH1b2wsHRPfw/b+b/uHCzDdEelzG2aG9fVIA6PNb1OYy4o8HPvoQM66ALVRo57oQ8uxtzUWr5QPgQey4kxGfVvmDvno7yCD2H9Q7yMBVPhz2FysvtoQTB/JeFpJCBwwdsgTcEtr5b3ndVvPmK9LgH0/MvHspYExrelVJq6gUlacNzFCNeEmqCcrW2Cz/rEuiyUhiOvaP0+4Cb34KbvKyDnuQBJjhd2ihLCbhQ=="};
const lock: JsonWebKey = {"kty":"EC","crv":"P-256","x":"vL6Uk5Lqx46kRdsSQaiMtZSRVJ_xZXhJ7f0aPQUT-sY","y":"Hxs6w6A9Zj4ZK-AkkkftUc9Vv5C_jUiB9ezxVfdA5KA"};
const curve = { name: "ECDSA", namedCurve: "P-256" }, method = { name: "ECDSA", hash: "SHA-256" };

export interface Owner { name: string; sign: (text: string) => Promise<string> }

/** The name to show and a way to sign, if this is the owner's private name. */
export async function owner(typed: string): Promise<Owner | null> {
  const name = typed.trim().toLowerCase().replace(/\s+/g, " ");
  if (!name.includes(" ")) return null; // unlocking is slow on purpose, so most people skip it
  const found = await unseal<{ name: string; key: JsonWebKey }>(locked, name);
  if (!found) return null;
  const key = await crypto.subtle.importKey("jwk", found.key, curve, false, ["sign"]);
  return { name: found.name, sign: async (text) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign(method, key, new TextEncoder().encode(text))))) };
}

export async function signedByOwner(text: string, signature: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("jwk", lock, curve, false, ["verify"]);
    return await crypto.subtle.verify(method, key, Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)), new TextEncoder().encode(text));
  } catch {
    return false;
  }
}
