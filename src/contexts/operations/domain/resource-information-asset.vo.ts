export type FixedFileReference = Readonly<{ fileId: string; revisionId: string }>

/** Encode the two independent components without delimiter ambiguity. */
export function fixedFileReferenceKey(ref: FixedFileReference) {
  return JSON.stringify([ref.fileId, ref.revisionId])
}
