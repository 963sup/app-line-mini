import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { parseMarkdown } from '@tanstack/markdown'
import type { BlockNode, InlineNode } from '@tanstack/markdown'
import { activeOwners, layerRoot } from '../operation/operation-context-path.tool.ts'
import { checkDiagramCatalog } from '../verify/verify-diagram-catalog.tool.ts'

function label(n: BlockNode | InlineNode): string {
  if (n.type === 'text' || n.type === 'inlineCode') return n.value
  return 'children' in n ? n.children.map(label).join('') : ''
}
export function inventory(text: string) {
  const ids = new Set<string>(),
    links = new Set<string>(),
    headings = new Set<string>()
  const errors: Array<string> = []
  function visit(n: BlockNode | InlineNode) {
    if (n.type === 'heading') {
      const stem = label(n)
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
        .replaceAll(' ', '-')
      let id = stem
      for (let i = 1; headings.has(id); i++) id = stem + '-' + i
      headings.add(id)
    }
    if (
      n.type === 'inlineCode' &&
      /^(?:src|scripts|tests|mocks)\/[\w./-]+\.(?:tsx?|md|json)$/.test(n.value)
    )
      links.add('/' + n.value)
    if (n.type === 'link') links.add(n.href)
    if (n.type === 'image') links.add(n.src)
    if (n.type === 'text')
      for (const m of n.value.matchAll(/<a\s+(?:name|id)=["']([^"']+)["']/gi)) {
        if (ids.has(m[1])) errors.push('duplicate anchor ' + m[1])
        ids.add(m[1])
      }
    if (n.type === 'list' || n.type === 'footnotes')
      for (const item of n.items) item.children.forEach(visit)
    if (n.type === 'table')
      for (const row of [n.header, ...n.rows]) for (const cell of row) cell.children.forEach(visit)
    if ('children' in n) n.children.forEach(visit)
  }
  parseMarkdown(text).children.forEach(visit)
  return { anchors: new Set([...ids, ...headings]), links, errors }
}
export function verifyLinks(
  files: Map<string, string>,
  tracked: Set<string>,
  oracles = new Map<string, string>(),
) {
  const docs = new Map([...files].map(([p, s]) => [p, inventory(s)]))
  const errors: Array<string> = []
  const edges = new Map<string, Set<string>>()
  for (const [source, body] of oracles) {
    for (const match of body.matchAll(/docs\/domain\/[\w.-]+\.md(?:#[\w-]+)?/g)) {
      const [path, id] = match[0].split('#')
      if (!docs.has(path) || (id && !docs.get(path)?.anchors.has(id)))
        errors.push(source + ' stale decision ' + match[0])
    }
  }
  for (const [file, doc] of docs) {
    const targets = new Set<string>()
    edges.set(file, targets)
    for (const e of doc.errors) errors.push(file + ' ' + e)
    for (const href of doc.links) {
      if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue
      let url: string
      try {
        url = decodeURIComponent(href)
      } catch {
        errors.push(file + ' invalid URL ' + href)
        continue
      }
      const [part, frag] = url.split('#')
      const path = part.split('?')[0]
      const target = path
        ? posix.join(path.startsWith('/') ? '.' : posix.dirname(file), path)
        : file
      if (docs.has(target)) targets.add(target)
      if (
        !tracked.has(target) &&
        ![...tracked].some((p) => p.startsWith(target.replace(/\/$/, '') + '/'))
      )
        errors.push(file + ' missing ' + href)
      else if (frag && docs.has(target) && !docs.get(target)?.anchors.has(frag))
        errors.push(file + ' fragment ' + href)
    }
  }
  const reachable = new Set(
    [...files.keys()].filter(
      (file) =>
        file === 'README.md' ||
        ['AGENTS.md', 'SKILL.md', 'CLAUDE.md'].includes(posix.basename(file)),
    ),
  )
  for (const file of reachable) for (const target of edges.get(file) ?? []) reachable.add(target)
  return { errors, reachable, edges }
}
export function domainIndex() {
  return [
    '# 業務決策索引',
    '',
    '每列對應一個已啟用的模組。模型說明語意與責任，驗收文件說明成功、拒絕與重送條件。',
    '',
    '[模組狀態](../../src/contexts/strategy.json) · [集合歸屬](../../src/contexts/collections.json) · [驗證清冊](../oracles/README.md)',
    '',
    '| 領域 | 模組 | 業務知識 |',
    '| --- | --- | --- |',
    ...activeOwners.map((owner) => {
      const area = layerRoot(owner).split('/').at(-1)
      return (
        '| [' +
        area +
        '](../../src/contexts/' +
        area +
        '/README.md) | ' +
        owner +
        ' | [模型](' +
        owner +
        '.model.md) · [不變量與驗收](' +
        owner +
        '.invariants.md) |'
      )
    }),
    '',
  ].join('\n')
}
export function auditDocs(
  files: Map<string, string>,
  tracked: Set<string>,
  oracles = new Map<string, string>(),
) {
  const { errors, reachable, edges } = verifyLinks(files, tracked, oracles)
  const lineHub = 'docs/design/line/README.md'
  const lineDocuments = new Set([
    'docs/design/line/USER_GUIDE.md',
    'docs/design/line/DM_GUIDE.md',
    'docs/design/line/GROUP_GUIDE.md',
    'docs/design/line/RICH_MENU.md',
    'docs/design/line/SPEC.md',
    'docs/design/line/DESIGN.md',
    'docs/design/line/ARCHITECTURE.md',
    'docs/design/line/SECURITY.md',
    'docs/design/line/TESTING.md',
    'docs/design/line/RFC.md',
  ])
  for (const guide of lineDocuments)
    if (!edges.get(lineHub)?.has(guide)) errors.push(lineHub + ' must link ' + guide)
  const required = new Set(['docs/domain/README.md', lineHub, ...lineDocuments])
  const allowed = new Set(
    [
      'AGENTS.md',
      'ARCHITECTURE.md',
      'INVARIANTS.md',
      'README.md',
      'domain-map.md',
      'responsibility-transfer.md',
    ].map((name) => 'src/contexts/' + name),
  )
  for (const owner of activeOwners) {
    for (const role of ['model', 'invariants'])
      required.add('docs/domain/' + owner + '.' + role + '.md')
    for (const name of ['README', 'AGENTS']) allowed.add(layerRoot(owner) + '/' + name + '.md')
  }
  if (files.get('docs/domain/README.md') !== domainIndex()) errors.push('Run pnpm docs:domain')
  for (const file of required) if (!files.has(file)) errors.push('missing ' + file)
  const seen = new Map<string, string>()
  for (const [file, body] of files) {
    const name = posix.basename(file)
    if (file.startsWith('src/contexts/') && !allowed.has(file))
      errors.push('retired context path ' + file)
    if (file.startsWith('docs/domain/') && !required.has(file))
      errors.push('unexpected authority ' + file)
    if (
      !lineDocuments.has(file) &&
      !/^(?:[a-z0-9]+(?:[.-][a-z0-9]+)*|AGENTS|README|ARCHITECTURE|TODO|PLAN|SPEC|DESIGN|PRD|GLOSSARY|INVARIANTS|TRACEABILITY|COMPONENTS|CLAUDE|SKILL)\.md$/.test(
        name,
      ) &&
      !/^\.agents\/skills\/.+\/(?:API_REFERENCE|CALLOUTS|EMBEDS|PROPERTIES)\.md$/.test(file)
    )
      errors.push('invalid name ' + file)
    if (['PLAN.md', 'TODO.md', 'DESIGN.md', 'docs/design/line/rich-menu.md'].includes(file))
      errors.push('retired governance document ' + file)
    if (!reachable.has(file)) errors.push('orphan ' + file)
    if (/github\.com\/963sup\/app-line-mini\/blob\/[a-f\d]{40}\/tests\//i.test(body))
      errors.push('archived test reference ' + file)
    if (file.startsWith('docs/') || file.startsWith('src/')) {
      for (const [path] of body.matchAll(
        /(?<![\w./-])(?:src|docs|scripts|mocks|tests)\/[\w./-]+\.(?:md|tsx?|json)\b/g,
      )) {
        if (!tracked.has(path)) errors.push(file + ' stale source ' + path)
      }
    }
    const key = body.replace(/\s+/g, ' ').trim()
    if (!key) errors.push('empty ' + file)
    if (seen.has(key)) errors.push('duplicate ' + file + ' and ' + seen.get(key))
    seen.set(key, file)
  }
  return errors
}

if (import.meta.main && process.argv.includes('--write')) {
  writeFileSync('docs/domain/README.md', domainIndex())
} else if (import.meta.main) {
  const paths = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter((p) => p && existsSync(p) && statSync(p).isFile())
  const files = new Map(
    paths.filter((p) => /\.(?:md|markdown)$/i.test(p)).map((p) => [p, readFileSync(p, 'utf8')]),
  )
  const oracles = new Map(
    paths
      .filter((p) => p.startsWith('tests/oracles/') && p.endsWith('.oracle.test.ts'))
      .map((p) => [p, readFileSync(p, 'utf8')]),
  )
  const errors = auditDocs(files, new Set(paths), oracles)
  for (const error of errors) console.log(error)
  console.log(
    files.size,
    'Markdown files,',
    oracles.size,
    'Oracle sources,',
    errors.length,
    'errors',
  )
  checkDiagramCatalog(process.cwd())
  if (errors.length) process.exitCode = 1
}
