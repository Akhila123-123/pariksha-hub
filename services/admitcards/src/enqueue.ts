import amqp from "amqplib";
import { QUEUE, RABBIT_URL } from "./config";

// Usage: npm run enqueue 1000
async function main() {
  const n = Number(process.argv[2] ?? 1000);
  const conn = await amqp.connect(RABBIT_URL);
  const ch = await conn.createConfirmChannel();
  // x-max-priority lets urgent jobs (scenario 5) jump ahead later.
  await ch.assertQueue(QUEUE, { durable: true, arguments: { "x-max-priority": 10 } });
  for (let i = 1; i <= n; i++) {
    const job = { applicantId: `APP${String(i).padStart(5, "0")}`, centreId: `C${(i % 12) + 1}` };
    ch.sendToQueue(QUEUE, Buffer.from(JSON.stringify(job)), {
      persistent: true,
      priority: 1,
      contentType: "application/json",
    });
  }
  await ch.waitForConfirms();
  console.log(`enqueued ${n} jobs`);
  await conn.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});