import { formatMarkdown } from './verify-markdown.tool.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { parseMarkdown } from '@tanstack/markdown'
import type { BlockNode, InlineNode } from '@tanstack/markdown'

export const catalogPath = 'docs/design/diagrams/catalog.md'

/** Requested source directories: each owns one README overview, including nested roots. */
export const overviewDirectories = [
  'src/interfaces/app',
  'src/interfaces/app/features',
  'src/interfaces/app/feedback',
  'src/interfaces/app/i18n',
  'src/interfaces/app/layouts',
  'src/interfaces/app/pages',
  'src/interfaces/app/query',
  'src/interfaces/app/styles',
  'src/interfaces/app/widgets',
  'src/interfaces/app/workflows',
  'src/bootstrap',
  'src/bootstrap/dependencies',
  'src/bootstrap/events',
  'src/bootstrap/operations',
  'src/contexts',

  'src/core',
  'src/core/authorization',
  'src/core/event',
  'src/core/identity',
  'src/core/operation',
  'src/core/query',
  'src/core/resource',
  'src/core/time',
  'src/core/transaction',
  'src/environments',
  'src/infrastructure',
  'src/interfaces/routes',
  'src/interfaces/routes/api',
  'src/interfaces/routes/functions',
] as const

type Diagram = { path: string; anchor?: string; title: string; kind: string; code: string }
type Document = { diagrams: Array<Diagram>; links: Array<string> }

const anchorPattern = /^<a id="(diagram-[a-z0-9]+(?:-[a-z0-9]+)*)"><\/a>$/

function text(node: BlockNode | InlineNode): string {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value
  return 'children' in node ? node.children.map(text).join('') : ''
}

function diagramAnchor(node: BlockNode | undefined) {
  if (node?.type !== 'paragraph' || node.children.length !== 1) return undefined
  const child = node.children[0]
  return child.type === 'text' ? anchorPattern.exec(child.value)?.[1] : undefined
}

function diagramKind(code: string) {
  const kind = code.trim().split(/\s+/, 1)[0]
  assert.ok(kind, 'Mermaid source is empty')
  return kind
}

/** Read real Markdown code blocks, not strings in code examples. Anchors are local to the source document. */
export function scanDiagramDocument(path: string, content: string): Document {
  const root = parseMarkdown(content)
  const diagrams: Array<Diagram> = []
  const links: Array<string> = []
  const used = new Set<string>()
  let heading = path
  let nestedCount = 0
  function visit(node: BlockNode | InlineNode) {
    if (node.type === 'code' && node.lang === 'mermaid') nestedCount++
    if (node.type === 'link') links.push(node.href)
    if (node.type === 'list' || node.type === 'footnotes')
      for (const item of node.items) item.children.forEach(visit)
    if (node.type === 'table')
      for (const row of [node.header, ...node.rows])
        for (const cell of row) cell.children.forEach(visit)
    if ('children' in node) node.children.forEach(visit)
  }
  root.children.forEach(visit)
  for (const [index, node] of root.children.entries()) {
    if (node.type === 'heading') heading = text(node)
    if (node.type === 'paragraph') {
      const anchor = diagramAnchor(node)
      if (anchor) {
        const next = root.children.at(index + 1)
        assert.ok(
          next?.type === 'code' && next.lang === 'mermaid',
          path + '#' + anchor + ' must immediately precede a Mermaid block',
        )
      }
    }
    if (node.type !== 'code' || node.lang !== 'mermaid') continue
    const prior = index > 0 ? root.children.at(index - 1) : undefined
    const anchor = diagramAnchor(prior)
    assert.ok(anchor, path + ': Mermaid diagram needs a stable diagram-* anchor')
    assert.ok(!used.has(anchor), path + ': duplicate Mermaid anchor ' + anchor)
    used.add(anchor)
    diagrams.push({ path, anchor, title: heading, kind: diagramKind(node.value), code: node.value })
  }
  assert.equal(
    nestedCount,
    diagrams.length,
    path + ': nested Mermaid blocks must be placed at the owning section top level',
  )
  return { diagrams, links }
}

