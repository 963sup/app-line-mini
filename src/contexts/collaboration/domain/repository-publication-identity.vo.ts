// A request ID is unique only within its repository's publication collection.
// The immutable repository ID, not its mutable owner/name, scopes the identity.
export function publicationIdentity(
  repositoryId: string,
  record: { id: string; created_at: string },
) {
  return {
    id: record.id,
    node_id:
      'RepositoryPublication:' +
      encodeURIComponent(repositoryId) +
      ':' +
      encodeURIComponent(record.id),
    created_at: record.created_at,
    updated_at: record.created_at,
  }
}
