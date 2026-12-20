/**
 * Interpret an already allocated governance namespace. Public requests must
 * still validate the complete ID at the contract boundary; a prefix alone
 * does not establish existence, authorization or a valid external identifier.
 */
export function governedAccountKind(id: string): 'Enterprise' | 'Organization' | undefined {
  if (id.includes('/') || id.trim() !== id) return undefined
  if (id.startsWith('enterprise:') && id.length > 'enterprise:'.length) return 'Enterprise'
  if (id.startsWith('organization:') && id.length > 'organization:'.length) return 'Organization'
}
