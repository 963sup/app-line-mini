import { parseSlug, repositoryPathName } from '../../../core/resource/resource-location.core.ts'
import { parseResourceNumber } from './repository-item-location.vo.ts'

/** Include pre-unification pulls without rewriting any published number. */
export function nextWorkNumber(last: unknown, pulls: ReadonlyArray<number>) {
  if (typeof last !== 'number' || !Number.isSafeInteger(last) || last < 0) return
  let maximum = last
  for (const number of pulls) {
    if (!Number.isSafeInteger(number) || number < 1) return
    maximum = Math.max(maximum, number)
  }
  if (maximum < Number.MAX_SAFE_INTEGER) return maximum + 1
}

export function parseWorkReference(value: string) {
  const match = /^(?:([^/#]+)\/([^/#]+))?#([1-9][0-9]*)$/.exec(value)
  if (!match) return
  const number = parseResourceNumber(match[3])
  if (!number) return
  if (!match[1]) return { number }
  const owner = parseSlug(match[1]),
    repo = repositoryPathName(match[2])
  if (owner && owner.length <= 39 && !owner.includes('_') && repo) return { owner, repo, number }
}
