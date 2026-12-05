import amqp from "amqplib";
import { PrismaClient } from "@prisma/client";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { BUCKET, QUEUE, RABBIT_URL, s3 } from "./config";

const prisma = new PrismaClient();
const delay = Number(process.env.DELAY_MS ?? 50); // slows the worker so you have time to kill it

async function makePdf(applicantId: string, centreId: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([400, 250]);
  page.drawText("ADMIT CARD", { x: 20, y: 210, size: 20, font });
  page.drawText(`Applicant: ${applicantId}`, { x: 20, y: 170, size: 12, font });
  page.drawText(`Centre: ${centreId}`, { x: 20, y: 150, size: 12, font });
  return Buffer.from(await doc.save());
}

async function main() {
  const conn = await amqp.connect(RABBIT_URL);
  const ch = await conn.createChannel();
  await ch.assertQueue(QUEUE, { durable: true, arguments: { "x-max-priority": 10 } });
  ch.prefetch(1);
  console.log(`worker ${process.pid} running`);

  await ch.consume(QUEUE, async (msg) => {
    if (!msg) return;
    const job = JSON.parse(msg.content.toString());
    try {
      const done = await prisma.admitCard.findUnique({ where: { applicantId: job.applicantId } });
      if (done && done.status === "DONE") {
        ch.ack(msg); // already has a card: skip
        return;
      }
      const pdf = await makePdf(job.applicantId, job.centreId);
      const objectKey = `cards/${job.applicantId}.pdf`; // same key every time, so a retry overwrites
      await s3.send(
        new PutObjectCommand({ Bucket: BUCKET, Key: objectKey, Body: pdf, ContentType: "application/pdf" })
      );
      await prisma.admitCard.upsert({
        where: { applicantId: job.applicantId },
        create: { applicantId: job.applicantId, centreId: job.centreId, objectKey },
        update: { objectKey, status: "DONE", attempts: { increment: 1 } },
      });
      await new Promise((r) => setTimeout(r, delay));
      ch.ack(msg); // acknowledge only after the file AND the record are saved
      console.log("done", job.applicantId);
    } catch (e) {
      console.error("failed", job.applicantId, e);
      setTimeout(() => ch.nack(msg, false, true), 2000); // put it back after 2 seconds
    }
  });
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});