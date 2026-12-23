import { formatMarkdown } from '../verify/verify-markdown.tool.ts'
import { expandPath } from '../operation/operation-dispatch.tool.ts'
import { readApiRoutes } from '../operation/operation-contracts.tool.ts'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { parseMarkdown } from '@tanstack/markdown'
import type { BlockNode, InlineNode } from '@tanstack/markdown'
import { activeOwners, layerRoot } from '../operation/operation-context-path.tool.ts'
import { references } from '../verify/verify-oracle-catalog.tool.ts'
import { checkDiagramCatalog } from '../verify/verify-diagram-catalog.tool.ts'

function label(n: BlockNode | InlineNode): string {
  if (n.type === 'text' || n.type === 'inlineCode') return n.value
  return 'children' in n ? n.children.map(label).join('') : ''
}
export function inventory(text: string) {
  const mentions = new Set<string>()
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
      mentions.add('/' + n.value)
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
  return { anchors: new Set([...ids, ...headings]), links, mentions, errors }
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
    for (const href of new Set([...doc.links, ...doc.mentions])) {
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
      if (doc.links.has(href) && docs.has(target)) targets.add(target)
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
        ['AGENTS.md', 'AGENTS.override.md', 'SKILL.md', 'CLAUDE.md'].includes(posix.basename(file)),
    ),
  )
  for (const file of reachable) for (const target of edges.get(file) ?? []) reachable.add(target)
  return { errors, reachable, edges }
}
export function domainIndex() {
  return formatMarkdown(
    'docs/domain/README.md',
    [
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
    ].join('\n'),
  )
}
export function auditDocs(
  files: Map<string, string>,
  tracked: Set<string>,
  oracles = new Map<string, string>(),
  graph = verifyLinks(files, tracked, oracles),
) {
  const { errors, reachable, edges } = graph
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
      'operations/ARCHITECTURE.md',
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
    if (
      file.startsWith('src/contexts/') &&
      !allowed.has(file.replace(/AGENTS\.override\.md$/, 'AGENTS.md'))
    )
      errors.push('retired context path ' + file)
    if (file.startsWith('docs/domain/') && !required.has(file))
      errors.push('unexpected authority ' + file)
    if (
      !lineDocuments.has(file) &&
      !/^(?:[a-z0-9]+(?:[.-][a-z0-9]+)*|AGENTS(?:\.override)?|README|ARCHITECTURE|TODO|PLAN|SPEC|DESIGN|PRD|GLOSSARY|INVARIANTS|TRACEABILITY|COMPONENTS|CLAUDE|SKILL)\.md$/.test(
        name,
      )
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

const agent = /(^|\/)AGENTS(?:\.override)?\.md$/
export function level(file: string) {
  const dir = posix.dirname(file)
  if (dir === '.') return 1
  if (!dir.includes('/')) return 2
  if (/^src\/(?:contexts|core|bootstrap|interfaces|infrastructure|environments)$/.test(dir))
    return 3
  if (
    activeOwners.some((owner) => layerRoot(owner) === dir) ||
    /^(?:scripts|docs|tests)\/[^/]+$|^src\/(?:interfaces|infrastructure)\/[^/]+$/.test(dir)
  )
    return 4
  return 5
}

function mountedMethods() {
  const methods = new Map<string, Set<string>>()
  for (const route of readApiRoutes())
    for (const path of expandPath(route.path)) {
      const verbs = methods.get(path) ?? new Set<string>()
      for (const handler of route.handlers.properties)
        verbs.add(String(handler.key?.name ?? handler.key?.value))
      methods.set(path, verbs)
    }
  return methods
}

export function governance(
  files: Map<string, string>,
  edges: Map<string, Set<string>>,
  commands: Set<string>,
  methods: ReadonlyMap<string, ReadonlySet<string>>,
  laws: Set<string>,
) {
  const errors: Array<string> = [],
    review: Array<string> = []
  const paragraphs = new Map<string, Set<string>>()
  const rules = new Map<string, Map<string, string>>()
  const owners = new Map<string, string>()
  const overview = /(^|\/)README\.md$/
  const ancestor = (parent: string, child: string) =>
    posix.dirname(parent) !== posix.dirname(child) &&
    (posix.dirname(parent) === '.' || child.startsWith(posix.dirname(parent) + '/'))
  for (const [file, body] of files) {
    const targets = edges.get(file) ?? new Set<string>()
    const local = new Map<string, string>()
    if (agent.test(file)) rules.set(file, local)
    const override = file.endsWith('AGENTS.override.md')
    if (override) {
      const displaced = posix.join(posix.dirname(file), 'AGENTS.md')
      if (
        !body.trim() ||
        !files.has(displaced) ||
        !targets.has(displaced) ||
        !/(migration|遷移)/i.test(body) ||
        !/(remove when|removal condition|expires? when|移除條件|刪除條件)/i.test(body)
      )
        errors.push('override ' + file)
    }
    for (const target of targets) {
      if (target === file) continue
      if (agent.test(file) && agent.test(target) && ancestor(target, file))
        errors.push('inheritance-link ' + file + ' -> ' + target)
      if (overview.test(file) && overview.test(target) && ancestor(target, file))
        review.push('backlink ' + file + ' -> ' + target)
    }
    const domain = /^docs\/domain\/([\w-]+)\.(model|invariants)\.md$/.exec(file)
    if (domain) {
      const [, owner, kind] = domain
      if (!activeOwners.includes(owner)) errors.push('owner ' + file)
      const sibling = 'docs/domain/' + owner + (kind === 'model' ? '.invariants.md' : '.model.md')
      if (!targets.has(sibling)) review.push('authority-link ' + file + ' -> ' + sibling)
      if (kind === 'invariants' && !/(\*\*MUST|<a id="ports")/.test(body))
        review.push('invariant-source ' + file)
    }
    for (const match of body.matchAll(/^Authority:\s*([a-zA-Z0-9._/-]+)\s*$/gm)) {
      const key = match[1],
        previous = owners.get(key)
      if (previous && previous !== file)
        errors.push('authority-conflict ' + file + ' ' + key + ' ' + previous)
      owners.set(key, file)
    }
    for (const [, id] of body.matchAll(/(?:^|\s)Law ID:\s*([\w-]+)/g))
      if (!laws.has(id)) errors.push('unknown-law ' + file + ' ' + id)
    for (const [, method, url] of body.matchAll(
      /\b(GET|POST|PATCH|PUT|DELETE|HEAD) (\/(?:api\/)?repos\/[\w$./{}-]+)/g,
    )) {
      for (const path of expandPath(url)) {
        const verbs = methods.get(path)
        if (!verbs)
          (url.startsWith('/api/') ? errors : review).push(
            'api-path ' + file + ' ' + method + ' ' + path,
          )
        else if (!verbs.has(method)) errors.push('api-method ' + file + ' ' + method + ' ' + path)
      }
    }
    for (const [, name] of body.matchAll(
      /(?:^\s*|`|\$ |&& )pnpm (?:run |(?=[\w-]+:))([a-z][\w:-]*[\w-])\b/gm,
    ))
      if (!commands.has(name)) errors.push('script ' + file + ' ' + name)
    for (const [, source, start, end] of body.matchAll(
      /\]\(([^)\s]+\.tsx?)#L(\d+)(?:-L?(\d+))?\)/g,
    )) {
      if (source.includes('://')) continue
      const path = posix.join(source.startsWith('/') ? '.' : posix.dirname(file), source)
      if (
        !path.startsWith('../') &&
        existsSync(path) &&
        (+start < 1 ||
          +(end || start) < +start ||
          +(end || start) > readFileSync(path, 'utf8').trimEnd().split('\n').length)
      )
        errors.push('source-line ' + file + ' ' + source + '#L' + start)
    }
    function visit(n: BlockNode, inList = false) {
      if (n.type === 'list') {
        for (const item of n.items) for (const child of item.children) visit(child, true)
        return
      }
      if (n.type === 'paragraph') {
        const text = label(n).replace(/\s+/g, ' ').trim()
        if (text.length >= 80) {
          const group = paragraphs.get(text) ?? new Set<string>()
          group.add(file)
          paragraphs.set(text, group)
        }
        if (!agent.test(file)) return
        const ruleId = /^([A-Z]+-\d+)\s+/.exec(text)?.[1]
        const first = n.children.at(ruleId ? 2 : 0)
        if (ruleId) {
          const home = owners.get(ruleId)
          if (home) errors.push('rule-owner ' + file + ' ' + ruleId + ' ' + home)
          owners.set(ruleId, file)
        }
        const keyword = first?.type === 'strong' ? label(first) : ''
        const marker =
          /^(MUST(?: NOT)?|SHALL(?: NOT)?|SHOULD(?: NOT)?|MAY|REQUIRED|(?:NOT )?RECOMMENDED|OPTIONAL)$/
        const count = n.children.filter(
          (child) => child.type === 'strong' && marker.test(label(child)),
        ).length
        const plain = n.children
          .filter((c) => c.type === 'text')
          .map(label)
          .join(' ')
        if (
          !inList ||
          !marker.test(keyword) ||
          count !== 1 ||
          /\b(?:MUST|SHALL|MAY|SHOULD|REQUIRED|OPTIONAL|RECOMMENDED)\b/.test(plain)
        ) {
          if (count || /^(?:MUST|SHALL|REQUIRED|SHOULD|MAY|OPTIONAL|RECOMMENDED)\b/.test(text))
            errors.push('bcp14 ' + file + ' ' + text.slice(0, 85))
          else if (inList || /\b(?:must|should|shall)\b|必須|禁止/.test(text))
            review.push('unmarked ' + file + ' ' + text.slice(0, 85))
          return
        }
        const key = text
          .slice(keyword.length + (ruleId ? ruleId.length + 1 : 0))
          .trim()
          .replace(/[.。]$/, '')
        if (!key) errors.push('empty-rule ' + file)
        if (local.has(key))
          errors.push(
            (local.get(key) === keyword ? 'duplicate-rule ' : 'conflict ') + file + ' ' + key,
          )
        local.set(key, keyword)
      } else if (n.type === 'blockquote') for (const child of n.children) visit(child, inList)
    }
    for (const node of parseMarkdown(body).children) visit(node)
  }
  for (const [file, local] of rules) {
    const parents = [...rules.keys()].filter((p) => ancestor(p, file))
    for (const parent of parents) {
      if (level(parent) > level(file)) errors.push('scope ' + file + ' ' + parent)
      for (const [key, strength] of local) {
        const inherited = rules.get(parent)?.get(key)
        if (inherited)
          errors.push(
            (inherited === strength ? 'duplicate-rule ' : 'strength-conflict ') +
              file +
              ' L' +
              level(file) +
              ' ' +
              parent +
              ' ' +
              inherited +
              ' -> ' +
              strength +
              ' ' +
              key,
          )
      }
    }
    if (level(file) > 1 && !parents.length) errors.push('missing-parent ' + file)
  }
  for (const [text, group] of paragraphs)
    if (group.size > 1) review.push('paragraph ' + [...group].join(',') + ' ' + text.slice(0, 90))
  // One result per strongly connected component. Ignore same-page anchor navigation.
  function components(graphEdges: Map<string, Set<string>>, navigation: boolean) {
    const visited = new Set<string>(),
      order: Array<string> = [],
      reverse = new Map<string, Set<string>>()
    function walk(file: string, graph: Map<string, Set<string>>, out: Array<string>) {
      if (visited.has(file)) return
      visited.add(file)
      for (const next of graph.get(file) ?? []) walk(next, graph, out)
      out.push(file)
    }
    for (const [file, targets] of graphEdges) {
      walk(file, graphEdges, order)
      for (const target of targets) {
        const incoming = reverse.get(target) ?? new Set<string>()
        incoming.add(file)
        reverse.set(target, incoming)
      }
    }
    visited.clear()
    for (const file of order.reverse()) {
      const group: Array<string> = []
      walk(file, reverse, group)
      if (group.length > 1)
        (navigation || group.some((p) => agent.test(p)) ? errors : review).push(
          (navigation ? 'overview-cycle ' : 'cycle ') + group.sort().join(','),
        )
    }
  }
  components(edges, false)
  const nav = new Map<string, Set<string>>()
  for (const [path, targets] of edges)
    if (overview.test(path)) nav.set(path, new Set([...targets].filter((t) => overview.test(t))))
  components(nav, true)
  return { errors: [...new Set(errors)], review: [...new Set(review)] }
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
    // Upstream skill manuals have their own navigation and formatting conventions.
    paths
      .filter((p) => !p.startsWith('.agents/skills/') && /\.(?:md|markdown)$/i.test(p))
      .map((p) => [p, readFileSync(p, 'utf8')]),
  )
  const oracles = new Map(
    paths
      .filter((p) => p.startsWith('tests/oracles/') && p.endsWith('.oracle.test.ts'))
      .map((p) => [p, readFileSync(p, 'utf8')]),
  )
  const tracked = new Set(paths)
  const graph = verifyLinks(files, tracked, oracles)
  const errors = auditDocs(files, tracked, oracles, graph)
  const commands = new Set(Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).scripts))
  const invariants: Array<[string, string, string, Array<string>]> = JSON.parse(
    readFileSync('scripts/verify/invariants.json', 'utf8'),
  )
  const laws = new Set(invariants.flatMap((row) => row[3]))
  const findings = governance(files, graph.edges, commands, mountedMethods(), laws)
  try {
    const { registry } = references()
    for (const id of laws) if (!registry.has(id)) errors.push('uncatalogued ' + id)
  } catch (error) {
    console.error(error)
    errors.push('failed check:oracle-docs')
  }
  for (const [key, scope] of invariants) {
    const owner = scope.split('/')[0]
    if (!files.has('docs/domain/' + owner + '.invariants.md'))
      findings.review.push('invariant-owner ' + key + ' ' + scope)
  }
  for (const item of findings.review) console.log('REVIEW', item)
  errors.push(...findings.errors)
  for (const [bin, ...args] of [
    ['oxfmt', '--check', '--', ...files.keys()],
    ['markdownlint-cli2', '--no-globs', ...files.keys()],
    ['pnpm', 'check:api-docs'],
  ]) {
    const result = spawnSync(bin, args, { stdio: 'inherit' })
    if (result.error) console.error(result.error)
    if (result.status !== 0) errors.push('failed ' + bin + ' ' + args[0] + ' ' + result.status)
  }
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
