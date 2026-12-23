import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkContextImports } from '../../scripts/verify/verify-diagram-catalog.tool.ts'
import { expect, test } from 'vitest'
import {
  auditDocs,
  governance,
  inventory,
  level,
  verifyLinks,
} from '../../scripts/check/check-docs.tool.ts'

test('resolve headings, explicit anchors and references inside tables, ignoring fenced samples', () => {
  const pages = new Map([
    ['README.md', '[one](docs/a.md#intro-1) [two](docs/a.md#decision)\n\n~~~\n[bad](lost.md)\n~~~'],
    [
      'docs/a.md',
      '# Intro\n\n# Intro\n\n<a id="decision"></a>\n\n| evidence |\n| --- |\n| [code](../src/a.ts) |',
    ],
  ])
  const tracked = new Set([...pages.keys(), 'src/a.ts'])
  expect(verifyLinks(pages, tracked).errors).toEqual([])
  tracked.delete('src/a.ts')
  expect(verifyLinks(pages, tracked).errors).toContain('docs/a.md missing ../src/a.ts')
})
test('reject broken fragments, malformed paths, duplicate anchors and stale inline sources', () => {
  const pages = new Map([
    [
      'a.md',
      '[bad](#gone) [url](%ZZ) ' + String.fromCharCode(96) + 'src/old.ts' + String.fromCharCode(96),
    ],
  ])
  expect(verifyLinks(pages, new Set(pages.keys())).errors).toEqual(
    expect.arrayContaining([
      'a.md fragment #gone',
      'a.md invalid URL %ZZ',
      'a.md missing /src/old.ts',
    ]),
  )
  expect(inventory('<a id="x"></a>\n\n<a id="x"></a>').errors).toContain('duplicate anchor x')
})
test('reject extra authorities, old directories, dangling and duplicate guides and missing owners', () => {
  const pages = new Map([
    ['README.md', '# Home'],
    ['docs/domain/iam.copy.md', '# Home  '],
    ['src/contexts/governance/iam/OLD.md', '# Retired'],
  ])
  expect(auditDocs(pages, new Set(pages.keys()))).toEqual(
    expect.arrayContaining([
      'Run pnpm docs:domain',
      'missing docs/domain/iam.model.md',
      'unexpected authority docs/domain/iam.copy.md',
      'duplicate docs/domain/iam.copy.md and README.md',
      'orphan docs/domain/iam.copy.md',
      'invalid name src/contexts/governance/iam/OLD.md',
      'retired context path src/contexts/governance/iam/OLD.md',
    ]),
  )
})

test('isolated cycles cannot count as entry points or provide missing Oracle evidence', () => {
  const pages = new Map([
    ['README.md', '# Index'],
    ['a.md', '[B](b.md)'],
    ['b.md', '[A](a.md)'],
    ['PLAN.md', 'old plan'],
  ])
  const refs = new Map([['law.ts', 'docs/domain/iam.model.md#missing']])
  expect(auditDocs(pages, new Set(pages.keys()), refs)).toEqual(
    expect.arrayContaining([
      'orphan a.md',
      'orphan b.md',
      'retired governance document PLAN.md',
      'law.ts stale decision docs/domain/iam.model.md#missing',
    ]),
  )
})

test('catch removed test commands in operating guides even inside a shell block', () => {
  const files = new Map([['docs/check.md', '~~~sh\nnode --test tests/removed.test.ts\n~~~']])
  expect(auditDocs(files, new Set(files.keys()))).toContain(
    'docs/check.md stale source tests/removed.test.ts',
  )
})

