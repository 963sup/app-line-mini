export type EvidenceReference = {
  issueId: string
  fileId: string
  revisionId: string
  action: 'link' | 'unlink'
}
export type WriteEvidenceReference = (reference: EvidenceReference) => Promise<boolean>
