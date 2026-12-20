import type { changeVerification } from '../../domain/organization-account-verification.entity.ts'

/** The trial has a single synthetic enterprise. Approval never grants authority. */
export type TrialCase = NonNullable<ReturnType<typeof changeVerification>>
export type TrialIntent =
  | { type: 'submit' | 'approve' | 'reject'; caseId: string }
  | { type: 'read' }
export type TrialParticipants = { owner: string; reviewer: string }
