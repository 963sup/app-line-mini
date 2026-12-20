/** A quote remains usable only in the same policy, message and source version. */
export type Citation = Readonly<{
  kind?: 'confirmed'
  policyId: string
  id: string
  version: number
  at: number
  quote: string
}>
export function validCitation(
  citation: Citation,
  policyId: string,
  source: { id: string; version: number; at: number; text: string } | undefined,
) {
  return (
    !!source &&
    citation.policyId === policyId &&
    citation.id === source.id &&
    citation.version === source.version &&
    citation.at === source.at &&
    !!citation.quote.trim() &&
    source.text.includes(citation.quote)
  )
}
