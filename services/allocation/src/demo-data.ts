import { Applicant, Centre } from "./allocate";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeData(seed: number, n: number) {
  const r = rng(seed);
  const districts = ["D1", "D2", "D3", "D4"];
  const centres: Centre[] = [];
  for (const d of districts) {
    for (let i = 1; i <= 3; i++) {
      centres.push({ id: `${d}-C${i}`, district: d, seats: 20 + Math.floor(r() * 20), groundSeats: 3 });
    }
  }
  const applicants: Applicant[] = [];
  for (let i = 1; i <= n; i++) {
        const shuffled = [...districts];
    for (let j = shuffled.length - 1; j > 0; j--) {
      const k = Math.floor(r() * (j + 1));
      [shuffled[j], shuffled[k]] = [shuffled[k], shuffled[j]];
    }
    const prefs = shuffled.slice(0, 3);
    applicants.push({
      id: `APP${String(i).padStart(5, "0")}`,
      prefs,
      appliedAt: 1_700_000_000_000 + Math.floor(r() * 100_000),
      needsGroundFloor: r() < 0.05,
    });
  }
  return { centres, applicants };
}
