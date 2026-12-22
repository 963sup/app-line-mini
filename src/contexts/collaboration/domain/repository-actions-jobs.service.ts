/** Only registered pure steps may execute inside a retried transaction. */
type Condition = 'success' | 'failure' | 'always'
type Step = Readonly<{ id: string; when?: Condition }>
export type Job = Step & Readonly<{ needs: ReadonlyArray<string>; steps: ReadonlyArray<Step> }>
export const jobResults = ['success', 'failure', 'skipped'] as const
type Result = (typeof jobResults)[number]
type StepResult = Readonly<{ id: string; number: number; conclusion: Result; output?: number }>
export type JobResult = Readonly<{
  id: string
  needs: ReadonlyArray<string>
  number: number
  conclusion: Result
  steps: ReadonlyArray<StepResult>
  reusedFrom?: number
}>
function unique(ids: ReadonlyArray<string>) {
  return (
    ids.length > 0 && ids.every((id) => id.trim().length > 0) && new Set(ids).size === ids.length
  )
}
/** Validate the entire graph before the first callback. Declaration order breaks ties. */
function order(graph: ReadonlyArray<Job>) {
  if (!unique(graph.map((job) => job.id))) return
  const pending = new Map(graph.map((job) => [job.id, job]))
  for (const job of graph) {
    if (
      !unique(job.steps.map((step) => step.id)) ||
      job.needs.some((id) => !pending.has(id)) ||
      new Set(job.needs).size !== job.needs.length
    )
      return
  }
  const sorted: Array<Job> = []
  while (pending.size) {
    const ready = [...pending.values()].find((job) => job.needs.every((id) => !pending.has(id)))
    if (!ready) return
    pending.delete(ready.id)
    sorted.push(ready)
  }
  return sorted
}
function eligible(when: Condition = 'success', failed: boolean, blocked: boolean) {
  return when === 'always' || (when === 'failure' ? failed : !failed && !blocked)
}
type Execute = (
  job: string,
  step: string,
  completed: ReadonlyMap<string, JobResult>,
) => number | undefined
function evaluate(
  sorted: ReadonlyArray<Job>,
  execute: Execute,
  prior?: ReadonlyArray<JobResult>,
  attempt = 1,
) {
  const done = new Map<string, JobResult>()
  const affected = new Set<string>()
  const failures = new Set<string>()
  for (const [index, job] of sorted.entries()) {
    const previous = prior?.[index]
    if (previous) {
      if (previous.conclusion === 'failure' || job.needs.some((id) => affected.has(id)))
        affected.add(job.id)
      else {
        done.set(
          job.id,
          previous.conclusion === 'success'
            ? { ...previous, reusedFrom: previous.reusedFrom ?? attempt - 1 }
            : previous,
        )
        continue
      }
    }
    const failedParent = job.needs.some((id) => failures.has(id))
    const blocked = job.needs.some((id) => done.get(id)?.conclusion !== 'success')
    const enabled = eligible(job.when, failedParent, blocked)
    let failed = false
    const steps: Array<StepResult> = []
    for (const [i, step] of job.steps.entries()) {
      const base = { id: step.id, number: i + 1 }
      if (!enabled || !eligible(step.when, failed, false)) {
        steps.push({ ...base, conclusion: 'skipped' })
        continue
      }
      const output = execute(job.id, step.id, done)
      if (output === undefined || !Number.isSafeInteger(output) || output < 0) {
        failed = true
        steps.push({ ...base, conclusion: 'failure' })
      } else steps.push({ ...base, conclusion: 'success', output })
    }
    if (failed || failedParent) failures.add(job.id)
    const conclusion = failed
      ? 'failure'
      : steps.some((step) => step.conclusion === 'success')
        ? 'success'
        : 'skipped'
    done.set(job.id, { id: job.id, needs: job.needs, number: index + 1, conclusion, steps })
  }
  return [...done.values()]
}
function structured(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every(
      (job: JobResult | null | undefined) =>
        job !== undefined &&
        job !== null &&
        Array.isArray(job.needs) &&
        Array.isArray(job.steps) &&
        job.steps.every((step: unknown) => Boolean(step)),
    )
  )
}
/** Reconstruct the expected control flow from recorded step outcomes before reusing a result. */
function consistent(
  sorted: ReadonlyArray<Job>,
  prior: ReadonlyArray<JobResult>,
  attempt: number,
  retained?: ReadonlyArray<JobResult>,
) {
  if (!structured(prior) || prior.length !== sorted.length) return false
  const byId = new Map(prior.map((job) => [job.id, job]))
  const replay = evaluate(
    sorted,
    (job, step) => byId.get(job)?.steps.find((s) => s.id === step)?.output,
    retained,
    attempt,
  )
  return replay.every((job, i) => {
    const old = prior[i]
    return (
      (!retained || old.reusedFrom === job.reusedFrom) &&
      old.id === job.id &&
      old.number === job.number &&
      old.conclusion === job.conclusion &&
      (old.reusedFrom === undefined ||
        (old.conclusion === 'success' &&
          Number.isSafeInteger(old.reusedFrom) &&
          old.reusedFrom >= 1 &&
          old.reusedFrom < attempt)) &&
      old.needs.length === job.needs.length &&
      old.needs.every((id, n) => id === job.needs[n]) &&
      old.steps.length === job.steps.length &&
      old.steps.every(
        (s, n) =>
          s.id === job.steps[n].id &&
          s.number === n + 1 &&
          s.output === job.steps[n].output &&
          s.conclusion === job.steps[n].conclusion,
      )
    )
  })
}
/** Rerun every failed job and its transitive dependants, including previously successful cleanup. */
export function executeJobs(
  graph: ReadonlyArray<Job>,
  attempt: number,
  execute: Execute,
  prior?: ReadonlyArray<JobResult>,
) {
  const sorted = order(graph)
  if (
    !sorted ||
    !Number.isSafeInteger(attempt) ||
    attempt < 1 ||
    (prior &&
      (attempt < 2 ||
        !consistent(sorted, prior, attempt - 1) ||
        !prior.some((job) => job.conclusion === 'failure')))
  )
    return
  return evaluate(sorted, execute, prior, attempt)
}

/** Verify both the branch decisions and the exact origin of results carried across attempts. */
export function validJobHistory(
  graph: ReadonlyArray<Job>,
  attempts: ReadonlyArray<{
    jobs?: ReadonlyArray<JobResult>
    failedOnly?: boolean
    conclusion?: string
  }>,
) {
  const sorted = order(graph)
  if (!sorted) return false
  return attempts.every(({ jobs, failedOnly, conclusion }, i) => {
    const prior = failedOnly ? attempts[i - 1]?.jobs : undefined
    if (failedOnly && (!prior || attempts[i - 1].conclusion !== 'failure')) return false
    if (jobs === undefined)
      return !failedOnly || conclusion === undefined || conclusion === 'cancelled'
    return (
      (conclusion === 'success' || conclusion === 'failure') &&
      consistent(sorted, jobs, i + 1, prior) &&
      jobs.some((job) => job.conclusion === 'failure') === (conclusion === 'failure') &&
      (failedOnly || jobs.every((job) => job.reusedFrom === undefined))
    )
  })
}
