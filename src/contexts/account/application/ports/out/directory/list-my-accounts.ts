import type { AccountDirectoryEntry } from '../../../../contracts/index.ts'

export type AccountDirectory = (subject: string) => Promise<AccountDirectoryEntry[]>
