import type { AccountDirectoryEntry } from '../../src/contexts/governance/contracts/organization-public.api.ts'
import type {
  GovernedAccount,
  Team,
} from '../../src/contexts/governance/contracts/organization-persistence.api.ts'
import type { ProjectListEntry } from '../../src/contexts/collaboration/contracts/project-client.api.ts'
import { repositoryReference } from '../../src/contexts/collaboration/domain/repository-definition.factory.ts'

export function createBusinessWorkspaceFixture() {
  const owner = 'fixture-owner'
  const member = 'fixture-north-member'
  function account(kind: 'Enterprise' | 'Organization', name: string): AccountDirectoryEntry {
    return { kind, name, id: kind.toLowerCase() + ':' + crypto.randomUUID() }
  }
  const enterprise = account('Enterprise', '示範企業')
  const north = account('Organization', '北區組織')
  const south = account('Organization', '南區組織')
  function team(ownerAccountId: string, members: Array<string>): Team {
    return {
      visible: false,
      incarnation: crypto.randomUUID(),
      id: ownerAccountId + '/' + crypto.randomUUID(),
      ownerAccountId,
      name: '營運',
      members,
    }
  }
  const enterpriseTeam = {
    id: enterprise.id + '/' + crypto.randomUUID(),
    incarnation: crypto.randomUUID(),
    visible: true as const,
    ownerAccountId: enterprise.id,
    name: '營運',
    members: [owner],
  }
  const northTeam = team(north.id, [owner, member])
  const southTeam = team(south.id, [owner])
  const states = new Map<string, GovernedAccount>([
    [
      enterprise.id,
      {
        kind: 'Enterprise',
        id: enterprise.id,
        version: 1,
        members: [owner],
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
        members: [owner, member],
        directOwners: [owner],
        teams: [northTeam],
        enterpriseId: enterprise.id,
        linkedTeams: [enterpriseTeam.id],
        teamLinkVersions: { [enterpriseTeam.id]: 1 },
      },
    ],
    [
      south.id,
      {
        kind: 'Organization',
        id: south.id,
        version: 1,
        members: [owner],
        directOwners: [owner],
        teams: [southTeam],
        enterpriseId: enterprise.id,
      },
    ],
  ])
  const projects = new Map<string, Array<ProjectListEntry>>()
  const repositories = [north, south].map((org) => {
    projects.set(org.id, [
      { id: crypto.randomUUID(), number: 1, title: '季度計畫', items: [], repositories: [] },
    ])
    return repositoryReference(crypto.randomUUID(), 'operations', {
      kind: 'Organization',
      id: org.id,
    })
  })
  return {
    owner,
    member,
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
