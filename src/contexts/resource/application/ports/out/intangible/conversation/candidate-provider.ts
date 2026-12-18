import type {
  Candidate,
  CandidateChange,
} from '../../../../../domain/intangible/conversation/candidate.ts'

/** 快照內的發送者代號只用於同一範圍內關聯，不向模型傳送外部平台帳戶識別。 */
export type CandidateProvider = (input: {
  timeZone: string
  pending: Array<string>
  candidates: Array<Candidate>
  messages: Array<{ id: string; at: number; authorIndex: number; text: string }>
}) => Promise<Array<CandidateChange>>
