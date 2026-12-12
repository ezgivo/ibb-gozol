// Upper bound for how long a spoken text can take; used when no "finished" event arrives.
export function speechTimeoutMs(text: string): number {
  return 2000 + text.length * 120;
}
