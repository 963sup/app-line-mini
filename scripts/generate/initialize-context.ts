import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { assertSafeTarget, writeScaffoldFiles } from './scaffold-files.ts'

/** Resolve every source and check every destination before the caller creates its first file. */
export function planContext(name?: string) {
  const files = new Map<string, Buffer>()
  function add(target: string, source: string, contextTitle?: string) {
    assertSafeTarget(target)
    if (existsSync(target)) return
    const content = readFileSync(new URL(source, import.meta.url))
    files.set(
      target,
      contextTitle
        ? Buffer.from(content.toString().replace('〈上下文業務名稱〉', contextTitle))
        : content,
    )
  }
  if (name !== undefined) {
    assert.match(name, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, '請提供 kebab-case 上下文名稱')
    for (const file of ['CONTEXT.md', 'language.md', 'AGENTS.md']) {
      add('src/contexts/' + name + '/' + file, './templates/context/' + file, name)
    }
  }
  add('src/contexts/AGENTS.md', './templates/AGENTS.md')
  const architecture = 'docs/architecture/'
  for (const worksheet of [
    'strategy.md',
    'subdomains.md',
    'context-map.md',
    'decisions/README.md',
  ]) {
    add(architecture + worksheet, './templates/documents/' + worksheet)
  }
  const workflow = readFileSync(
    new URL('../../' + architecture + 'context-rules.md', import.meta.url),
    'utf8',
  )
  const diagrams = [...workflow.matchAll(/\]\(([a-z0-9-]+\.png)\)/g)].map((match) => match[1])
  for (const file of [
    'requirement-keywords.md',
    'context-rules.md',
    'strategic-design.md',
    ...diagrams,
  ]) {
    add(architecture + file, '../../' + architecture + file)
  }
  return files
}

export function initializeContext(name: string) {
  writeScaffoldFiles(planContext(name), 'preserve')
}

export function initStrategy() {
  writeScaffoldFiles(planContext(), 'preserve')
}
