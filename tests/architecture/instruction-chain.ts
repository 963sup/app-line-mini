import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

/** 核對專案指引的引用與預設 32 KiB 預算。個人設定不納入儲存庫驗收。 */
export function checkInstructionChains(directoryPath: string) {
  const root = resolve(directoryPath)
  const names = ['AGENTS.override.md', 'AGENTS.md']
  const paths = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      ...names,
      ...names.map((name) => '*/' + name),
    ],
    { cwd: root, encoding: 'utf8' },
  )
  const byDirectory = new Map<string, Map<string, number>>()
  for (const path of paths.split('\0').filter(Boolean)) {
    const file = resolve(root, path)
    if (!existsSync(file)) continue // 已從工作樹移除，但索引尚未更新。
    const bytes = readFileSync(file)
    const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    const directory = dirname(file)
    const candidates = byDirectory.get(directory) ?? new Map<string, number>()
    candidates.set(basename(file), content.trim() ? bytes.length : 0)
    byDirectory.set(directory, candidates)
    for (const match of content.matchAll(/\]\(([^\s)]+)\)/g)) {
      const target = decodeURIComponent(match[1].split('#')[0])
      if (target && !/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(target))
        assert.ok(existsSync(resolve(directory, target)), path + ' 引用不存在的路徑：' + target)
    }
  }
  for (const directory of [root, resolve(root, 'src')]) {
    const candidates = byDirectory.get(directory)
    assert.ok(candidates && candidates.get('AGENTS.md'), directory + ' 缺少非空的 AGENTS.md')
    assert.notEqual(
      candidates.get('AGENTS.override.md'),
      0,
      directory + ' 空白 override 遮蔽必要指引',
    )
  }

  for (const directory of byDirectory.keys()) {
    let bytes = 0
    for (let current = directory; ; current = dirname(current)) {
      const candidates = byDirectory.get(current)
      const size = candidates?.get('AGENTS.override.md') ?? candidates?.get('AGENTS.md')
      if (size) bytes += size + (bytes ? 2 : 0)
      if (current === root) break
    }
    assert.ok(bytes <= 32 * 1024, directory + ' 指令鏈超過 32 KiB：' + bytes)
  }
}
