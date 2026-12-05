export type SearchHit =
  | { kind: 'account'; id: string; title: string }
  | { kind: 'organization'; id: string; title: string }
  | { kind: 'repository'; id: string; ownerId: string; title: string }
  | { kind: 'project'; id: string; ownerId: string; title: string; number: number }
