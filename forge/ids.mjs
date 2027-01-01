import { createHash } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Stable Foundry document ids, so a rebuilt package replaces the same documents. */
export function documentId(...path) {
  const hash = createHash("sha256").update(path.join("/")).digest();
  return Array.from(hash.subarray(0, 16), byte => ALPHABET[byte % ALPHABET.length]).join("");
}
