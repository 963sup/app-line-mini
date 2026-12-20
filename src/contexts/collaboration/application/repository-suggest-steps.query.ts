import type { VersionScope, VersionStore } from '../ports/outbound/repository-store.out-port.ts'
import { resolveBlockText } from '../domain/repository-version-control-issue-source.service.ts'
import type { BlockSource } from '../domain/repository-version-control-issue-source.service.ts'
import { reviewSteps } from '../domain/repository-version-control-work-steps.service.ts'
import type { StepPreview } from '../domain/repository-version-control-work-steps.service.ts'

/** A paid inference is never inside a retriable read. A second snapshot gates disclosure. */
export async function suggestSteps(
  subject: string,
  input: VersionScope & BlockSource,
  store: Pick<VersionStore, 'read'>,
  infer: (text: string) => Promise<StepPreview | undefined>,
) {
  const { repositoryId, ownerId } = input
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const read = () =>
    store.read(async (tx) => {
      const access = await tx.access(repositoryId, subject)
      if (!access?.canRead || !access.canWrite || access.ownerId !== ownerId || access.archived)
        return
      const state = await tx.state(repositoryId)
      const text =
        state?.repositoryId === repositoryId && resolveBlockText(state, input)?.text.trim()
      if (!text || text.length > 512) return
      return { text, generation: access.ownerGeneration }
    })
  const before = await read()
  if (!before) return { status: 'stale' } as const
  let result
  try {
    result = await infer(before.text)
  } catch {
    return { status: 'unavailable' } as const
  }
  const after = await read()
  if (!after || after.generation !== before.generation || after.text !== before.text)
    return { status: 'stale' } as const
  const preview = result && reviewSteps(before.text, result)
  if (!preview) return { status: 'invalid-output' } as const
  return { status: 'ok', ...preview } as const
}
