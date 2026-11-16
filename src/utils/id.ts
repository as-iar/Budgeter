let counter = 0;

/** Collision-resistant local id: time + per-session counter + randomness. */
export function createId(prefix: string): string {
  counter = (counter + 1) % 1_679_616; // 36^4
  const time = Date.now().toString(36);
  const seq = counter.toString(36).padStart(4, '0');
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${time}${seq}${rand}`;
}