test('require direct LINE guide links and scope the filename exceptions to their owner', () => {
  const hub = 'docs/design/line/README.md'
  const pages = new Map([
    [hub, '[DM](./DM_GUIDE.md#account)'],
    ['docs/design/line/DM_GUIDE.md', '# Account'],
    ['docs/design/line/GROUP_GUIDE.md', '# Group'],
    ['docs/design/line/rich-menu.md', '# Legacy'],
    ['docs/DM_GUIDE.md', '# Outside'],
    ['docs/design/line/SECURITY.md', '# Policy'],
  ])
  const errors = auditDocs(pages, new Set(pages.keys()))
  expect(errors).toContain(hub + ' must link docs/design/line/GROUP_GUIDE.md')
  expect(errors).toContain('missing docs/design/line/USER_GUIDE.md')
  expect(errors).toContain('missing docs/design/line/TESTING.md')
  expect(errors).toContain(hub + ' must link docs/design/line/SECURITY.md')
  expect(errors).not.toContain('invalid name docs/design/line/SECURITY.md')
  expect(errors).toContain('retired governance document docs/design/line/rich-menu.md')
  expect(errors).toContain('invalid name docs/DM_GUIDE.md')
  expect(errors).not.toContain('invalid name docs/design/line/DM_GUIDE.md')
  expect(errors).not.toContain(hub + ' must link docs/design/line/DM_GUIDE.md')
})

test('the direct Context diagram preserves direction, uniqueness and type-only edges', () => {
  const check = (line: string) =>
    checkContextImports(
      [
        '# Direct imports',
        '',
        '<a id="diagram-08"></a>',
        '',
        '~~~mermaid',
        'flowchart TD',
        'Workforce --> Channel',
        line,
        '~~~',
      ].join('\n'),
      new Map([
        ['workforce -> channel', true],
        ['resource -> workforce', false],
      ]),
    )
  expect(() => check('Resource -.->|Event| Workforce')).not.toThrow()
  for (const wrong of [
    '',
    'Workforce -.-> Resource',
    'Resource --> Workforce',
    'Resource -.-> Workforce\nResource -.-> Workforce',
    'Resource -.-> Workforce\nChannel --> IAM',
  ]) {
    expect(() => check(wrong)).toThrow()
  }
})

