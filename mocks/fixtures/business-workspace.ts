import type { AccountDirectoryEntry } from '../../src/contexts/iam/contracts/index.ts'
import type { GovernedAccount, Team } from '../../src/contexts/iam/contracts/persistence.ts'
import type { ProjectListEntry } from '../../src/contexts/project/contracts/client.ts'
import { repositoryReference } from '../../src/contexts/repository/domain/repository/repository.ts'

export function createBusinessWorkspaceFixture(
  actors = {
    owner: 'fixture-owner',
    member: 'fixture-north-member',
    linked: 'fixture-linked',
    mixed: 'fixture-mixed',
    multi: 'fixture-multi',
  },
  uuid: () => string = () => crypto.randomUUID(),
) {
  const { owner, member, linked, mixed, multi } = actors
  function account(kind: 'Enterprise' | 'Organization', name: string): AccountDirectoryEntry {
    return { kind, name, id: kind.toLowerCase() + ':' + uuid() }
  }
  const enterprise = account('Enterprise', '示範企業')
  const north = account('Organization', '北區組織')
  const south = account('Organization', '南區組織')
  function team(ownerAccountId: string, members: Array<string>): Team {
    return { id: ownerAccountId + '/' + uuid(), ownerAccountId, name: '營運', members }
  }
  const enterpriseTeam = team(enterprise.id, [owner, linked])
  const northTeam = team(north.id, [owner, member, mixed, multi])
  const southTeam = team(south.id, [owner])
  const states = new Map<string, GovernedAccount>([
    [
      enterprise.id,
      {
        kind: 'Enterprise',
        id: enterprise.id,
        version: 1,
        members: [owner, linked],
        directOwners: [owner],
        teams: [enterpriseTeam],
      },
    ],
    [
      north.id,
      {
        kind: 'Organization',
        id: north.id,
        version: 1,
        members: [owner, member, mixed, multi],
        directOwners: [owner],
        teams: [northTeam],
        enterpriseId: enterprise.id,
        linkedTeams: [enterpriseTeam.id],
      },
    ],
    [
      south.id,
      {
        kind: 'Organization',
        id: south.id,
        version: 1,
        members: [owner, multi],
        directOwners: [owner],
        teams: [southTeam],
        enterpriseId: enterprise.id,
      },
    ],
  ])
  const projects = new Map<string, Array<ProjectListEntry>>()
  const repositories = [north, south].map((org) => {
    projects.set(org.id, [
      { id: uuid(), number: 1, title: '季度計畫', items: [], repositories: [] },
    ])
    return repositoryReference(uuid(), 'operations', {
      kind: 'Organization',
      id: org.id,
    })
  })
  return {
    owner,
    member,
    linked,
    mixed,
    multi,
    enterprise,
    north,
    south,
    enterpriseTeam,
    northTeam,
    southTeam,
    read: (id: string) => Promise.try(() => structuredClone(states.get(id))),
    listOwnedProjects: (id: string) => Promise.try(() => structuredClone(projects.get(id) ?? [])),
    listOwnedRepositories: (id: string) =>
      Promise.try(() => structuredClone(repositories.filter((repo) => repo.owner.id === id))),
  }
}
