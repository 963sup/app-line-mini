import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, posix, resolve } from 'node:path'
import { parseMarkdown } from '@tanstack/markdown'
import type { BlockNode, InlineNode } from '@tanstack/markdown'

// Markdown 的預設 id 會移除中文。依專案使用的 GitHub 標題格式保留 Unicode 文字及重名序號。
function indexMarkdown(content: string) {
  const anchors = new Set<string>()
  const customAnchors = new Set<string>()
  const links: Array<string> = []
  function visit(node: BlockNode | InlineNode): string {
    // 預設解析器將 HTML 保留為文字。只從正文辨認錨點，不讓程式碼範例或自訂名稱影響標題編號。
    if (node.type === 'text') {
      for (const match of node.value.matchAll(
        /<a(?:\s+[^>]*?)?\s+(?:name|id)\s*=\s*(["'])([^"']+)\1[^>]*>/gi,
      ))
        customAnchors.add(match[2])
    }
    if (node.type === 'link') links.push(node.href)
    if (node.type === 'image') links.push(node.src)
    if (node.type === 'list' || node.type === 'footnotes')
      for (const item of node.items) item.children.forEach(visit)
    if (node.type === 'table')
      for (const row of [node.header, ...node.rows])
        for (const cell of row) cell.children.forEach(visit)
    if (!('children' in node))
      return node.type === 'text' || node.type === 'inlineCode' ? node.value : ''
    const text = node.children.map(visit).join('')
    if (node.type === 'heading') {
      const base = text
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '')
        .replaceAll(' ', '-')
      let id = base
      for (let i = 1; anchors.has(id); i++) id = base + '-' + i
      anchors.add(id)
    }
    return text
  }
  parseMarkdown(content).children.forEach(visit)
  for (const anchor of customAnchors) anchors.add(anchor)
  return { anchors, links }
}

function checkLinks(
  targets: Set<string>,
  docs: Map<string, ReturnType<typeof indexMarkdown>>,
  instructions: Array<string>,
) {
  const graph = new Map<string, Set<string>>()
  for (const [path, { links }] of docs) {
    const edges = new Set<string>()
    graph.set(path, edges)
    for (const href of links) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue
      const [url, hash] = href.split('#')
      const file = decodeURIComponent(url.split('?')[0])
      // GitHub 的單斜線從儲存庫根目錄起算，Git 路徑沒有尾斜線。
      const target = file
        ? posix.join(file.startsWith('/') ? '.' : posix.dirname(path), file).replace(/\/$/, '')
        : path
      assert.ok(targets.has(target), path + ' 引用不存在的路徑：' + href)
      if (hash && docs.has(target))
        assert.ok(
          docs.get(target)?.anchors.has(decodeURIComponent(hash)),
          path + ' 引用不存在的標題：' + href,
        )
      if (target !== path && docs.has(target)) edges.add(target)
    }
  }
  // 僅禁止回到指令檔的跨文件循環。一般 README 可互相導覽。
  for (const start of instructions) {
    const paths = new Map([[start, [start]]])
    for (const [path, chain] of paths) {
      for (const next of graph.get(path) ?? []) {
        if (next === start) assert.fail('指令循環：' + [...chain, next].join(' → '))
        if (!paths.has(next)) paths.set(next, [...chain, next])
      }
    }
  }
  return graph
}

/** 核對全部 Markdown 的本地引用及 Markdown 標題，禁止跨文件指令循環。指令鏈預算為 32 KiB，不含個人設定。 */
export function checkInstructionChains(
  directoryPath: string,
  required: ReadonlyArray<string> = [],
) {
  const root = resolve(directoryPath)
  const names = ['AGENTS.override.md', 'AGENTS.md']
  const paths = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8' },
  )
  const targets = new Set(['.'])
  const docs = new Map<string, ReturnType<typeof indexMarkdown>>()
  const instructions: Array<string> = []
  const bodies = new Map<string, string>()
  const byDirectory = new Map<string, Map<string, number>>()
  for (const path of paths.split('\0').filter(Boolean)) {
    const file = resolve(root, path)
    if (!existsSync(file)) continue // 已從工作樹移除，但索引尚未更新。
    // 保留尚未暫存的新檔；忽略檔與空目錄不構成可交付的引用目標。
    targets.add(path)
    for (let parent = posix.dirname(path); !targets.has(parent); parent = posix.dirname(parent))
      targets.add(parent)
    if (!path.endsWith('.md')) continue
    const bytes = readFileSync(file)
    const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    docs.set(path, indexMarkdown(content))
    if (!names.includes(basename(path))) continue
    instructions.push(path)
    bodies.set(path, content)
    const directory = dirname(file)
    const candidates = byDirectory.get(directory) ?? new Map<string, number>()
    candidates.set(basename(file), content.trim() ? bytes.length : 0)
    byDirectory.set(directory, candidates)
  }
  const graph = checkLinks(targets, docs, instructions)
  for (const directory of [
    root,
    resolve(root, 'src'),
    ...required.map((dir) => resolve(root, dir)),
  ]) {
    const candidates = byDirectory.get(directory)
    assert.ok(candidates && candidates.get('AGENTS.md'), directory + ' 缺少非空的 AGENTS.md')
  }
  for (const [path, content] of bodies) {
    if (basename(path) !== 'AGENTS.override.md') continue
    assert.ok(content.trim(), path + ' 空白 override 遮蔽必要指引')
    assert.match(
      content,
      /(?:移除條件|removal condition)[^\r\n]*[\p{L}\p{N}]/iu,
      path + ' 必須說明移除條件',
    )
    const local = posix.join(posix.dirname(path), 'AGENTS.md')
    if (docs.has(local)) assert.ok(graph.get(path)?.has(local), path + ' 必須連結同層 ' + local)
  }
  // Compare only effective, identical obligations along a single path.
  // Siblings may have the same acceptance case without sharing an owner.
  const obligations = new Map<string, Array<string>>()
  for (const [path, body] of bodies) {
    const rules = body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^- \*\*MUST(?: NOT)?\*\* .+/.test(line))
    if (required.length && basename(path) === 'AGENTS.md')
      assert.ok(rules.length, path + ' 缺少明確 MUST 或 MUST NOT')
    obligations.set(resolve(root, path), rules)
  }
  for (const directory of byDirectory.keys()) {
    const inherited = new Map<string, string>()
    let bytes = 0
    for (let current = directory; ; current = dirname(current)) {
      const candidates = byDirectory.get(current)
      const size = candidates?.get('AGENTS.override.md') ?? candidates?.get('AGENTS.md')
      if (candidates) {
        const file = resolve(
          current,
          candidates.has('AGENTS.override.md') ? 'AGENTS.override.md' : 'AGENTS.md',
        )
        for (const rule of obligations.get(file) ?? []) {
          const previous = inherited.get(rule)
          assert.ok(!previous, file + ' 與 ' + previous + ' 重複規則：' + rule)
          inherited.set(rule, file)
        }
      }
      if (size) bytes += size + (bytes ? 2 : 0)
      if (current === root) break
    }
    assert.ok(bytes <= 32 * 1024, directory + ' 指令鏈超過 32 KiB：' + bytes)
  }
}
