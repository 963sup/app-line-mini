import { ownerOf } from '../operation/operation-context-path.tool.ts'
import assert from 'node:assert/strict'
import { syntax } from '../operation/operation-contracts.tool.ts'

type Law = {
  owns: Array<string>
  calibrations: number | null
  calibrationFactory: string | null
  invariant: string
}
type Entry = [string, string, string, Array<string>, Array<string>, Array<string>]

/** Join reviewed decisions with executable evidence. No authored coverage flags. */
export function traceInvariants(
  entries: Array<Entry>,
  laws: Record<string, Law>,
  modules: Array<string>,
  intents: Set<string>,
) {
  const ids = new Set<string>()
  const registered = new Set<string>()
  const mapped = new Map<string, Set<string>>()
  const statements = new Map<string, string>()
  const parsed = new Map<string, ReturnType<typeof syntax>>()
  function nodes(file: string) {
    const ast = parsed.get(file) ?? syntax(file)
    parsed.set(file, ast)
    return ast
  }
  const catalog = entries.map((row) => {
    assert(Array.isArray(row) && Object.keys(row).length === 6, 'Unexpected invariant fields')
    const [id, authority, kind, lawIds, operations, checks] = row
    assert.match(id, /^[a-z][a-z-]*\.[a-z][a-z-]*$/)
    assert(!ids.has(id), 'Duplicate invariant ' + id)
    ids.add(id)
    const technical = ['technical', 'contract', 'persistence'].includes(kind)
    assert(technical || ['domain', 'application', 'authorization'].includes(kind), id)
    assert(
      technical
        ? /^(contexts\/(communication|governance)\/adapters\/(inbound|outbound)|infrastructure\/integrations|core\/authorization)$/.test(
            authority,
          )
        : modules.includes(authority),
      'Unknown authority ' + id,
    )
    for (const items of [lawIds, operations, checks]) {
      assert(
        Array.isArray(items) &&
          items.every((item) => typeof item === 'string') &&
          new Set(items).size === items.length,
        id,
      )
    }
    assert(lawIds.length, 'Orphan invariant ' + id)

    const sources = new Set<string>()
    for (const key of lawIds) {
      assert(Object.hasOwn(laws, key), 'Missing law ' + key)
      registered.add(key)
      const law = laws[key]
      assert((law.calibrations ?? 0) > 0 || law.calibrationFactory, key + ' missing calibration')
      const statement = law.invariant.trim().replace(/\s+/g, ' ')
      assert(
        statement && (!statements.has(statement) || statements.get(statement) === id),
        'Duplicate meaning ' + id,
      )
      statements.set(statement, id)
      for (const source of law.owns) {
        const [file, symbol, ...extra] = source.split('#')
        assert(
          !extra.length &&
            (!source.includes('#') ||
              (symbol &&
                nodes(file).some(
                  (n) =>
                    (n.type === 'Property' && n.method && n.key?.name === symbol) ||
                    (['FunctionDeclaration', 'VariableDeclarator', 'ClassDeclaration'].includes(
                      n.type,
                    ) &&
                      Boolean(Reflect.get(n, 'id')) &&
                      n.id.name === symbol),
                ))),
          'Stale owner ' + source,
        )
        sources.add(source)
      }
      assert(
        law.owns.some((source) => {
          if (technical) return source.startsWith('src/' + authority + '/')
          return sourceFeature(source.split('#')[0]) === authority
        }),
        'Owner mismatch ' + id,
      )
    }
    for (const check of checks) {
      const [file, title, ...more] = check.split('#')
      assert(
        !more.length &&
          title &&
          /^tests\/(properties|e2e)\/[\w-]+\.(test|spec)\.ts$/.test(file) &&
          nodes(file).some(
            (n) =>
              n.type === 'CallExpression' &&
              ['it', 'test'].includes(n.callee?.name ?? '') &&
              n.arguments?.[0]?.value === title,
          ),
        'Stale check ' + check,
      )
    }
    for (const intent of operations) {
      assert(intents.has(intent), 'Unknown intent ' + intent)
      const set = mapped.get(intent) ?? new Set<string>()
      for (const key of lawIds) set.add(key)
      mapped.set(intent, set)
    }
    return { id, authority, kind, lawIds, operations, checks, sources: [...sources] }
  })
  for (const key of Object.keys(laws)) assert(registered.has(key), 'Orphan law ' + key)
  return { catalog, mapped }
}

// Match the most specific business feature first, e.g. issue-relation-graph before issue.
const features: Record<string, Array<string>> = {
  gist: ['publication'],
  project: ['repository-link', 'planning', 'tracking'],
  repository: [
    'issue-relation-graph',
    'version-control',
    'discussion',
    'repository',
    'milestone',
    'delivery',
    'insights',
    'location',
    'actions',
    'content',
    'review',
    'issue',
    'label',
    'wiki',
  ],
  channel: ['confirmed-item', 'group-binding', 'conversation', 'endpoint'],
  notification: ['daily-digest', 'subscription', 'reminder', 'inbox'],
  recognition: ['achievement'],
  social: ['sponsors', 'profile', 'follow'],
  iam: ['authorization', 'invitation', 'identity'],
  organization: ['membership', 'ownership', 'structure', 'username', 'account'],
  resource: ['information', 'financial', 'physical'],
  workforce: [
    'participation-interval',
    'working-time',
    'attendance',
    'scheduling',
    'movement',
    'review',
    'leave',
  ],
  preference: ['localization'],
}
const applicationFeatures: Record<string, string> = {
  'repository-read-fork-page.query.ts': 'version-control',
  'channel-resolve-group-actions.query.ts': 'group-binding',
  'channel-set-recording.command.ts': 'conversation',
  'social-change-user-profile.command.ts': 'profile',
  'iam-access-invitation.command.ts': 'invitation',
  'iam-delete-firebase-identity.command.ts': 'identity',
  'iam-exchange-line-credential.command.ts': 'identity',
  'iam-register-line-chat.command.ts': 'identity',
  'iam-session-identity.service.ts': 'identity',
  'organization-change-team-membership.command.ts': 'membership',
  'organization-read-account.query.ts': 'directory',
  'organization-username.service.ts': 'username',
  'resource-expense-claim-access.service.ts': 'financial',
  'resource-manage-expense-claim.command.ts': 'financial',
  'resource-manage-points.command.ts': 'financial',
  'resource-write-file.command.ts': 'information',
  'resource-read-files.query.ts': 'information',
  'resource-extract-work-items.query.ts': 'information',
  'resource-manage-knowledge-entry.command.ts': 'information',
}
export function sourceFeature(file: string) {
  // These REST projections are owned by the corresponding domain features.
  if (file === 'src/contexts/governance/contracts/organization-membership-rest.schema.ts')
    return 'organization/membership'
  if (file === 'src/contexts/collaboration/contracts/repository-projection.schema.ts')
    return 'repository/repository'
  const owner = ownerOf(file)
  if (!owner) return
  const name = file.split('/').at(-1)!
  const concept = name.slice(owner.length + 1).split('.')[0]
  const feature = file.includes('/domain/')
    ? (features[owner]?.find((key) => concept === key || concept.startsWith(key + '-')) ??
      features[owner]?.find((key) => key === owner))
    : file.includes('/application/')
      ? applicationFeatures[name]
      : undefined
  return feature && owner + '/' + feature
}
