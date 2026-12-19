import { resolveOwner } from '../operation/context-path.ts'
import assert from 'node:assert/strict'
import { syntax } from '../operation/operation-contracts.ts'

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
        ? /^(adapters\/(in|out)|infrastructure\/integrations|core\/authorization)$/.test(authority)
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
    const [context, module] = authority.split('/')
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
          const root = resolveOwner(context) + '/'
          if (!source.startsWith(root)) return false
          const parts = source.slice(root.length).split('/')
          return (
            (parts[0] === 'domain' && parts[1] === module) ||
            (parts[0] === 'application' &&
              (parts[2] === module ||
                (authority === 'channel/conversation' && parts[3] === 'conversation') ||
                (authority === 'iam/invitation' && parts[2] === 'grant')))
          )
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
