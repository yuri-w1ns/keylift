/**
 * Returns a function that takes key codes one by one and says when they spell the sequence.
 * Physical codes work the same in any layout.
 */
export function createSequenceMatcher(sequence: string[]) {
  let recent: string[] = [];
  return (code: string): boolean => {
    recent = [...recent, code].slice(-sequence.length);
    const hit = recent.length === sequence.length && recent.every((c, i) => c === sequence[i]);
    if (hit) recent = [];
    return hit;
  };
}
