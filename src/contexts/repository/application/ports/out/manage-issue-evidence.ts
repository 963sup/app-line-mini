export type EvidenceReference = {
  issueId: string
  documentId: string
  revisionId: string
  action: 'link' | 'unlink'
}
export type WriteEvidenceReference = (reference: EvidenceReference) => Promise<boolean>
