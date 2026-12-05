import { verifyFeatures } from './contracts.ts'
import { checkDecision } from './check-decision.ts'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { run, runTogether } from '../run-command.ts'

function git(...args: string[]) {
  const result = spawnSync('git', args, { encoding: 'utf8' })
  return result.status === 0 ? result.stdout : null
}
function files(dir: string) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative('.', resolve(entry.parentPath, entry.name)))
    .sort()
}

function changedPaths() {
  const ref = process.env.VERIFY_BASE || '@{upstream}'
  const base = git('merge-base', 'HEAD', ref)?.trim()
  if (!base) return null
  const changes = git('diff', '--name-only', '--no-renames', '-z', base, '--')
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z')
  if (changes === null || untracked === null) return null
  return [...new Set((changes + untracked).split('\0').filter(Boolean))]
}

const docs = files('docs').filter((path) => path.endsWith('.md'))
const trackedTests = [...files('src'), ...files('tests')].filter((p) =>
  /\.test\.(?:ts|mjs|js)$/.test(p),
)

function checkRuleFormat(path: string, content: string) {
  const guide = path === 'AGENTS.md' || path.endsWith('/AGENTS.md')
  const guideRules = new Map<string, number>()
  let ruleDepth = 0
  let managed = false
  let fence = ''
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (delimiter?.[1].startsWith(fence) && !delimiter[2].trim()) fence = ''
      continue
    }
    if (path === 'AGENTS.md' && line === '<!-- intent-skills:start -->') managed = true
    if (managed) {
      if (line === '<!-- intent-skills:end -->') managed = false
      continue
    }
    if (delimiter) {
      fence = delimiter[1]
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*$/)
    if (heading) {
      const depth = heading[1].length
      if (depth <= ruleDepth) ruleDepth = 0
      if (!ruleDepth && heading[2].endsWith('規則')) ruleDepth = depth
    }
    const markers = [
      ...line.matchAll(
        /\*\*(?:MUST(?: NOT)?|SHOULD(?: NOT)?|MAY|REQUIRED|SHALL(?: NOT)?|(?:NOT )?RECOMMENDED|OPTIONAL)\*\*/g,
      ),
    ]
    const listItem = /^\s*(?:[-+*]|\d+[.)])\s+/.test(line)
    if (markers.length === 0 && !((guide || ruleDepth > 0) && listItem)) continue
    assert.ok(
      markers.length === 1 && /^- \*\*(?:MUST(?: NOT)?|SHOULD(?: NOT)?|MAY)\*\* \S/.test(line),
      `${path}:${index + 1} 規則須以單一 MUST、MUST NOT、SHOULD、SHOULD NOT 或 MAY 標記開頭`,
    )
    if (guide) {
      const rule = line.slice(line.indexOf('** ', 4) + 3).trim()
      assert.ok(!guideRules.has(rule), `${path}:${index + 1} 重複規則`)
      guideRules.set(rule, index + 1)
    }
  }
  if (guide) {
    assert.ok(guideRules.size, path + ' 應記錄本層規則，繼承由目錄決定')
    return guideRules
  }
}

