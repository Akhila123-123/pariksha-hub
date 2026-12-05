import express from "express";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/pay", async (req, res) => {
  const applicantId = req.body?.applicantId;
  if (!applicantId) {
    res.status(400).json({ error: "applicantId is required" });
    return;
  }
  const payment = await prisma.payment.create({ data: { applicantId } });
  res.status(201).json(payment);
});

app.get("/payments/:id", async (req, res) => {
  const payment = await prisma.payment.findUnique({ where: { id: req.params.id } });
  if (!payment) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(payment);
});

// The gateway calls this when a payment succeeds. It may call twice, or an hour late.
app.post("/callback", async (req, res) => {
  const { paymentId, status } = req.body ?? {};
  if (!paymentId || status !== "SUCCESS") {
    res.status(400).json({ error: "paymentId and status=SUCCESS required" });
    return;
  }
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    res.status(404).json({ error: "unknown payment" });
    return;
  }
  try {
        await prisma.$transaction([
      prisma.feeCharge.create({
        data: { applicantId: payment.applicantId, paymentId },
      }),
      prisma.payment.update({ where: { id: paymentId }, data: { status: "SUCCESS" } }),
      prisma.outboxEvent.create({
        data: {
          type: "payment.succeeded",
          payload: {
            paymentId,
            applicantId: payment.applicantId,
            amountPaise: payment.amountPaise,
          },
        },
      }),
    ]);
    res.json({ result: "applied" });
  } catch (e: any) {
    if (e.code === "P2002") {
      const charge = await prisma.feeCharge.findUnique({
        where: { applicantId: payment.applicantId },
      });
      if (charge && charge.paymentId !== paymentId) {
        await prisma.payment.update({
          where: { id: paymentId },
          data: { status: "DUPLICATE_REFUND_DUE" },
        });
        res.json({ result: "duplicate_payment_flagged_for_refund" });
        return;
      }
      res.json({ result: "duplicate_ignored" });
      return;
    }
    throw e;
  }
});

app.get("/applicants/:id/charges", async (req, res) => {
  const count = await prisma.feeCharge.count({ where: { applicantId: req.params.id } });
  res.json({ applicantId: req.params.id, count });
});

const port = 3001;
app.listen(port, () => console.log(`payments service listening on ${port}`));