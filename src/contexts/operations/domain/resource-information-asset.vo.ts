export type FixedFileReference = Readonly<{ fileId: string; revisionId: string }>

/** Encode the two independent components without delimiter ambiguity. */
export function fixedFileReferenceKey(ref: FixedFileReference) {
  return JSON.stringify([ref.fileId, ref.revisionId])
}

/** A receipt key is repository-wide; an evidence pin additionally names its exact file. */
export function matchesFileRevision(
  repositoryId: string,
  revisionId: string,
  revision: { repositoryId: string; fileId: string } | undefined,
  pin?: Pick<FixedFileReference, 'fileId'>,
): boolean {
  return (
    revision !== undefined &&
    revision.repositoryId === repositoryId &&
    (pin === undefined ||
      ([repositoryId, revisionId, pin.fileId].every(
        (id) => typeof id === 'string' && id.trim().length > 0,
      ) &&
        revision.fileId === pin.fileId))
  )
}
