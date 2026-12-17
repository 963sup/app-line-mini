export type WorkTarget = { repositoryId: string; ownerGeneration: number }
export type WorkPreference = { version: number; target: WorkTarget | null }
export type WorkPreferenceStore = {
  read: () => Promise<WorkPreference | undefined>
  save: (value: WorkPreference) => void
}
