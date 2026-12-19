/**
 * A registered natural person. The UID, not an organization or an external
 * channel identity, identifies the personal account. Profile fields and
 * identity bindings keep their own source models.
 */
export type User = {
  kind: 'User'
  id: string
  displayName: string
  createdAt: string
}
