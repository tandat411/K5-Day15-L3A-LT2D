import { Client } from "minio";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const bucket = process.env.MINIO_BUCKET ?? "vinuni-assets";

function minioClient() {
  return new Client({ endPoint: process.env.MINIO_ENDPOINT!, port: Number(process.env.MINIO_PORT ?? 9000), useSSL: process.env.MINIO_USE_SSL === "true", accessKey: process.env.MINIO_ACCESS_KEY!, secretKey: process.env.MINIO_SECRET_KEY! });
}

export async function storeUpload(file: File, prefix: string) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(file.name).slice(0, 12);
  const key = `${prefix}/${randomUUID()}${ext}`;
  if (process.env.MINIO_ENDPOINT) {
    const client = minioClient();
    const exists = await client.bucketExists(bucket).catch(() => false);
    if (!exists) await client.makeBucket(bucket);
    await client.putObject(bucket, key, bytes, bytes.byteLength, { "Content-Type": file.type || "application/octet-stream" });
  } else {
    const localDir = path.join(process.cwd(), "uploads", prefix);
    await mkdir(localDir, { recursive: true });
    await writeFile(path.join(localDir, path.basename(key)), bytes);
  }
  return { bucket, key, size: bytes.byteLength };
}

export async function readStoredText(objectKey: string) {
  if (process.env.MINIO_ENDPOINT) {
    const stream = await minioClient().getObject(bucket, objectKey);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks).toString("utf8");
  }
  return readFile(path.join(process.cwd(), "uploads", objectKey), "utf8");
}

export async function readStoredBytes(objectKey: string) {
  if (process.env.MINIO_ENDPOINT) {
    const stream = await minioClient().getObject(bucket, objectKey);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }
  return readFile(path.join(process.cwd(), "uploads", objectKey));
}
