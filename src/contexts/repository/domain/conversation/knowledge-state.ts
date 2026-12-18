export function usableKnowledge(confirmed: boolean, live: boolean, values: number) {
  return confirmed && live && values === 1
}
