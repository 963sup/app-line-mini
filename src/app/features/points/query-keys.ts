/** Scope all Points cache entries by verified actor, then organization. */
export const pointsScope = (subject: string) => ['points.account.read', subject] as const
