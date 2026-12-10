import type { Candidate, CandidateChange } from '../../../../domain/conversation/candidate.ts'

/** 快照內的發送者代號只用於同一範圍內關聯，不向模型傳送 LINE 帳戶識別。 */
export type CandidateProvider = (input: {
  timeZone: string
  pending: string[]
  candidates: Candidate[]
  messages: { id: string; at: number; author: string; text: string }[]
}) => Promise<CandidateChange[]>
