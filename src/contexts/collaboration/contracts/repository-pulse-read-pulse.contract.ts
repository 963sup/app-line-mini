import { issueCloseReasons } from '../domain/repository-issue.aggregate.ts'
import * as v from 'valibot'

const repositoryId = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.check((value) => !value.includes('/')),
)

export const readPulseContract = {
  operationId: 'repository.pulse.read',
  authentication: 'required',
  input: v.object({ repositoryId, days: v.picklist([7, 30]), subject: v.string() }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      pulse: v.object({
        from: v.number(),
        until: v.number(),
        daily: v.array(v.object({ date: v.string(), count: v.number() })),
        reasons: v.object({
          completed: v.number(),
          not_planned: v.number(),
          duplicate: v.number(),
        }),
        issues: v.number(),
        activeIssues: v.number(),
        opened: v.array(v.object({ number: v.number(), at: v.number() })),
        closures: v.number(),
        recent: v.array(
          v.object({
            id: v.string(),
            number: v.number(),
            reason: v.picklist(issueCloseReasons),
            at: v.number(),
          }),
        ),
        participants: v.array(v.string()),
      }),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
