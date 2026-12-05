export type SearchHit =
  | { kind: 'repository'; id: string; ownerId: string; title: string }
  | { kind: 'project'; id: string; ownerId: string; title: string; number: number }
