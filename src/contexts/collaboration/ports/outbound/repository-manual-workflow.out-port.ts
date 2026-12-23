import type {
  ManualRun,
  WorkflowTriggerConfiguration,
} from '../../domain/repository-actions-manual-workflow.policy.ts'
import type { VersionState } from '../../domain/repository-version-state.aggregate.ts'
import type { VersionAccess, VersionScope } from './repository-store.out-port.ts'

export type WorkflowCommand = VersionScope & { requestId: string } & (
    | { action: 'dispatch'; branch: string; expectedHeadCommitId: string }
    | { action: 'enable' | 'disable' }
    | { action: 'configureTriggers'; expectedVersion: number; daily: boolean; issueClosed: boolean }
    | { action: 'cancel'; runId: string; expectedAttempt: number }
    | {
        action: 'rerun'
        enable_debug_logging?: boolean
        failed_only?: boolean
        runId: string
        expectedAttempt: number
      }
  )
export type WorkflowResult =
  | { status: 'ok'; runId?: string }
  | { status: 'forbidden' | 'not-found' | 'conflict' | 'invalid' | 'limit' }
export type WorkflowReceipt = {
  fingerprint: string
  ownerGeneration: number
  result: Extract<WorkflowResult, { status: 'ok' }>
}
export type WorkflowTransaction = {
  lastRunNumber: (workflow: ManualRun['workflow']) => Promise<unknown>
  access: (subject: string) => Promise<(VersionAccess & { enabled: boolean }) | undefined>
  state: () => Promise<VersionState | undefined>
  timestamps: () => Promise<{ createdAt: number; updatedAt: number }>
  configuration: () => Promise<WorkflowTriggerConfiguration | undefined>
  hasRun: (id: string) => Promise<boolean>
  run: (id: string) => Promise<ManualRun | undefined>
  receipt: () => Promise<WorkflowReceipt | undefined>
  save: (plan: {
    deleteRunId?: string
    run?: ManualRun
    newRun?: boolean
    enabled?: boolean
    configuration?: WorkflowTriggerConfiguration
    receipt?: WorkflowReceipt
    queue?: 'enqueue' | 'remove'
  }) => void
}
export type WorkflowStore = {
  transact: <T>(work: (tx: WorkflowTransaction) => Promise<T>) => Promise<T>
}
