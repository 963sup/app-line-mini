import { checkContextImports } from '../../scripts/verify/verify-diagram-catalog.tool.ts'
import { expect, test } from 'vitest'
import { auditDocs, inventory, verifyLinks } from '../../scripts/check/check-docs.tool.ts'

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
