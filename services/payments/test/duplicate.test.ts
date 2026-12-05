import test from "node:test";
import assert from "node:assert";

const base = "http://localhost:3001";
const post = (path: string, body: object) =>
  fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

test("two simultaneous success callbacks create exactly one charge", async () => {
  const applicantId = "T" + Date.now();
  const payment: any = await (await post("/pay", { applicantId })).json();
  await Promise.all([
    post("/callback", { paymentId: payment.id, status: "SUCCESS" }),
    post("/callback", { paymentId: payment.id, status: "SUCCESS" }),
  ]);
  const late = await post("/callback", { paymentId: payment.id, status: "SUCCESS" });
  assert.equal(late.status, 200);
  const charges: any = await (await fetch(`${base}/applicants/${applicantId}/charges`)).json();
  assert.equal(charges.count, 1);
});