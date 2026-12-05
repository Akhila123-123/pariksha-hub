import amqp from "amqplib";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";

async function main() {
  const seats = await prisma.allocation.findMany({ orderBy: { applicantId: "asc" } });
  const conn = await amqp.connect(url);
  const ch = await conn.createConfirmChannel();
  await ch.assertExchange("events", "topic", { durable: true });
  for (const s of seats) {
    const body = {
      id: `seat:${s.applicantId}:${s.centreId}`,
      type: "seat.allocated",
      version: 1,
      payload: { applicantId: s.applicantId, centreId: s.centreId, groundFloor: s.groundFloor },
      createdAt: new Date().toISOString(),
    };
    ch.publish("events", "seat.allocated", Buffer.from(JSON.stringify(body)), {
      persistent: true,
      messageId: body.id,
      contentType: "application/json",
    });
  }
  await ch.waitForConfirms();
  console.log(`published ${seats.length} seat.allocated events`);
  await conn.close();
}
main().finally(() => prisma.$disconnect());