function sourceHref(path: string, href: string) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return undefined
  const target = decodeURIComponent(href.split(/[?#]/, 1)[0])
  return target ? posix.join(target.startsWith('/') ? '.' : posix.dirname(path), target) : undefined
}

function catalogHref(path: string) {
  return posix.relative(posix.dirname(catalogPath), path)
}

function label(value: string) {
  return value
    .replaceAll('|', '&#124;')
    .replaceAll('[', '&#91;')
    .replaceAll(']', '&#93;')
    .replaceAll('\n', ' ')
}

/** A derived index: each Mermaid definition appears once at its owning source, never copied into the catalog. */
export function renderDiagramCatalog(
  files: ReadonlyMap<string, string>,
  directories: ReadonlyArray<string> = [],
): string {
  const diagrams: Array<Diagram> = []
  const references = new Map<string, Set<string>>()
  for (const [path, content] of [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (path === catalogPath) continue
    if (path.endsWith('.mmd')) {
      diagrams.push({
        path,
        title: posix.basename(path),
        kind: diagramKind(content),
        code: content,
      })
      continue
    }
    if (!path.endsWith('.md')) continue
    const doc = scanDiagramDocument(path, content)
    diagrams.push(...doc.diagrams)
    for (const link of doc.links) {
      const target = sourceHref(path, link)
      if (!target?.endsWith('.mmd')) continue
      assert.ok(files.has(target), path + ': missing Mermaid source ' + target)
      const owners = references.get(target) ?? new Set<string>()
      owners.add(path)
      references.set(target, owners)
    }
  }
  // Parent and child roots have distinct exact identities; a sibling path prefix is not a match.
  const expected = new Set(
    directories.map((directory) => directory + '/README.md#diagram-overview'),
  )
  for (const diagram of diagrams) {
    if (!directories.some((directory) => diagram.path.startsWith(directory + '/'))) continue
    const location = diagram.path + (diagram.anchor ? '#' + diagram.anchor : '')
    assert.ok(expected.delete(location), 'Diagram outside its directory overview: ' + location)
  }
  assert.equal(expected.size, 0, 'Missing directory overview: ' + [...expected].join(', '))
  const definitions = new Map<string, string>()
  const rows = diagrams.map((diagram) => {
    const location = diagram.path + (diagram.anchor ? '#' + diagram.anchor : '')
    const normalized = diagram.code.replaceAll('\r\n', '\n').trim()
    const duplicate = definitions.get(normalized)
    assert.ok(!duplicate, location + ': duplicate Mermaid source, reference ' + duplicate)
    definitions.set(normalized, location)
    const owners = diagram.anchor ? [diagram.path] : [...(references.get(diagram.path) ?? [])]
    assert.ok(
      owners.length,
      location + ': standalone Mermaid source needs a contextual document link',
    )
    const source =
      '[' +
      label(diagram.anchor ?? posix.basename(diagram.path)) +
      '](' +
      catalogHref(location) +
      ')'
    const owner = owners
      .map((path) => '[' + label(path) + '](' + catalogHref(path) + ')')
      .join(' · ')
    return (
      '| ' +
      source +
      ' | ' +
      owner +
      ' | ' +
      label(diagram.title) +
      ' | ' +
      label(diagram.kind) +
      ' |'
    )
  })
  return formatMarkdown(
    catalogPath,
    [
      '# Mermaid diagram catalog',
      '',
      '<!-- Generated by pnpm docs:diagrams. Do not edit manually. -->',
      '',
      'This catalog is for navigation only. Each diagram has one Mermaid source at its Source link. The owning document explains scope, current/candidate/reference status and acceptance. Diagrams do not establish new business policies, import permissions or delivery evidence.',
      '',
      'Embedded diagrams use document paths and fixed anchors; standalone .mmd files use file paths. PNG and Mermaid Chart are derived views. See [diagram verification](../../development/tooling/mermaid.md#verification) for generation and review.',
      '',
      ...(directories.length
        ? [
            'Managed source directories: ' +
              directories.length +
              ' README overviews; subordinate documents retain only rules, specifications, source links and acceptance.',
            '',
          ]
        : []),
      'Total: ' +
        diagrams.length +
        ' diagrams (' +
        diagrams.filter((diagram) => diagram.anchor).length +
        ' embedded, ' +
        diagrams.filter((diagram) => !diagram.anchor).length +
        ' standalone).',
      '',
      '| Source | Owning document/context | Section | Diagram type |',
      '| --- | --- | --- | --- |',
      ...rows,
      '',
    ].join('\n'),
  )
}

function readSources(root: string) {
  const paths = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      cwd: root,
      encoding: 'utf8',
    },
  ).split('\0')
  const files = new Map<string, string>()
  for (const path of paths) {
    if (path === catalogPath || !/\.(?:md|mmd)$/.test(path)) continue
    const file = resolve(root, path)
    if (existsSync(file)) files.set(path, readFileSync(file, 'utf8'))
  }
  return files
}

/** Validate the direct import view only. Runtime flows have different edges. */
export function checkContextImports(markdown: string, valueImports: ReadonlyMap<string, boolean>) {
  const location = 'docs/development/architecture.md'
  const views = scanDiagramDocument(location, markdown).diagrams.filter(
    (d) => d.anchor === 'diagram-08',
  )
  assert.equal(views.length, 1, location + ' needs one direct Context import view')
  const [header, ...lines] = views[0].code.trim().split(/\r?\n/)
  assert.equal(header.trim(), 'flowchart TD')
  const observed = lines
    .filter((line) => line.trim())
    .map((line) => {
      const edge = /^([A-Za-z]+)\s+(-->|-\.->)(?:\|[^|]+\|)?\s+([A-Za-z]+)$/.exec(line.trim())
      assert(edge, 'Expected one Context import per line: ' + line)
      return [edge[1].toLowerCase() + ' -> ' + edge[3].toLowerCase(), edge[2] === '-->'] as const
    })
  const pairs = new Map(observed)
  assert.equal(pairs.size, observed.length, location + '#diagram-08 repeats an import')
  assert.deepEqual(pairs, valueImports, location + '#diagram-08 differs from direct imports')
}

/** Read-only in architecture verification. A stale index fails instead of granting authority to a copy. */
export function checkDiagramCatalog(
  root: string,
  directories: ReadonlyArray<string> = overviewDirectories,
) {
  const expected = renderDiagramCatalog(readSources(root), directories)
  assert.ok(
    existsSync(resolve(root, catalogPath)),
    'Missing diagram catalog: run pnpm docs:diagrams',
  )
  assert.ok(
    readFileSync(resolve(root, catalogPath), 'utf8') === expected,
    'Stale diagram catalog: run pnpm docs:diagrams',
  )
}

if (import.meta.main) {
  assert.equal(process.argv.length, 2, 'Usage: pnpm docs:diagrams')
  const root = process.cwd()
  const content = renderDiagramCatalog(readSources(root), overviewDirectories)
  writeFileSync(resolve(root, catalogPath), content)
  console.log('Updated ' + catalogPath)
}
