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

const port = 3001;
app.listen(port, () => console.log(`payments service listening on ${port}`));