function inspect(pages: Record<string, string>) {
  const files = new Map(Object.entries(pages))
  const graph = verifyLinks(files, new Set(files.keys()))
  return governance(
    files,
    graph.edges,
    new Set(['check:docs']),
    new Map([['/repos/{owner}/{repo}', new Set(['GET'])]]),
    new Set(['LAW-01']),
  )
}
test('infer responsibilities independently of nested directory depth', () => {
  expect(
    [
      'AGENTS.md',
      'src/AGENTS.md',
      'src/contexts/AGENTS.md',
      'src/contexts/governance/AGENTS.md',
      'src/contexts/governance/domain/x/AGENTS.md',
    ].map(level),
  ).toEqual([1, 2, 3, 4, 5])
})
test('allow labeled requirements and reject repeat, reversal, and compound strength', () => {
  const root = { 'AGENTS.md': '- **GR-01** **MUST** Apply checks.' }
  expect(inspect({ ...root, 'src/AGENTS.md': '- **SHOULD** Review results.' }).errors).toEqual([])
  for (const [child, reason] of [
    ['- **MUST** Apply checks.', 'duplicate-rule'],
    ['- **MAY** Apply checks.', 'strength-conflict'],
    ['- **MUST** Check and MUST NOT skip.', 'bcp14'],
    ['**MAY** Read.', 'bcp14'],
    ['- **GR-01** **SHOULD** Test.', 'rule-owner'],
  ]) {
    expect(inspect({ ...root, 'src/AGENTS.md': child }).errors.join()).toContain(reason)
  }
})
test('temporary overrides require a displaced source, migration and removal condition', () => {
  const root = { 'AGENTS.md': '- **MUST** Check.' }
  const override = (body: string) => inspect({ ...root, 'AGENTS.override.md': body }).errors
  expect(override('[old](AGENTS.md) migration to v2, remove when verified.')).toEqual([])
  for (const body of ['', '[old](AGENTS.md) migration', 'migration remove when done'])
    expect(override(body)).toContain('override AGENTS.override.md')
})
test('distinguish ordinary references from instruction and overview cycles', () => {
  for (const name of ['README.md', 'AGENTS.md']) {
    const pages = { [name]: '[child](a/' + name + ')' }
    expect(inspect({ ...pages, ['a/' + name]: '# Child' }).errors).toEqual([])
    expect(
      inspect({ ...pages, ['a/' + name]: '[parent](../' + name + ')' }).errors.join(),
    ).toContain('cycle ')
  }
  const repeated = 'A complete sentence. '.repeat(6)
  expect(inspect({ 'a.md': repeated, 'b.md': repeated }).review.join()).toContain('paragraph')
  expect(inspect({ 'a.md': repeated, 'b.md': 'Another idea.' }).review).toEqual([])
})
test('bind documented commands, operations, sources, owners and law references', () => {
  const good =
    'pnpm check:docs\nGET /api/repos/{owner}/{repo}\nLaw ID: LAW-01\n[source](scripts/check/check-docs.tool.ts#L1)'
  expect(inspect({ 'README.md': good }).errors).toEqual([])
  const bad = good
    .replace('docs', 'missing')
    .replace('GET', 'DELETE')
    .replace('LAW-01', 'LAW-02')
    .replace('#L1', '#L999999')
  const errors = inspect({
    'README.md': bad,
    'docs/domain/unknown.model.md': '# Model',
    'a.md': 'Authority: foo',
    'b.md': 'Authority: foo',
  }).errors.join()
  for (const reason of [
    'script',
    'api-method',
    'unknown-law',
    'source-line',
    'owner',
    'authority-conflict',
  ])
    expect(errors).toContain(reason)
})
test('code references verify existence but cannot provide navigation', () => {
  const pages = new Map([
    ['README.md', '`src/example.md`'],
    ['src/example.md', '# Example'],
  ])
  expect(verifyLinks(pages, new Set(pages.keys())).reachable.has('src/example.md')).toBe(false)
  pages.set('README.md', '[Example](src/example.md)')
  expect(verifyLinks(pages, new Set(pages.keys())).reachable.has('src/example.md')).toBe(true)
})
test('unregistered law and invariant owners are distinct from review-only claims', () => {
  expect(
    inspect({ 'docs/domain/iam.invariants.md': '- **MUST** Verify identity.' }).errors,
  ).toEqual([])
  expect(inspect({ 'docs/domain/iam.invariants.md': '# Unknown' }).review.join()).toContain(
    'invariant-source',
  )
  expect(inspect({ 'AGENTS.md': '- Verify changes.' }).review.join()).toContain('unmarked')
  expect(inspect({ 'a.md': 'GET /repos/{owner}/{repo}/custom' }).review.join()).toContain(
    'api-path',
  )
})
test('check formatting independently from heading structure and permitted markup', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-gate-'))
  try {
    const file = join(dir, 'sample.md')
    for (const [text, formatStatus, issue] of [
      ['# Title\n\n## Section\n\nText.\n', 0, ''],
      ['<a id="old"></a>\n\n# Title\n\n## A\n\n### Scope\n\n## B\n\n### Scope\n', 0, ''],
      ['# Title\n###   Bad   \n', 1, 'MD001'],
      ['# Title\n\n## Scope\n\n## Scope\n', 0, 'MD024'],
      ['# Title\n\n<unknown>Example</unknown>\n', 0, 'MD033'],
      ['## Missing title\n', 0, 'MD041'],
    ] as const) {
      writeFileSync(file, text)
      const format = spawnSync('oxfmt', ['--check', file])
      expect(format.status).toBe(formatStatus)
      const lint = spawnSync('markdownlint-cli2', ['--config', '.markdownlint-cli2.jsonc', file], {
        encoding: 'utf8',
      })
      expect(lint.status).toBe(issue ? 1 : 0)
      if (issue) expect(lint.stdout + lint.stderr).toContain(issue)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('recognize the Operations architecture guide without reopening nested context paths', () => {
  const guide = 'src/contexts/operations/ARCHITECTURE.md'
  const nested = 'src/contexts/operations/resource/ARCHITECTURE.md'
  const pages = new Map([
    [guide, '# Operations'],
    [nested, '# Retired resource guide'],
  ])
  const errors = auditDocs(pages, new Set(pages.keys()))
  expect(errors).not.toContain('retired context path ' + guide)
  expect(errors).toContain('retired context path ' + nested)
})

test('checks mounted methods and rejects unknown local repository links', () => {
  expect(
    inspect({ 'README.md': 'GET /api/repos/$owner/$repo/not-mounted' }).errors.join(),
  ).toContain('api-path')
})