function checkDocumentation() {
  const markdown = git(
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    '*.md',
    '*.mdx',
  )
  assert.ok(markdown !== null, '無法從 Git 讀取儲存庫的 Markdown 檔案')
  const guides = new Map<string, Map<string, number>>()
  for (const path of new Set(markdown.split('\0').filter(existsSync))) {
    const content = readFileSync(path, 'utf8')
    const rules = checkRuleFormat(path, content)
    if (rules) guides.set(resolve(path), rules)
    // Template links are also checked at their generated paths by the scaffold tests.
    if (path.startsWith('scripts/generate/templates/')) continue
    for (const [, link] of content.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      if (/^(?:[a-z]+:|#)/i.test(link)) continue
      assert.ok(existsSync(resolve(dirname(path), link.split('#')[0])), path + ' → ' + link)
    }
  }
  const rootGuide = resolve('AGENTS.md')
  for (const [path, rules] of guides) {
    if (path === rootGuide) continue
    for (
      let inheritedPath = resolve(dirname(path), '../AGENTS.md');
      ;
      inheritedPath = resolve(dirname(inheritedPath), '../AGENTS.md')
    ) {
      const inherited = guides.get(inheritedPath)
      for (const [rule, line] of rules)
        assert.ok(
          !inherited?.has(rule),
          `${relative('.', path)}:${line} 重述 ${relative('.', inheritedPath)}:${inherited?.get(rule)}`,
        )
      if (inheritedPath === rootGuide) break
    }
  }
}

function checkContracts() {
  const catalog = verifyFeatures()
  const linkedTests = new Set<string>()
  for (const path of docs.filter(
    (p) => /^docs\/features\/[^/]+\.md$/.test(p) && !p.endsWith('/feature-contract.md'),
  )) {
    const content = readFileSync(path, 'utf8')
    const status = content.match(/^- 狀態：(提案|已實作)$/m)?.[1]
    assert.ok(status, path + ' 缺少有效狀態')
    if (status === '提案') continue
    checkDecision(path, content)
    const decision = catalog.get(path.split('/').pop()!.slice(0, -3))
    assert.ok(decision, path)
    for (const field of decision.kind === 'view' ? ['自動測試'] : ['用例', '自動測試']) {
      const line = content.split('\n').find((text) => text.startsWith('- ' + field + '：')) ?? ''
      const links = [...line.matchAll(/\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)/g)]
      assert.ok(links.length, path + ' 缺少 ' + field)
      for (const [, link] of links) {
        const target = relative('.', resolve(dirname(path), link))
        assert.ok(existsSync(target) && statSync(target).isFile(), path + ' → ' + target)
        if (field === '自動測試') {
          assert.ok(trackedTests.includes(target), target + ' 未納入測試')
          linkedTests.add(target)
        } else
          assert.match(
            target,
            /^src\/contexts\/[^/]+\/application\/(commands|queries|event-handlers)\//,
          )
      }
    }
  }
  return linkedTests
}

const mode = process.argv[2]
switch (mode) {
  case 'docs':
    checkDocumentation()
    break
  case 'contracts':
    checkContracts()
    break
  case 'node':
    assert.ok(trackedTests.length, '找不到 Node 測試')
    await run(process.execPath, ['--test', '--test-concurrency=4', ...trackedTests])
    break
  case 'rich-menu':
    await runTogether([
      run('pnpm', ['run', 'test:rich-menu:publish']),
      run('pnpm', ['run', 'test:rich-menu:render']),
    ])
    break
  case 'full':
  case 'incremental':
    await verify(mode)
    break
  default:
    throw new Error('請選 full、incremental、docs、contracts、node 或 rich-menu')
}

async function verify(mode: 'full' | 'incremental') {
  const changed = mode === 'incremental' ? changedPaths() : null
  // Only documentation and known test files can use the narrower verification.
  const narrow =
    changed &&
    changed.length > 0 &&
    changed.every(
      (path) =>
        existsSync(path) &&
        ((path.startsWith('docs/') && path.endsWith('.md')) || trackedTests.includes(path)),
    )
  console.log(
    narrow ? '增量：文件或測試變更' : '全量：明確要求、無有效差異或變更影響產品／共用設定',
  )
  const entry = fileURLToPath(import.meta.url)
  const architecture = fileURLToPath(new URL('./architecture.ts', import.meta.url))
  if (narrow) {
    const linkedTests = checkContracts()
    await runTogether([
      run(process.execPath, [entry, 'docs']),
      run(process.execPath, [architecture]),
    ])
    const tests = [
      ...new Set([...changed.filter((path) => trackedTests.includes(path)), ...linkedTests]),
    ]
    const jobs = tests.length
      ? [run(process.execPath, ['--test', '--test-concurrency=4', ...tests])]
      : []
    if (changed.some((path) => trackedTests.includes(path)))
      jobs.push(run('pnpm', ['run', 'typecheck']))
    await runTogether(jobs)
    return
  }
  await runTogether([
    run(process.execPath, [entry, 'docs']),
    run(process.execPath, [entry, 'contracts']),
    run(process.execPath, [architecture]),
  ])
  // Generator tests use an isolated build workspace and can replace build artifacts.
  // Produce the application bundle only after those tests have completed.
  await run(process.execPath, [entry, 'node'])
  await run('pnpm', ['run', 'build'])
  await run('pnpm', ['run', 'typecheck'])
  await run('pnpm', ['run', 'check:bundle'])
  await run('pnpm', ['run', 'test:browser'])
  await run('pnpm', ['run', 'test:firebase'])
}
