export type Binding = { id: string; generation: string }
type CurrentSlug = { name: string; version: number }
type SlugReceipt = CurrentSlug & {
  target: { kind: 'Repository' | 'Team' | 'Enterprise'; id: string }
  expectedVersion: number
}
export interface SlugStore {
  binding: (key: string) => Promise<Binding | null>
  current: (key: string) => Promise<CurrentSlug | undefined>
  receipt: (subject: string, requestId: string) => Promise<SlugReceipt | undefined>
  reserve: (key: string, value: Binding) => void
  update: (key: string, value: CurrentSlug) => void
  record: (subject: string, requestId: string, value: SlugReceipt) => void
}
