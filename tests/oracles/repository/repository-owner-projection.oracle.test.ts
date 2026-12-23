/*
# 儲存庫擁有者公開關係

## Purpose

讓組織及個人所擁有的儲存庫共享公開帳號關係。

```ts
repositoryOwner(request, ownerId, login) // → complete seven account-relationship URLs for the public login
organizationRepositoryIdentity(request, ownerId, login, { id: 'repo', name: 'work' }) // → same account relationship URLs
```

## Scope

已核准公開的擁有者識別與 REST 儲存庫回應。

## Laws

### REPO-OWNER-PROJECTION-01

相同公開名稱的個人與組織必須具有完整且一致的七種帳號關係 URL。
組織保留其身分類型、穩定識別及組織管理入口。

### ORG-MEMBERSHIP-01

Membership resources preserve scoped addresses, public identities, role vocabularies and refusal details.

### REPO-PROJECTION-01

Directory summaries withhold history and viewer identity. Details require complete, valid history and distinguish publication from creation.

## Authority

[GitHub REST repositories](https://docs.github.com/en/rest/repos/repos)
與本地公開使用者和組織摘要契約。

## Invariants

公開名稱決定關係地址，穩定識別及帳號種類仍由來源帳號決定。

## State Transitions

名稱更改後使用新公開名稱，穩定識別保持不變。

## Edge Cases

不同主機、名稱大小寫與帳號種類。

## Counterexamples

組織儲存庫的建立及列表回應缺少七個帳號關係。

## Known Limitations

僅驗證已核准身分的回應投影，不驗證各關係端點是否存在或具有存取權。

## Unresolved Design Decisions

無。
*/
import * as projection from '../../../src/contexts/collaboration/contracts/repository-projection.schema.ts'
import * as membership from '../../../src/contexts/governance/contracts/organization-membership-rest.schema.ts'
import * as v from 'valibot'
import { isDeepStrictEqual } from 'node:util'
import { differs, oracleProperty, pass } from '@tanstack/oracles'

const id = 'REPO-OWNER-PROJECTION-01'
const organizationId = 'organization:00000000-0000-4000-8000-000000000001'
const histories = ['https://example.org', 'https://platform.example.net:8443'].flatMap((origin) =>
  ['acme', 'New-Name', 'Other123'].flatMap((login) =>
    ['User', 'Organization'].map((kind) => ({ origin, login, kind })),
  ),
)
const keys = [
  'followers_url',
  'following_url',
  'gists_url',
  'starred_url',
  'subscriptions_url',
  'organizations_url',
  'received_events_url',
] as const
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'A published account login supplies all seven account relationships for repositories of either owner kind, retaining its identity and organization entry point.',
    authority:
      'Pinned GitHub REST simple-user and organization-simple schemas; repository addressing.',
    limits:
      'Authorized owner facts supplied to the projection; no relationship operation is implied.',
  },
  owns: [
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositoryOwner',
    'src/contexts/governance/domain/organization-username-address.vo.ts#accountProfilePaths',
    'src/contexts/governance/contracts/organization-membership-rest.schema.ts#accountProfileIdentity',
    'src/contexts/governance/contracts/organization-membership-rest.schema.ts#organizationOwnerIdentity',
  ],
  histories,
  label: (h) => JSON.stringify(h),
  model: ({ origin, login, kind }) => {
    const account = origin + '/api/users/' + login
    const root = kind === 'Organization' ? origin + '/api/orgs/' + login : account
    return {
      login,
      type: kind,
      id: kind === 'Organization' ? organizationId : 'user-id',
      node_id: kind + ':' + (kind === 'Organization' ? organizationId : 'user-id'),
      avatar_url: origin + '/account-avatar.svg',
      events_url: root + (kind === 'Organization' ? '/events' : '/events{/privacy}'),
      ...(kind === 'Organization' && {
        hooks_url: root + '/hooks',
        issues_url: root + '/issues',
        members_url: root + '/members{/member}',
        public_members_url: root + '/public_members{/member}',
        description: null,
      }),
      url: root,
      repos_url: root + '/repos',
      html_url: origin + '/' + login,
      followers_url: account + '/followers',
      following_url: account + '/following{/other_user}',
      gists_url: account + '/gists{/gist_id}',
      starred_url: account + '/starred{/owner}{/repo}',
      subscriptions_url: account + '/subscriptions',
      organizations_url: account + '/orgs',
      received_events_url: account + '/received_events',
      gravatar_id: null,
      site_admin: false,
      missingRejected: keys.map(() => true),
      nestedMatches: true,
    }
  },
  driver({ origin, login, kind }, observe) {
    try {
      const {
        organizationRepositoryFields,
        organizationRepositoryIdentity,
        repositoryIdentityFields,
        repositoryOwner,
      } = { ...projection, ...projection.repositorySchemas() }
      const request = new Request(origin + '/api/repos/query')
      const ownerId = kind === 'Organization' ? organizationId : 'user-id'
      const owner = repositoryOwner(request, ownerId, login)
      const schema =
        kind === 'Organization'
          ? organizationRepositoryFields.owner
          : repositoryIdentityFields.owner
      const projected = v.parse(schema, owner)
      const nestedMatches =
        kind !== 'Organization' ||
        isDeepStrictEqual(
          v.parse(
            organizationRepositoryFields.owner,
            organizationRepositoryIdentity(request, ownerId, login, { id: 'repo', name: 'work' })
              .owner,
          ),
          projected,
        )
      observe('owner', {
        ...projected,
        nestedMatches,
        missingRejected: keys.map(
          (key) => !v.safeParse(schema, { ...owner, [key]: undefined }).success,
        ),
      })
    } catch {
      // An authorized, addressable account must produce an owner rather than fail projection.
      observe('owner', { projectionFailed: true })
    }
  },
  check: (_, trace, expected) =>
    differs('owner', id, trace, [{ checkpoint: 'owner', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accepts missing organization relationship',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'owner', value: { followers_url: undefined } }],
    },
  ],
})

