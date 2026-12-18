export type ReserveCost = (maximum: number) => Promise<(actual: number) => Promise<void>>
