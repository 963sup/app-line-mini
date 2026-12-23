/*
# Repository status publication projection

## Purpose

Project the recorded creator of an authorized status, without substituting the
reader, and address the immutable retained revision.

```ts
statusProjection(record, repositoryId, repositoryUrl, request, new Map()) // → creator and avatar null when no public name is available
```

## Scope

REST projection after repository authorization and public-name resolution.

## Laws

### REPO-STATUS-PROJECTION-01

A status exposes its retained revision URL and its original creator's public
identity when available; otherwise both creator and avatar are null. Replay
preserves record identity and creation time.

## Authority

[GitHub REST commit statuses](https://docs.github.com/en/rest/commits/statuses)
and the local status response contract; Repository publication facts.

## Invariants

No invented account for a withheld or unassigned public name. The retained
revision, not the requested ref, determines the URL.

## State Transitions

Name resolution changes without changing the stored creator or revision.

## Edge Cases

Unknown public name, renamed account and repository, encoded revision.
A corrupt source lacking a retained revision cannot yield a successful status.

## Counterexamples

A status produced by one user is read by another; the reader is not the creator.

## Known Limitations

Pure projection only: authorization and name lookup are separate decisions.

## Unresolved Design Decisions

None for these fields.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { statusProjection } from '../../../src/contexts/collaboration/contracts/repository-status-projection.schema.ts'

const law = 'REPO-STATUS-PROJECTION-01'
const histories = ['alice', 'renamed', undefined].flatMap((login) =>
  ['repo-a', 'repo-b'].flatMap((repository) =>
    ['revision:1', 'revision/2', null, ''].map((commit) => ({ login, repository, commit })),
  ),
)
const created = '2026-12-23T00:00:00.000Z'
oracleProperty<(typeof histories)[number], unknown>({
  id: law,
  law: {
    statement:
      'A status exposes its retained revision URL and original public creator, otherwise creator and avatar are null; record identity, status facts and creation time persist; missing revision fails closed.',
    authority: 'Pinned GitHub REST status schema and immutable Repository publication facts.',
    limits: 'Authorized status projection, not authorization or public-name discovery.',
  },
  owns: [
    'src/contexts/collaboration/contracts/repository-status-projection.schema.ts#statusProjection',
    'src/contexts/collaboration/domain/repository-publication-identity.vo.ts#publicationIdentity',
  ],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) =>
    !h.commit
      ? { threw: 'Error' }
      : {
          state: 'success',
          context: 'review',
          description: h.login ?? null,
          target: h.login ? 'https://example.org/review' : null,
          id: 'request-id',
          node: 'RepositoryPublication:' + h.repository + ':request-id',
          url:
            'https://example.org/api/repos/owner/' +
            h.repository +
            '/statuses/' +
            encodeURIComponent(h.commit),
          creator: h.login ? { id: 'original-actor', login: h.login } : null,
          avatar:
            h.login === 'alice'
              ? 'https://example.org/alice.png'
              : h.login
                ? 'https://example.org/account-avatar.svg'
                : null,
          sha: h.commit,
          created,
          updated: created,
        },
  driver(h, observe) {
    try {
      const result = statusProjection(
        {
          kind: 'statuses',
          id: 'request-id',
          created_at: created,
          actor: 'original-actor',
          generation: 1,
          commit: h.commit,
          sha: 'mutable-ref',
          state: 'success',
          context: 'review',
          description: h.login ?? null,
          target_url: h.login ? 'https://example.org/review' : null,
        },
        h.repository,
        '/api/repos/owner/' + h.repository,
        new Request('https://example.org/api/viewer'),
        new Map([
          ['reader', { login: 'viewer', avatarUrl: 'https://example.org/viewer.png' }],
          [
            'original-actor',
            h.login
              ? {
                  login: h.login,
                  avatarUrl: h.login === 'alice' ? 'https://example.org/alice.png' : null,
                }
              : null,
          ],
        ]),
      )
      observe('result', {
        id: result.id,
        node: result.node_id,
        state: result.state,
        context: result.context,
        description: result.description,
        target: result.target_url,
        url: result.url,
        creator: result.creator && { id: result.creator.id, login: result.creator.login },
        avatar: result.avatar_url,
        sha: result.sha,
        created: result.created_at,
        updated: result.updated_at,
      })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'creator replaced by reader',
      law,
      history: { enumerated: 0 },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Record<string, unknown>
        value.creator = { id: 'reader', login: 'viewer' }
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
