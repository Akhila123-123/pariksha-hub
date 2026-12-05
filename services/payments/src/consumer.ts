import amqp from "amqplib";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";

async function main() {
  const conn = await amqp.connect(url);
  const ch = await conn.createChannel();
  await ch.assertExchange("events", "topic", { durable: true });
  await ch.assertQueue("demo.payment-events", { durable: true });
  await ch.bindQueue("demo.payment-events", "events", "payment.succeeded");
  ch.prefetch(10);
  console.log("consumer running");

  await ch.consume("demo.payment-events", async (msg) => {
    if (!msg) return;
    const event = JSON.parse(msg.content.toString());
    try {
      await prisma.processedMessage.create({ data: { messageId: event.id } });
    } catch (e: any) {
      if (e.code === "P2002") {
        console.log("already handled, skipping", event.id);
        ch.ack(msg);
        return;
      }
      throw e;
    }
    console.log("handled", event.type, JSON.stringify(event.payload));
    ch.ack(msg);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});