/**
 * [WHO]: Provides the handwritten feed decision baseline
 * [FROM]: Fixed feed snapshot contract
 * [TO]: Comparison and offline tests
 * [HERE]: scripts/heuristic-learning/manual.ts
 */

export const manualSource = `function decide(snapshot) {
  for (const item of snapshot.items) {
    let highestSeen = -1;
    for (const old of snapshot.seen) {
      if (old.source === item.source && old.id === item.id) {
        highestSeen = Math.max(highestSeen, old.rev);
      }
    }
    if (item.rev > highestSeen) return { wakeAgent: true };
  }
  return { wakeAgent: false };
}`;
