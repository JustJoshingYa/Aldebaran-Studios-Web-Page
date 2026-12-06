// STL model storage in DigitalOcean Spaces. See docs/ARCHITECTURE.md (D11).
// Like db.ts, this creates one shared client; routes only ever use the three helpers below.
import type { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const { SPACES_ACCESS_KEY, SPACES_SECRET_KEY, SPACES_BUCKET, SPACES_REGION = "nyc3" } = process.env;
if (!SPACES_ACCESS_KEY || !SPACES_SECRET_KEY || !SPACES_BUCKET) {
  throw new Error(
    "SPACES_ACCESS_KEY, SPACES_SECRET_KEY and SPACES_BUCKET must be set. See api/.env.example.",
  );
}
const BUCKET: string = SPACES_BUCKET;

const s3 = new S3Client({
  endpoint: `https://${SPACES_REGION}.digitaloceanspaces.com`, // talk to DigitalOcean, not AWS
  region: "us-east-1", // required by the SDK; Spaces ignores it, the endpoint decides
  credentials: { accessKeyId: SPACES_ACCESS_KEY, secretAccessKey: SPACES_SECRET_KEY },
});

// Only ever called with a normalized code (letters and digits), so it can't escape this prefix.
const keyFor = (code: string) => `sessions/${code}/model.stl`;

/** Store (or replace) a session's model. */
export async function putModel(code: string, body: Buffer): Promise<void> {
  await s3.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: keyFor(code), Body: body, ContentType: "model/stl" }),
  );
}

/**
 * A session's model as a stream, or null if there isn't one.
 * The stream can go straight to Fastify's reply.send(), so large files never sit fully in memory.
 */
export async function getModel(code: string): Promise<{ body: Readable; size?: number } | null> {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: keyFor(code) }));
    return { body: res.Body as Readable, size: res.ContentLength };
  } catch (err) {
    if ((err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}

/** Remove a session's model. Succeeds even if it is already gone. */
export async function deleteModel(code: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: keyFor(code) }));
}
