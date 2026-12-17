import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  catalogPath,
  checkDiagramCatalog,
  renderDiagramCatalog,
  scanDiagramDocument,
} from '../../scripts/verify/diagram-catalog.ts'

const fence = '\x60\x60\x60'
const graph = 'flowchart TD\n  A --> B'
const block = (id, body = graph) =>
  '<a id="diagram-' + id + '"></a>\n\n' + fence + 'mermaid\n' + body + '\n' + fence + '\n'

void test('Mermaid source identity is scoped to its actual document and stays stable after reordering', () => {
  const a = '# Model\n\n' + block('first') + '\n' + block('second', 'flowchart LR\n  X --> Y')
  const b = '# Source\n\n' + block('first', 'stateDiagram-v2\n  [*] --> Ready')
  const files = new Map([
    ['src/a.md', a],
    ['docs/b.md', b],
  ])
  const index = renderDiagramCatalog(files)
  assert.match(index, /src\/a\.md#diagram-first/)
  assert.match(index, /src\/a\.md#diagram-second/)
  assert.match(index, /\.\.\/\.\.\/b\.md#diagram-first/)
  assert.match(index, /共 3 張圖/)
  assert.doesNotMatch(index, /A --> B/)
  assert.equal(index, renderDiagramCatalog(new Map([...files].reverse())))
  assert.deepEqual(
    scanDiagramDocument(
      'src/a.md',
      '# Model\n\n' + block('second', 'flowchart LR\n  X --> Y') + '\n' + block('first'),
    ).diagrams.map((d) => d.anchor),
    ['diagram-second', 'diagram-first'],
  )
})

void test('Markdown examples cannot create false diagram definitions or supply fake anchors', () => {
  const example = fence + 'markdown\n' + block('sample') + fence + '\n'
  // A larger outer fence makes the inner Mermaid fence literal source text.
  const escaped = '\x60' + example.slice(0, -fence.length - 1) + fence + '\x60\n'
  assert.equal(scanDiagramDocument('example.md', escaped).diagrams.length, 0)
  assert.throws(
    () => scanDiagramDocument('missing.md', fence + 'mermaid\n' + graph + '\n' + fence),
    /stable diagram/,
  )
  assert.throws(
    () =>
      scanDiagramDocument(
        'fake.md',
        '\x60<a id="diagram-fake"></a>\x60\n\n' + fence + 'mermaid\n' + graph + '\n' + fence,
      ),
    /stable diagram/,
  )
  assert.throws(
    () =>
      scanDiagramDocument(
        'duplicate.md',
        block('same') + '\n' + block('same', 'flowchart TD\n  B --> C'),
      ),
    /duplicate Mermaid anchor/,
  )
  assert.throws(
    () => scanDiagramDocument('dangling.md', '<a id="diagram-stale"></a>\n\nText\n'),
    /immediately precede/,
  )
})

void test('a standalone source has a contextual document and repeated definitions are rejected', () => {
  const files = new Map([
    ['docs/a.md', '[source](./graph.mmd)\n'],
    ['docs/graph.mmd', graph],
  ])
  const index = renderDiagramCatalog(files)
  assert.match(index, /\.\.\/\.\.\/graph\.mmd/)
  assert.match(index, /docs\/a\.md/)
  assert.throws(
    () => renderDiagramCatalog(new Map([['docs/a.md', '[source](./missing.mmd)']])),
    /missing Mermaid source/,
  )
  assert.throws(
    () => renderDiagramCatalog(new Map([['docs/graph.mmd', graph]])),
    /contextual document link/,
  )
  assert.throws(
    () => renderDiagramCatalog(new Map([...files, ['src/c.md', block('copy')]])),
    /duplicate Mermaid source/,
  )
  assert.throws(
    () =>
      renderDiagramCatalog(
        new Map([
          ['docs/a.md', '[source](./graph.mmd)\n'],
          ['docs/graph.mmd', '  '],
        ]),
      ),
    /empty/,
  )
})

void test('architecture rejects stale or missing catalog without changing files', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'diagram-catalog-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  execFileSync('git', ['init', '--quiet', root])
  mkdirSync(join(root, 'docs/design/diagrams'), { recursive: true })
  const body = '# Source\n\n' + block('one')
  writeFileSync(join(root, 'docs/a.md'), body)
  assert.throws(() => checkDiagramCatalog(root, []), /Missing diagram catalog/)
  writeFileSync(join(root, catalogPath), renderDiagramCatalog(new Map([['docs/a.md', body]])))
  checkDiagramCatalog(root, [])
  writeFileSync(join(root, 'docs/a.md'), body + '\n' + block('two', 'flowchart TD\n  X --> Y'))
  assert.throws(() => checkDiagramCatalog(root, []), /Stale diagram catalog/)
})

void test('each managed directory has exactly one overview, including nested directories', () => {
  const directories = ['src/a', 'src/a/b']
  const files = new Map([
    ['src/a/README.md', block('overview')],
    ['src/a/b/README.md', block('overview', 'flowchart TD\n  B --> C')],
    ['src/ab/README.md', block('outside', 'flowchart TD\n  C --> D')],
  ])
  assert.match(renderDiagramCatalog(files, directories), /共 3 張圖/)
  assert.throws(
    () =>
      renderDiagramCatalog(
        new Map([...files].filter(([path]) => path !== 'src/a/b/README.md')),
        directories,
      ),
    /Missing directory overview/,
  )
  assert.throws(
    () =>
      renderDiagramCatalog(
        new Map([...files, ['src/a/b/domain/SPEC.md', block('extra', 'flowchart TD\n  X --> Y')]]),
        directories,
      ),
    /outside its directory overview/,
  )
  assert.throws(
    () =>
      renderDiagramCatalog(new Map([...files, ['src/a/README.md', block('wrong')]]), directories),
    /outside its directory overview/,
  )
  assert.throws(
    () =>
      renderDiagramCatalog(
        new Map([...files, ['src/a/read.mmd', 'flowchart TD\n  X --> Y']]),
        directories,
      ),
    /outside its directory overview/,
  )
})
