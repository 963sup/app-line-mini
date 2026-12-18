export const expenseCurrencies = ['TWD', 'USD', 'JPY'] as const
export type ExpenseCurrency = (typeof expenseCurrencies)[number]

export function isExpenseCurrency(value: unknown): value is ExpenseCurrency {
  return expenseCurrencies.some((currency) => currency === value)
}

/** Parse the source decimal into exact minor units without rounding. */
export function expenseMinorUnits(amount: string, currency: string) {
  const match = /^(?:[1-9]\d{0,8}|0)(\.\d{1,2})?$/u.exec(amount)
  if (!isExpenseCurrency(currency) || !match || !/[1-9]/u.test(amount)) return
  if (currency === 'JPY') return match[1] ? undefined : Number(amount)
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole + fraction.padEnd(2, '0'))
}

/** Pass an exact decimal to Intl, even at the safe-integer limit of a direct submission. */
export function expenseDecimal(minorUnits: number, currency: ExpenseCurrency) {
  if (currency === 'JPY') return minorUnits
  const digits = String(minorUnits).padStart(3, '0')
  return (digits.slice(0, -2) + '.' + digits.slice(-2)) as Intl.StringNumericLiteral
}
