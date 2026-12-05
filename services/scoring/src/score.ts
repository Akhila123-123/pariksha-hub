export type Key = Record<string, string[]>; // question number -> accepted answers
export type Answers = Record<string, string | null>; // question number -> chosen answer or blank

export type Result = { score: number; correct: number; wrong: number };

export function scoreSheet(answers: Answers, key: Key, dropped: number[]): Result {
  let correct = 0;
  let wrong = 0;
  let score = 0;
  const droppedSet = new Set(dropped.map(String));
  for (const q of Object.keys(key)) {
    if (droppedSet.has(q)) {
      score += 1; // dropped question: everyone gets the mark
      correct += 1;
      continue;
    }
    const a = answers[q];
    if (a === null || a === undefined || a === "") continue; // blank
    if (key[q].includes(a)) {
      score += 1;
      correct += 1;
    } else {
      score -= 0.25;
      wrong += 1;
    }
  }
  return { score: Math.round(score * 100) / 100, correct, wrong };
}