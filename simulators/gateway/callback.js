// Usage: node simulators\gateway\callback.js <paymentId> <times> <delayMs>
const [paymentId, times = "2", delayMs = "0"] = process.argv.slice(2);
const url = "http://localhost:3001/callback";

async function main() {
  for (let i = 1; i <= Number(times); i++) {
    if (i > 1) await new Promise((r) => setTimeout(r, Number(delayMs)));
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, status: "SUCCESS" }),
    });
    console.log(`callback ${i}:`, r.status, await r.text());
  }
}
main();