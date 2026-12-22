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

## Authority

[GitHub REST repositories](https://docs.github.com/en/rest/repos/repos)
與固定 OpenAPI simple-user、organization-simple。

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
import { isDeepStrictEqual } from 'node:util'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as v from 'valibot'
import {
  organizationRepositoryFields,
  organizationRepositoryIdentity,
  repositoryIdentityFields,
  repositoryOwner,
} from '../../../src/contexts/collaboration/contracts/repository-projection.schema.ts'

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
