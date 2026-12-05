import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  accessSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'

function syncFixture(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'sync-files-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'docs/features'), { recursive: true })
  const read = (file: string) => readFileSync(join(cwd, file), 'utf8')
  for (const file of ['replace.ts', 'remove-one.ts', 'remove-two.ts'])
    writeFileSync(join(cwd, file), file)
  const run = (setup: string) =>
    spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    import { applyFeatureSync } from ${JSON.stringify(new URL('../../scripts/generate/sync-files.ts', import.meta.url).href)}
    const before = new Map([
      ['replace.ts','replace.ts'], ['new/child/create.ts', undefined], ['remove-one.ts','remove-one.ts'], ['remove-two.ts','remove-two.ts']
    ])
    ${setup}
    syncBuiltinESMExports()
    applyFeatureSync(before, new Map([['replace.ts', 'updated'], ['new/child/create.ts', 'new']]), ['remove-one.ts','remove-two.ts'])
  `,
      ],
      { cwd, encoding: 'utf8' },
    )
  const assertClean = () =>
    assert.deepEqual(
      readdirSync(cwd, { recursive: true, encoding: 'utf8' }).filter((file) =>
        file.includes('.feature-sync'),
      ),
      [],
    )
  return { cwd, read, run, assertClean }
}

test('同步中途刪除失敗時復原較早的建立、替換與移除，並能重新提交', (t) => {
  const { cwd, read, run, assertClean } = syncFixture(t)
  const failed = run(`
    const rename = fs.renameSync
    fs.renameSync = (source, target) => {
      if (source === 'remove-two.ts') throw new Error('simulated write failure')
      rename(source, target)
    }
  `)
  assert.notEqual(failed.status, 0)
  assert.match(failed.stderr, /simulated write failure/)
  assert.equal(existsSync(join(cwd, 'new')), false)
  for (const file of ['replace.ts', 'remove-one.ts', 'remove-two.ts'])
    assert.equal(read(file), file)
  assertClean()
  const retried = run('')
  assert.equal(retried.status, 0, retried.stderr)
  assert.equal(read('new/child/create.ts'), 'new')
  assert.equal(read('replace.ts'), 'updated')
  assert.equal(existsSync(join(cwd, 'remove-one.ts')), false)
  assert.equal(existsSync(join(cwd, 'remove-two.ts')), false)
  assertClean()
})

test('競爭建立手寫檔案保留勝出的內容並回復先前替換，符號連結與過期預案在寫入前被拒絕', (t) => {
  const { cwd, read, run, assertClean } = syncFixture(t)
  const conflict = run(`
    const link = fs.linkSync
    fs.linkSync = (source, target) => {
      if (target === 'new/child/create.ts') fs.writeFileSync(target, 'handwritten', { flag: 'wx' })
      link(source, target)
    }
  `)
  assert.notEqual(conflict.status, 0)
  assert.match(conflict.stderr, /EEXIST/)
  assert.equal(read('new/child/create.ts'), 'handwritten')
  assert.equal(read('replace.ts'), 'replace.ts')
  assertClean()
  rmSync(join(cwd, 'new'), { recursive: true })
  const symlink = run("fs.symlinkSync('remove-one.ts', 'new')")
  assert.notEqual(symlink.status, 0)
  assert.match(symlink.stderr, /產出路徑衝突/)
  assert.equal(read('remove-one.ts'), 'remove-one.ts')
  rmSync(join(cwd, 'new'))
  const changed = run("fs.writeFileSync('replace.ts', 'user edit')")
  assert.notEqual(changed.status, 0)
  assert.match(changed.stderr, /檔案已變更/)
  assert.equal(read('replace.ts'), 'user edit')
  accessSync(join(cwd, 'remove-one.ts'))
  assertClean()
})

test('程序中止後鎖記錄實際目標、備份與 PID，重跑保留現場', (t) => {
  const { cwd, read, run } = syncFixture(t)
  const stopped = run(`
    const rename = fs.renameSync
    fs.renameSync = (source, target) => {
      rename(source,target)
      process.kill(process.pid, 'SIGKILL')
    }
  `)
  assert.equal(stopped.signal, 'SIGKILL')
  const [writer, ...entries] = read('docs/features/.feature-sync.lock')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert.equal(writer.pid, stopped.pid)
  const file = entries.find((entry) => entry.path === 'replace.ts')
  assert.equal(file.existed, true)
  assert.equal(read(join(file.stage, 'original')), 'replace.ts')
  assert.equal(existsSync(join(cwd, file.path)), false)
  assert.match(run('').stderr, /EEXIST/)
  assert.equal(read(join(file.stage, 'original')), 'replace.ts')
  const recover = () =>
    spawnSync(
      process.execPath,
      [new URL('../../scripts/generate/sync-feature.ts', import.meta.url).pathname, '--recover'],
      { cwd, encoding: 'utf8' },
    )
  writeFileSync(join(cwd, file.path), 'handwritten')
  assert.match(recover().stderr, /保留競爭寫入/)
  assert.equal(read(file.path), 'handwritten')
  assert.equal(read(join(file.stage, 'original')), 'replace.ts')
  rmSync(join(cwd, file.path))
  const resume = recover()
  assert.equal(resume.status, 0, resume.stderr)
  assert.equal(read(file.path), 'replace.ts')
  assert.equal(run('').status, 0)
})
