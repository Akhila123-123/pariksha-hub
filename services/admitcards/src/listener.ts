import amqp from "amqplib";
import { QUEUE, RABBIT_URL } from "./config";

async function main() {
  const conn = await amqp.connect(RABBIT_URL);
  const ch = await conn.createChannel();
  await ch.assertExchange("events", "topic", { durable: true });
  await ch.assertQueue("admitcards.seat-events", { durable: true });
  await ch.bindQueue("admitcards.seat-events", "events", "seat.allocated");
  await ch.assertQueue(QUEUE, { durable: true, arguments: { "x-max-priority": 10 } });
  ch.prefetch(50);
  console.log("listener running");

  await ch.consume("admitcards.seat-events", (msg) => {
    if (!msg) return;
    const ev = JSON.parse(msg.content.toString());
    const job = { applicantId: ev.payload.applicantId, centreId: ev.payload.centreId };
    ch.sendToQueue(QUEUE, Buffer.from(JSON.stringify(job)), {
      persistent: true,
      priority: 1,
      contentType: "application/json",
    });
    ch.ack(msg);
  });
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});