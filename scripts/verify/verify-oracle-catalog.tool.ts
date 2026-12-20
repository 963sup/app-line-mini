import { resolveOwner } from '../operation/operation-context-path.tool.ts'
import assert from 'node:assert/strict'
import { globSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { property, syntax } from '../operation/operation-contracts.tool.ts'

const required = [
  'Purpose',
  'Scope',
  'Laws',
  'Authority',
  'Invariants',
  'State Transitions',
  'Edge Cases',
  'Counterexamples',
  'Known Limitations',
  'Unresolved Design Decisions',
]

function documented(file: string, markdown: string) {
  // Fenced examples and hidden comments cannot supply headings or obligations.
  const visible = markdown
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^(`{3,}|~{3,}).*\n[\s\S]*?^\1\s*$/gm, '')
  const sections = new Map<string, string>()
  for (const block of visible.split(/^## /m).slice(1)) {
    const [heading, ...lines] = block.split('\n')
    const title = heading.trim()
    assert(!sections.has(title), file + ' duplicate section ' + title)
    sections.set(title, lines.join('\n').trim())
  }
  for (const title of required) assert(sections.get(title), file + ' missing or empty ' + title)
  const ids = new Set<string>()
  for (const block of sections.get('Laws')?.split(/^### /m).slice(1) ?? []) {
    const [heading, ...lines] = block.split('\n')
    const id = heading.trim()
    // Keep the five original replay IDs stable after moving the integration suite.
    if (!(
      file === 'tests/oracles/integration/integration-access-delivery.oracle.test.ts' &&
      ['reader', 'delivery', 'personal-role', 'grant-boundary', 'admission'].includes(id)
    ))
      assert.match(id, /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+$/, file + ' invalid Law ID ' + id)
    assert(lines.join('').trim(), file + ' empty law ' + id)
    assert(!ids.has(id), file + ' duplicate law ' + id)
    ids.add(id)
  }
  assert(ids.size, file + ' no Law IDs')
  return ids
}

function registered(file: string, sources: Set<string>, evidence: Map<string, LawEvidence>) {
  const nodes = syntax(file)
  const body = nodes[0].body
  const constants = new Map<string, string>()
  const calls = new Set<number>()
  for (const statement of body) {
    if (
      statement.type === 'VariableDeclaration' &&
      'kind' in statement &&
      statement.kind === 'const'
    ) {
      for (const item of statement.declarations ?? []) {
        if (item.init?.type === 'Literal' && typeof item.init.value === 'string')
          constants.set(item.id.name, item.init.value)
      }
    }
    if (statement.type === 'ExpressionStatement' && statement.expression)
      calls.add(statement.expression.start)
  }
  assert(
    body.some(
      (s) =>
        s.type === 'ImportDeclaration' &&
        s.source.value === '@tanstack/oracles' &&
        s.specifiers.some(
          (x) => x.imported?.name === 'oracleProperty' && x.local.name === 'oracleProperty',
        ),
    ),
    file + ' requires a direct oracleProperty import',
  )
  const ids = new Set<string>()
  for (const call of nodes) {
    if (call.type !== 'CallExpression' || call.callee?.name !== 'oracleProperty') continue
    assert(calls.has(call.start), file + ' registration must be top-level')
    const options = call.arguments?.[0]
    assert(options?.type === 'ObjectExpression', file + ' requires explicit options')
    assert(
      options.properties.every((p) => p.type === 'Property' && !p.computed),
      file + ' dynamic options',
    )
    assert.equal(
      options.properties.filter((p) => (p.key?.name ?? p.key?.value) === 'id').length,
      1,
      file + ' expected one id',
    )
    const owns = property(options, 'owns')
    assert(owns?.type === 'ArrayExpression' && owns.elements?.length, file + ' missing owns')
    for (const item of owns.elements) {
      assert(item.type === 'Literal' && typeof item.value === 'string', file + ' dynamic owner')
      const source = item.value.split('#')[0]
      assert.match(source, /^src\/(?:[\w-]+\/)*[\w.-]+\.[cm]?[jt]sx?$/)
      assert(statSync(source).isFile(), source)
      sources.add(source)
    }
    const field = property(options, 'id')
    const id =
      field?.type === 'Identifier'
        ? constants.get(field.name)
        : field?.type === 'Literal'
          ? field.value
          : undefined
    assert(typeof id === 'string', file + ' unresolved Law ID')
    assert(!ids.has(id), file + ' duplicate registration ' + id)
    const calibration = property(options, 'calibrations')
    evidence.set(id, {
      file,
      owns: owns.elements.map((item) => String(item.value)),
      calibrations: calibration?.elements?.length ?? null,
      calibrationFactory: calibration?.callee?.name ?? null,
    })
    ids.add(id)
  }
  return ids
}

interface LawEvidence {
  file: string
  owns: Array<string>
  calibrations: number | null
  calibrationFactory: string | null
}
export function inventory() {
  const evidence = new Map<string, LawEvidence>()
  const registry = new Map<string, string>()
  const sources = new Set<string>()
  const output = new Map<string, string>()
  const catalog = [
    '# Oracle Catalog',
    '',
    '[Decisions and facts](../../scripts/verify/decisions.json) · [Invariant registry](../../scripts/verify/invariants.json) · [Operation evidence](../../docs/development/operations.md) · Run `pnpm check:strategy --list` for scoped laws and open obligations. A registered law alone never closes an operation.',
    '',
    '由測試檔頭生成。修改核准規則後執行 `pnpm docs:oracles`。',
  ]
  const files = globSync('tests/oracles/**/*.oracle.test.ts').sort()
  assert(files.length, 'No Oracle files')
  let last = ''
  for (const file of files) {
    const [area, stem] = file.slice('tests/oracles/'.length, -'.oracle.test.ts'.length).split('/')
    assert(stem.startsWith(area + '-'), file)
    const key = area + '/' + stem.slice(area.length + 1)
    assert.match(key, /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/)
    const [context, name] = key.split('/')
    assert(context === 'integration' || statSync(resolveOwner(context)).isDirectory(), context)
    const header = /^\/\*\n([\s\S]*?\n)\*\/\n/.exec(readFileSync(file, 'utf8'))
    assert(header, file + ' missing opening specification')
    const ids = documented(file, header[1])
    assert.deepEqual(
      registered(file, sources, evidence),
      ids,
      file + ' registered and documented Law IDs differ',
    )
    for (const id of ids) {
      assert(!registry.has(id), id + ' already registered in ' + registry.get(id) + ' and ' + file)
      registry.set(id, file)
    }
    output.set('docs/oracles/' + key + '.md', header[1])
    if (last !== context) {
      catalog.push('', '## ' + context, '')
      last = context
    }
    catalog.push(
      '- [' + name + '](' + key + '.md) · [Oracle](../../' + file + ') · ' + [...ids].join(', '),
    )
  }
  output.set('docs/oracles/README.md', catalog.join('\n') + '\n')
  return { files, sources, output, registry, evidence }
}

export function references(write = false) {
  const data = inventory()
  const stale = globSync('docs/oracles/**/*.md').filter((file) => !data.output.has(file))
  assert(!stale.length, 'Orphan references: ' + stale.join(', '))
  for (const [file, expected] of data.output) {
    if (write) {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, expected)
    } else assert(readFileSync(file, 'utf8') === expected, file + ' stale. Run pnpm docs:oracles')
  }
  console.log(
    data.files.length +
      ' Oracle files, ' +
      data.registry.size +
      ' unique laws, references synchronized',
  )
  return data
}
if (import.meta.main) references(process.argv[2] === '--write')
