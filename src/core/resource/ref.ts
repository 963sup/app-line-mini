/** Identifies a resource in the namespace defined by its source contract. */
export type ResourceRef<TKind extends string> = { kind: TKind; id: string }

/** Compares identities within the same source namespace. */
export function sameResourceRef(left: ResourceRef<string>, right: ResourceRef<string>) {
  return left.kind === right.kind && left.id === right.id
}

/** Encodes a kind and ID without delimiter ambiguity; callers supply any enclosing namespace. */
export function resourceRefKey({ kind, id }: ResourceRef<string>) {
  return JSON.stringify([kind, id])
}
