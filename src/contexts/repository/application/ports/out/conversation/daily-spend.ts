/** Integer micro-USD, including unresolved provider calls. */
export interface DailySpend {
  read: (day: string) => Promise<number>
  save: (day: string, amount: number) => void
}
