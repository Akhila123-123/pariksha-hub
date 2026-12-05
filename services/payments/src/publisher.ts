import amqp from "amqplib";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";

async function main() {
  const conn = await amqp.connect(url);
  const ch = await conn.createConfirmChannel();
  await ch.assertExchange("events", "topic", { durable: true });
  console.log("publisher running");

  while (true) {
    const events = await prisma.outboxEvent.findMany({
      where: { publishedAt: null },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    for (const e of events) {
      const body = { id: e.id, type: e.type, version: 1, payload: e.payload, createdAt: e.createdAt };
      ch.publish("events", e.type, Buffer.from(JSON.stringify(body)), {
        persistent: true,
        messageId: e.id,
        contentType: "application/json",
      });
      await ch.waitForConfirms();
      await prisma.outboxEvent.update({ where: { id: e.id }, data: { publishedAt: new Date() } });
      console.log("published", e.type, e.id);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});