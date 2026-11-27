// AES-256-GCM for integration tokens at rest. Output: "v1.<iv>.<tag>.<ciphertext>" (base64url).
// GCM authenticates the data, so a tampered value fails to decrypt instead of returning garbage.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function keyFrom(base64Key: string | undefined): Buffer {
  if (!base64Key) throw new Error("INTEGRATION_TOKEN_KEY chưa đặt (chạy npm run secret rồi dán vào .env)");
  const key = Buffer.from(base64Key, "base64");
  if (key.length !== 32) throw new Error("INTEGRATION_TOKEN_KEY phải là 32 byte dạng base64");
  return key;
}

export function encryptToken(plain: string, base64Key: string | undefined): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(base64Key), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(
    ".",
  );
}

export function decryptToken(sealed: string, base64Key: string | undefined): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Token mã hoá sai định dạng");
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(base64Key), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
