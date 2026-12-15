import { normalizeLabel } from '../../domain/label/label.ts'
import type { LabelDetails } from '../../domain/label/label.ts'
import { milestoneTitleAndDate } from '../../domain/milestone/milestone.ts'
import type { MilestoneDetails } from '../../domain/milestone/milestone.ts'
import type { Repository } from '../../domain/repository/repository.ts'

/** Fixed repository views have their own namespace, independent of user-created resource IDs. */
function repositoryViews(repository: Repository) {
  return [
    { repositoryId: repository.id, slug: 'pulse', displayName: 'Insights' },
    { repositoryId: repository.id, slug: 'settings', displayName: 'Settings' },
  ] as const
}

type NumberedKind = 'Issue' | 'Discussion'
type UnnumberedKind = 'Wiki' | 'Label' | 'Milestone'
type ResourceKind = NumberedKind | UnnumberedKind

export type ResourceReference = Readonly<{ repositoryId: string; resourceId: string }>

export type RepositoryResource = ResourceReference &
  (
    | Readonly<{
        kind: NumberedKind
        number: number
        labelIds?: ReadonlyArray<string>
        milestoneId?: string
      }>
    | Readonly<{ kind: 'Wiki' }>
    | Readonly<{ kind: 'Label'; details?: LabelDetails }>
    | Readonly<{ kind: 'Milestone'; details?: MilestoneDetails; milestoneNumber?: number }>
  )

export class RepositoryResources {
  private readonly repositories = new Map<
    string,
    {
      resources: Map<string, RepositoryResource>
      openings: Array<{ kind: NumberedKind; at: number }>
      lastNumber: Record<NumberedKind, number>
      lastMilestoneNumber: number
    }
  >()

  register(repository: Repository, kind: ResourceKind, resourceId: string): RepositoryResource {
    if (!resourceId.trim()) throw new Error('Resource ID is required')

    let scope = this.repositories.get(repository.id)
    if (!scope) {
      scope = {
        resources: new Map(),
        openings: [],
        lastNumber: { Issue: 0, Discussion: 0 },
        lastMilestoneNumber: 0,
      }
      this.repositories.set(repository.id, scope)
    }

    const existing = scope.resources.get(resourceId)
    if (existing) {
      if (existing.kind !== kind) throw new Error('Resource ID already belongs to another kind')
      return existing
    }

    const reference = { repositoryId: repository.id, resourceId }
    const resource =
      kind === 'Issue' || kind === 'Discussion'
        ? Object.freeze({ ...reference, kind, number: ++scope.lastNumber[kind] })
        : Object.freeze({ ...reference, kind })
    if (kind === 'Issue' || kind === 'Discussion') scope.openings.push({ kind, at: Date.now() })
    scope.resources.set(resourceId, resource)
    return resource
  }

  saveLabel(repository: Repository, id: string, input: LabelDetails) {
    const { name, color } = normalizeLabel(input)
    const scope = this.repositories.get(repository.id)
    for (const resource of scope?.resources.values() ?? []) {
      if (
        resource.kind === 'Label' &&
        resource.resourceId !== id &&
        resource.details?.name.toLowerCase() === name.toLowerCase()
      ) {
        throw new Error('Label name already exists in this repository')
      }
    }
    const reference = this.register(repository, 'Label', id)
    const label = Object.freeze({
      ...reference,
      kind: 'Label' as const,
      details: Object.freeze({ ...input, name, color }),
    })
    this.repositories.get(repository.id)!.resources.set(id, label)
    return label
  }

  saveMilestone(
    repository: Repository,
    id: string,
    input: Omit<MilestoneDetails, 'state'> & { state?: MilestoneDetails['state'] },
  ) {
    const { title } = milestoneTitleAndDate(input.title, input.dueOn)
    const existing = this.register(repository, 'Milestone', id)
    if (existing.kind !== 'Milestone') throw new Error('Expected a milestone')
    const scope = this.repositories.get(repository.id)!
    const milestone = Object.freeze({
      ...existing,
      milestoneNumber: existing.milestoneNumber ?? ++scope.lastMilestoneNumber,
      details: Object.freeze({
        ...input,
        title,
        state: input.state ?? existing.details?.state ?? 'open',
      }),
    })
    scope.resources.set(id, milestone)
    return milestone
  }

  setLabels(target: ResourceReference, labels: ReadonlyArray<ResourceReference>) {
    const resource = this.resolve(target)
    if (resource?.kind !== 'Issue' && resource?.kind !== 'Discussion') {
      throw new Error('Labels require an issue or discussion')
    }
    const ids = new Set<string>()
    for (const label of labels) {
      const entry = this.resolve(label)
      if (label.repositoryId !== target.repositoryId || entry?.kind !== 'Label' || !entry.details) {
        throw new Error('Expected a configured label in the same repository')
      }
      ids.add(label.resourceId)
    }
    this.repositories
      .get(target.repositoryId)!
      .resources.set(
        target.resourceId,
        Object.freeze({ ...resource, labelIds: Object.freeze([...ids]) }),
      )
  }

  setMilestone(target: ResourceReference, milestone: ResourceReference | null) {
    const issue = this.resolve(target)
    if (issue?.kind !== 'Issue') throw new Error('Milestones require an issue')
    if (milestone) {
      const entry = this.resolve(milestone)
      if (
        milestone.repositoryId !== target.repositoryId ||
        entry?.kind !== 'Milestone' ||
        !entry.details
      ) {
        throw new Error('Expected a configured milestone in the same repository')
      }
    }
    this.repositories
      .get(target.repositoryId)!
      .resources.set(
        target.resourceId,
        Object.freeze({ ...issue, milestoneId: milestone?.resourceId }),
      )
  }

  insights(repository: Repository, from: Date, until: Date) {
    const start = from.getTime()
    const end = until.getTime()
    if (!(start < end)) throw new Error('Pulse requires a valid time range')
    let issuesOpened = 0
    let discussionsOpened = 0
    for (const event of this.repositories.get(repository.id)?.openings ?? []) {
      if (event.at < start || event.at >= end) continue
      if (event.kind === 'Issue') issuesOpened++
      else discussionsOpened++
    }
    const [view] = repositoryViews(repository)
    return { ...view, issuesOpened, discussionsOpened }
  }

  settings(repository: Repository) {
    const [, view] = repositoryViews(repository)
    return { ...view, name: repository.name, owner: { ...repository.owner } }
  }

  resolve(reference: ResourceReference): RepositoryResource | undefined {
    return this.repositories.get(reference.repositoryId)?.resources.get(reference.resourceId)
  }
}
