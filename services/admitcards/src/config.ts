import { S3Client } from "@aws-sdk/client-s3";

export const QUEUE = "admitcard.generate";
export const BUCKET = "admitcards";
export const RABBIT_URL = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";

export const s3 = new S3Client({
  region: "us-east-1",
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9090",
  forcePathStyle: true,
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});