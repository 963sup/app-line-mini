export type StoredFile = { path: string; name: string; size: number; sha256: string }
export const maxFileBytes = 4 * 1024 * 1024

export type FileRevision = {
  id: string
  fileId: string
  version: number
  title: string
  file?: StoredFile
  content?: string
}

export type FileSummary = Omit<FileRevision, 'content' | 'file'>

export type FileWrite = { requestId: string; file: StoredFile } & (
  | { action: 'create'; title: string }
  | { action: 'revise'; fileId: string; expectedVersion: number }
)
