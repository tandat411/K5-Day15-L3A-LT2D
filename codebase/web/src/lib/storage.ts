// File storage with two drivers, picked by STORAGE_DRIVER:
//   "s3"    → any S3-compatible store (RustFS in Docker, Cloudflare R2, AWS S3)
//   "local" → ./uploads on disk (for members who run without Docker)
// Callers only ever see a storage key; the bytes never go into the database.
import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function newStorageKey(folder: string, originalName: string): string {
  const ext = path
    .extname(originalName)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "")
    .slice(0, 10);
  return `${folder}/${randomUUID()}${ext}`;
}

let s3: S3Client | undefined;
function client(): S3Client {
  const e = env();
  s3 ??= new S3Client({
    endpoint: e.S3_ENDPOINT,
    region: e.S3_REGION,
    forcePathStyle: e.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID ?? "", secretAccessKey: e.S3_SECRET_ACCESS_KEY ?? "" },
  });
  return s3;
}

let bucketReady = false;
async function ensureBucket(): Promise<void> {
  if (bucketReady) return;
  const Bucket = env().S3_BUCKET;
  try {
    await client().send(new HeadBucketCommand({ Bucket }));
  } catch {
    await client().send(new CreateBucketCommand({ Bucket }));
  }
  bucketReady = true;
}

function localPath(key: string): string {
  const root = path.resolve(env().LOCAL_UPLOAD_DIR);
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key"); // no ../ escapes
  return full;
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  if (env().STORAGE_DRIVER === "local") {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
    return;
  }
  await ensureBucket();
  await client().send(
    new PutObjectCommand({ Bucket: env().S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
  );
}

export async function getObject(key: string): Promise<Uint8Array> {
  if (env().STORAGE_DRIVER === "local") return new Uint8Array(await readFile(localPath(key)));
  const res = await client().send(new GetObjectCommand({ Bucket: env().S3_BUCKET, Key: key }));
  if (!res.Body) throw new Error(`Object not found: ${key}`);
  return res.Body.transformToByteArray();
}

export async function deleteObject(key: string): Promise<void> {
  if (env().STORAGE_DRIVER === "local") {
    await unlink(localPath(key)).catch(() => undefined);
    return;
  }
  await client().send(new DeleteObjectCommand({ Bucket: env().S3_BUCKET, Key: key }));
}
