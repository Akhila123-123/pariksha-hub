export type Centre = { id: string; district: string; seats: number; groundSeats: number };
export type Applicant = {
  id: string;
  prefs: string[];
  appliedAt: number;
  needsGroundFloor: boolean;
};
export type Seat = { applicantId: string; centreId: string; groundFloor: boolean; round: number };

// Pure function: same input (in any order) always gives the same output.
export function allocate(centres: Centre[], applicants: Applicant[]): Seat[] {
  const sortedApplicants = [...applicants].sort(
    (a, b) => a.appliedAt - b.appliedAt || a.id.localeCompare(b.id)
  );
  const sortedCentres = [...centres].sort((a, b) => a.id.localeCompare(b.id));
  const left = new Map(sortedCentres.map((c) => [c.id, { seats: c.seats, ground: c.groundSeats }]));
  const result = new Map<string, Seat>();

  // Round 0 = everyone's first preference, then second, then third.
  for (let round = 0; round < 3; round++) {
    for (const a of sortedApplicants) {
      if (result.has(a.id)) continue;
      const district = a.prefs[round];
      for (const c of sortedCentres) {
        if (c.district !== district) continue;
        const l = left.get(c.id)!;
        if (a.needsGroundFloor) {
          if (l.ground > 0) {
            l.ground--;
            l.seats--;
            result.set(a.id, { applicantId: a.id, centreId: c.id, groundFloor: true, round });
            break;
          }
        } else if (l.seats - l.ground > 0) {
          // Ordinary applicants never use seats reserved for accessibility.
          l.seats--;
          result.set(a.id, { applicantId: a.id, centreId: c.id, groundFloor: false, round });
          break;
        }
      }
    }
  }
  return [...result.values()].sort((x, y) => x.applicantId.localeCompare(y.applicantId));
}