function roundTrip(schema: v.GenericSchema, value: unknown) {
  const result = v.safeParse(schema, value)
  return result.success && JSON.stringify(sorted(result.output)) === JSON.stringify(sorted(value))
}
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => [k, sorted(x)]),
    )
  return value
}

oracleProperty<number, unknown>({
  id: 'ORG-MEMBERSHIP-01',
  law: {
    statement:
      'Membership resources preserve scoped addresses, public identities, role vocabularies and refusal details.',
    authority: 'organization-membership-rest.schema public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/governance/contracts/organization-membership-rest.schema.ts#membershipSchemas',
    'src/contexts/governance/contracts/organization-membership-rest.schema.ts#publicUserIdentity',
    'src/contexts/governance/contracts/organization-membership-rest.schema.ts#organizationIdentity',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [...Array(13).fill(true), false, false, false, false, false, false, false],
  driver(_history, observe) {
    try {
      const api = { ...membership, ...membership.membershipSchemas() }

      const req = new Request('https://example.org')
      const user = api.publicUserIdentity(req, 'alice', 'u')
      const org = api.organizationIdentity(req, 'abc', organizationId)
      const owner = api.organizationOwnerIdentity(req, organizationId, 'abc')
      const path = { org: 'abc', username: 'alice' }
      const team = { ...path, team_slug: 'staff' }
      const active = { status: 'ok', state: 'active', url: 'link', version: 2 }
      const memberRow = {
        ...active,
        role: 'admin',
        organization_url: org.url,
        user,
        organization: org,
      }
      const failure = { status: 'forbidden', message: 'denied' }
      observe('matrix', [
        roundTrip(v.object(api.membershipPath), path),
        roundTrip(v.object(api.teamMembershipPath), team),
        roundTrip(v.object(api.membershipAddress), { ...path, expectedVersion: 1 }),
        roundTrip(v.object(api.teamAddress), { ...team, expectedVersion: 2 }),
        roundTrip(api.membershipRemoved, { status: 'ok' }),
        roundTrip(api.membershipRemoved, failure),
        roundTrip(api.activeTeamMembership, { ...active, role: 'maintainer' }),
        roundTrip(api.activeTeamMembership, failure),
        roundTrip(api.activeOrganizationMembership, memberRow),
        roundTrip(api.activeOrganizationMembership, failure),
        roundTrip(api.organizationSummary, org),
        roundTrip(api.organizationOwner, owner),
        roundTrip(api.publicUser, user),
        ...['', 'a/b', 'x'.repeat(101)].map((invalidOrg) =>
          v.is(v.object(api.membershipPath), { ...path, org: invalidOrg }),
        ),
        ...[' ', '', 'x'.repeat(129)].map((invalidId) =>
          v.is(api.publicUser, { ...user, id: invalidId }),
        ),
        v.is(api.activeTeamMembership, { ...active, role: 'admin' }),
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'ORG-MEMBERSHIP-01', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'ORG-MEMBERSHIP-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})

const basicProjection = {
  merge_commit_title: 'PR_TITLE',
  merge_commit_message: 'BLANK',
  pull_request_creation_policy: 'all',
  has_downloads: true,
  has_issues: true,
  has_wiki: true,
  has_projects: true,
  has_discussions: true,
  allow_forking: true,
  allow_update_branch: true,
  allow_merge_commit: true,
  has_pull_requests: true,
  has_pages: false,
  is_template: false,
  mirror_url: null,
  license: null,
  disabled: false,
  description: null,
  homepage: null,
  private: true,
  visibility: 'private',
  archived: false,
}
const fullProjection = {
  ...basicProjection,
  is_template: true,
  archived: true,
  visibility: 'internal',
  description: 'd',
  homepage: 'h',
  size: 2,
  language: 'Text',
  fork: true,
  forks: 4,
  forks_count: 4,
  network_count: 5,
  watchers: 2,
  watchers_count: 2,
  stargazers_count: 2,
  subscribers_count: 3,
  open_issues: 6,
  open_issues_count: 6,
  governanceVersion: 7,
  visibilityVersion: 8,
  default_branch: 'main',
  created_at: '1970-01-01T00:00:00.000Z',
  updated_at: '1970-01-01T00:00:00.001Z',
  pushed_at: '1970-01-01T00:00:00.003Z',
  last_snapshot_at: '1970-01-01T00:00:00.003Z',
}
function expectedIdentity(owner: unknown) {
  const url = '/api/repos/abc/docs'
  const links: Record<string, string> = Object.fromEntries(
    'forks tags contributors stargazers subscribers deployments events hooks languages merges subscription teams labels milestones'
      .split(' ')
      .map((key) => [key, key]),
  )
  Object.assign(links, {
    collaborators: 'collaborators{/collaborator}',
    issues: 'issues{/number}',
    issue_comment: 'issues/{issue_number}/comments',
    pulls: 'pulls{/number}',
    branches: 'branches{/branch}',
    commits: 'commits{/sha}',
    contents: 'contents/{+path}',
    compare: 'compare/{base}...{head}',
    archive: 'zipball/{ref}',
    assignees: 'assignees{/user}',
    comments: 'comments{/number}',
    downloads: 'releases',
    issue_events: 'issues/events{/number}',
    notifications: 'notifications{?since,all,participating}',
    releases: 'releases{/id}',
    statuses: 'statuses/{sha}',
  })
  return {
    id: 'r',
    node_id: 'Repository:r',
    name: 'docs',
    owner,
    full_name: 'abc/docs',
    html_url: '/abc/docs',
    url,
    ...Object.fromEntries(
      Object.entries(links).map(([k, suffix]) => [k + '_url', url + '/' + suffix]),
    ),
  }
}

oracleProperty<number, unknown>({
  id: 'REPO-PROJECTION-01',
  law: {
    statement:
      'Directory summaries withhold history and viewer identity. Details require complete, valid history and distinguish publication from creation.',
    authority: 'repository-projection.schema public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositorySchemas',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#organizationRepositoryIdentity',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositoryIdentity',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#directoryIdentity',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositorySchemas',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositorySocialCounts',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositorySchemas',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositoryState',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositorySchemas',
    'src/contexts/collaboration/contracts/repository-projection.schema.ts#repositoryDetail',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    ...Array(12).fill(true),
    ...Array(8).fill(false),
    basicProjection,
    { ...basicProjection, visibilityVersion: 0 },
    fullProjection,
    fullProjection,
    undefined,
    undefined,
    undefined,
    undefined,
    'public',
    '1970-01-01T00:00:00.002Z',
    null,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ],
  driver(_history, observe) {
    try {
      const api = { ...projection, ...projection.repositorySchemas() }

      const request = new Request('https://example.org')
      const identity = api.organizationRepositoryIdentity(request, organizationId, 'abc', {
        id: 'r',
        name: 'docs',
      })
      const row = { id: 'r', name: 'docs', summaryOnly: true, stars: 2, governanceVersion: 2 }
      const owner = api.repositoryOwner(request, organizationId, 'abc')
      const full = {
        historyLoaded: true,
        createdAt: 0,
        modifiedAt: 1,
        versionStartedAt: 2,
        pushedAt: 3,
        retainedBytes: 1025,
        language: 'Text',
        fork: true,
        stars: 2,
        subscribers: 3,
        forkCount: 4,
        networkCount: 5,
        openWork: 6,
        defaultBranch: 'main',
        governanceVersion: 7,
        visibility: { visible: true, kind: 'internal', version: 8 },
        description: 'd',
        homepage: 'h',
        archived: true,
        isTemplate: true,
      }
      const site = { address: 'a', addressCenter: 'b', addressRadiusMeters: 2 }
      const projectionRow = {
        ...row,
        ...site,
        capabilities: {
          ownerSettings: true,
          canWrite: true,
          canManageAccess: false,
          canMaintainSettings: false,
        },
        collaborationRole: 'write',
        additionalSites: [site],
        description: 'd',
        homepage: 'h',
        modifiedAt: 4,
        viewGeneration: 'g',
        isTemplate: true,
        features: {
          mergeTitle: 'PR_TITLE',
          mergeMessage: 'BLANK',
          externalProposals: true,
          downloads: true,
          issues: true,
          projects: true,
          wiki: true,
          discussions: true,
          forking: true,
          updateBranch: true,
          mergeCommit: true,
          pullRequests: true,
        },
        visibility: full.visibility,
        archived: true,
      }
      const { stars: _stars, ...projected } = projectionRow
      const policy = {
        allow_squash_merge: false,
        allow_rebase_merge: false,
        allow_auto_merge: false,
        delete_branch_on_merge: false,
        use_squash_pr_title_as_default: false,
      }
      const state = (patch: Partial<typeof full>) =>
        api.repositoryState({ ...full, ...patch }) as Record<string, unknown>
      observe('matrix', [
        roundTrip(api.publicUser, api.repositoryOwner(request, 'u', 'abc')),
        roundTrip(v.object(api.repositorySocialFields), {
          forks: 4,
          forks_count: 4,
          network_count: 5,
          watchers: 2,
          watchers_count: 2,
          stargazers_count: 2,
          subscribers_count: 3,
        }),
        roundTrip(v.object(api.repositoryProjectionFields), projected),
        roundTrip(v.object(api.repositoryIdentityFields), expectedIdentity(owner)),
        roundTrip(v.object(api.organizationRepositoryFields), expectedIdentity(owner)),
        roundTrip(api.minimalRepository, {
          ...expectedIdentity(owner),
          private: true,
          description: null,
          fork: false,
        }),
        roundTrip(v.object(api.publicationPolicy), policy),
        roundTrip(v.object(api.repositoryStateFields), basicProjection),
        roundTrip(v.object(api.repositoryDetailFields), fullProjection),
        JSON.stringify(sorted(identity)) === JSON.stringify(sorted(expectedIdentity(owner))),
        JSON.stringify(sorted(api.directoryIdentity(row, owner))) ===
          JSON.stringify(sorted({ ...expectedIdentity(owner), ...basicProjection })),
        JSON.stringify(sorted(api.directoryIdentity(row, undefined))) ===
          JSON.stringify(sorted(basicProjection)),
        v.is(
          v.object(api.organizationRepositoryFields),
          expectedIdentity(api.repositoryOwner(request, 'u', 'abc')),
        ),
        ...['squash_merge_commit_title', 'squash_merge_commit_message', 'allow_auto_merge'].map(
          (key) => v.is(v.object(api.publicationPolicy), { [key]: true }),
        ),
        ...[-1, 0.1].map((size) =>
          v.is(v.object(api.repositoryDetailFields), { ...fullProjection, size }),
        ),
        v.is(v.object(api.repositoryDetailFields), { ...fullProjection, visibilityVersion: -1 }),
        v.is(v.object(api.repositoryDetailFields), { ...fullProjection, visibilityVersion: 0.1 }),
        api.directoryIdentity(row, owner, 'member'),
        api.repositoryState({}),
        api.repositoryState(full),
        api.repositoryDetail(full),
        api.repositoryDetail({ ...full, summaryOnly: true }),
        api.repositoryDetail({ ...full, historyLoaded: false }),
        api.repositoryDetail({ ...full, defaultBranch: '' }),
        state({ historyLoaded: false, pushedAt: undefined }).pushed_at,
        state({ visibility: { visible: true, kind: 'public', version: 1 } }).visibility,
        state({ pushedAt: undefined }).pushed_at,
        state({ pushedAt: undefined }).last_snapshot_at,
        state({ stars: undefined }).forks,
        state({ subscribers: undefined }).forks,
        state({ forkCount: undefined }).forks,
        state({ networkCount: undefined }).forks,
        state({ openWork: undefined }).open_issues,
        state({ language: undefined }).language,
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-PROJECTION-01', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-PROJECTION-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})
