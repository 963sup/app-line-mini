export const budgetQueryScope = (subject: string) => ['finance.budget', subject] as const
export const disbursementQueryScope = (subject: string) =>
  ['finance.disbursement', subject] as const
