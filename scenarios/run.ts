import { spawn, execSync, execFileSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(__dirname, "..");
const [which = "all", seedArg = "42"] = process.argv.slice(2);
const seed = Number(seedArg);

// Seeded random numbers: same seed, same sequence of faults.
function rng(s: number) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(seed);
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
let failures = 0;

function check(name: string, ok: boolean, detail = "") {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${detail ? " (" + detail + ")" : ""}`);
  if (!ok) failures++;
}

function sh(cmd: string, dir: string): { ok: boolean; out: string } {
  try {
    return { ok: true, out: execSync(cmd, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) };
  } catch (e: any) {
    return { ok: false, out: String(e.stdout ?? "") + String(e.stderr ?? "") };
  }
}

// Scenario 1: duplicate and late callbacks charge once. Needs the payments server (npm run dev).
async function s1() {
  const base = "http://localhost:3001";
  const post = (p: string, b: object) =>
    fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
  const applicantId = `S1-${seed}-${Date.now()}`;
  const pay: any = await (await post("/pay", { applicantId })).json();
  const n = 3 + Math.floor(r() * 5);
  console.log(`  sending ${n} callbacks with random delays, then one late callback`);
  await Promise.all(
    Array.from({ length: n }, async () => {
      await sleep(Math.floor(r() * 300));
      return post("/callback", { paymentId: pay.id, status: "SUCCESS" });
    })
  );
  await sleep(2000); // stands in for "an hour late"
  const late = await post("/callback", { paymentId: pay.id, status: "SUCCESS" });
  const charges: any = await (await fetch(`${base}/applicants/${applicantId}/charges`)).json();
  check("late callback accepted without error", late.status === 200);
  check("exactly one fee charge", charges.count === 1, `count=${charges.count}`);
}

// Scenario 2: allocation is valid and identical on rerun.
async function s2() {
  const dir = path.join(root, "services", "allocation");
  check("allocation tests pass", sh("npm test", dir).ok);
  check("seed data loaded", sh("npm run seed", dir).ok);
  const a = sh("npm run allocate", dir);
  const b = sh("npm run allocate", dir);
  const ha = a.out.match(/result hash: (\w+)/)?.[1];
  const hb = b.out.match(/result hash: (\w+)/)?.[1];
  check("two runs give the same result hash", !!ha && ha === hb, `${ha} vs ${hb}`);
}

// Scenario 4: kill the admit card worker mid-run, restart, expect no gaps.
async function s4() {
  const dir = path.join(root, "services", "admitcards");
  execFileSync(
    "docker",
    ["compose", "exec", "-T", "postgres", "psql", "-U", "pariksha", "-d", "pariksha", "-c", 'delete from admitcards."AdmitCard"'],
    { cwd: root, stdio: "ignore" }
  );
  const startWorker = (delayMs: string) =>
    spawn(process.execPath, ["--import", "tsx", "src/worker.ts"], {
      cwd: dir,
      env: { ...process.env, DELAY_MS: delayMs },
      stdio: "ignore",
    });

  const w1 = startWorker("30");
  await sleep(3000);
  check("1000 jobs enqueued", sh("npm run enqueue 1000", dir).ok);
  const killAfter = 4000 + Math.floor(r() * 6000);
  console.log(`  killing worker after ${killAfter} ms`);
  await sleep(killAfter);
  w1.kill("SIGKILL");
  await sleep(1000);
  const w2 = startWorker("10");

  let passed = false;
  for (let i = 0; i < 40 && !passed; i++) {
    await sleep(5000);
    passed = sh("npm run verify 1000", dir).ok;
  }
  w2.kill("SIGKILL");
  check("after restart: 1000 cards, no gaps, no duplicates", passed);
}

// Scenarios 7 and 10: run the scoring tests (batch dedupe, rescoring with reasons).
async function s7() {
  const t = sh("npm test", path.join(root, "services", "scoring"));
  check("scenario 7: same batch twice stored once", t.ok && t.out.includes("scenario 7"));
  check("scenario 10 reuses the same test run", t.ok && t.out.includes("scenario 10"));
}

const scenarios: Record<string, () => Promise<void>> = { "1": s1, "2": s2, "4": s4, "7": s7, "10": s7 };

async function main() {
  const list = which === "all" ? ["1", "2", "4", "7"] : [which];
  console.log(`seed ${seed}`);
  for (const id of list) {
    if (!scenarios[id]) {
      console.log(`unknown scenario ${id}`);
      failures++;
      continue;
    }
    console.log(`\nScenario ${id}`);
    try {
      await scenarios[id]();
    } catch (e: any) {
      check(`scenario ${id} ran without crashing`, false, e.message);
    }
  }
  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}
main();