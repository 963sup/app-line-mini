// Retain original files until every path succeeds; a recoverable write failure rolls back the plan.
import assert from 'node:assert/strict'
import {
  closeSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { hostname } from 'node:os'
import { createHash } from 'node:crypto'
import { basename, dirname, join } from 'node:path'
import { assertSafeTarget } from './scaffold-files.ts'

const lock = 'docs/features/.feature-sync.lock'
const digest = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')

export function readSyncTarget(path: string) {
  assertSafeTarget(path)
  return lstatSync(path, { throwIfNoEntry: false }) ? readFileSync(path, 'utf8') : undefined
}

interface Change {
  path: string
  before: string | undefined
  after: string | undefined
  stage: string
  saved: boolean
  published: boolean
}

export function applyFeatureSync(
  observed: ReadonlyMap<string, string | undefined>,
  replacements: ReadonlyMap<string, string>,
  removals: readonly string[],
  context?: string,
) {
  const directories = new Set<string>()
  const operations: Change[] = []

  function makeParent(directory: string) {
    if (directory === '.' || lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return
    makeParent(dirname(directory))
    mkdirSync(directory)
    directories.add(directory)
  }

  assertSafeTarget(lock)
  const descriptor = openSync(lock, 'wx')
  try {
    writeFileSync(
      descriptor,
      JSON.stringify({
        pid: process.pid,
        host: hostname(),
        context,
        started: new Date().toISOString(),
      }) + '\n',
    )
    for (const [path, snapshot] of observed) {
      assert.ok(readSyncTarget(path) === snapshot, '預案形成後檔案已變更 ' + path)
    }
    const targets = new Set([...replacements.keys(), ...removals])
    for (const path of targets) {
      assert.ok(observed.has(path), '缺少原始檔案快照 ' + path)
      const before = observed.get(path)
      const after = replacements.get(path)
      if (before === after) continue
      makeParent(dirname(path))
      const stage = mkdtempSync(join(dirname(path), '.feature-sync-'))
      operations.push({ path, before, after, stage, saved: false, published: false })
      writeFileSync(
        descriptor,
        JSON.stringify({
          path,
          stage,
          existed: before !== undefined,
          originalHash: before === undefined ? undefined : digest(before),
          remove: after === undefined,
          nextHash: after === undefined ? undefined : digest(after),
        }) + '\n',
      )
      if (after !== undefined) {
        const mode = before !== undefined ? lstatSync(path).mode : undefined
        writeFileSync(join(stage, 'next'), after, { flag: 'wx', mode })
      }
    }

    for (const operation of operations) {
      const { path, before, after, stage } = operation
      assertSafeTarget(path)
      if (before !== undefined) {
        renameSync(path, join(stage, 'original'))
        operation.saved = true
        assert.ok(readSyncTarget(join(stage, 'original')) === before, '提交前檔案已變更 ' + path)
      }
      if (after !== undefined) {
        // A competing creator wins without being overwritten.
        linkSync(join(stage, 'next'), path)
        operation.published = true
      }
    }
  } catch (failure) {
    const conflicts: unknown[] = []
    for (const operation of operations.reverse()) {
      const { path, stage, after } = operation
      try {
        assertSafeTarget(path)
        if (operation.published) {
          const installed = lstatSync(path, { throwIfNoEntry: false })
          const staged = lstatSync(join(stage, 'next'))
          if (installed) {
            assert.ok(
              installed.dev === staged.dev &&
                installed.ino === staged.ino &&
                readSyncTarget(path) === after,
              '工作檔案已由其他寫入者更新 ' + path,
            )
            unlinkSync(path)
          }
        }
        if (operation.saved) {
          linkSync(join(stage, 'original'), path)
          operation.saved = false
        }
      } catch (error) {
        console.error('保留競爭寫入；請核對', path, stage)
        conflicts.push(error)
      }
    }
    // Preserve recovery copies if another writer now owns the target.
    for (const operation of operations) {
      if (!operation.saved) rmSync(operation.stage, { recursive: true, force: true })
    }
    for (const directory of [...directories].reverse()) {
      try {
        rmdirSync(directory)
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOTEMPTY'))
          conflicts.push(error)
      }
    }
    for (const conflict of conflicts) console.error(conflict)
    throw failure
  } finally {
    closeSync(descriptor)
    unlinkSync(lock)
  }
  for (const operation of operations) rmSync(operation.stage, { recursive: true, force: true })
}

/** Recover an interrupted writer on this host. Existing work and ambiguous backups stay in place. */
export function recoverFeatureSync() {
  assertSafeTarget(lock)
  const recovery = lock + '.recover'
  const guard = openSync(recovery, 'wx')
  try {
    const [writer, ...entries] = readFileSync(lock, 'utf8')
      .trimEnd()
      .split('\n')
      .map((row) => JSON.parse(row))
    assert.ok(
      writer.host === hostname() && Number.isSafeInteger(writer.pid) && writer.pid > 0,
      '無法確認原寫入程序',
    )
    try {
      process.kill(writer.pid, 0)
      throw new Error('寫入程序仍在執行')
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ESRCH')) throw error
    }
    const rollback = entries
      .reverse()
      .map(({ path, stage, existed, remove, originalHash, nextHash }) => {
        assertSafeTarget(path)
        assert.ok(
          dirname(stage) === dirname(path) && /^\.feature-sync-[\w-]+$/.test(basename(stage)),
          '備份位置不符',
        )
        const original = join(stage, 'original')
        const next = join(stage, 'next')
        for (const candidate of [original, next]) assertSafeTarget(candidate)
        assert.ok(
          readdirSync(stage).every((name) => ['original', 'next'].includes(name)),
          '備份內有額外檔案 ' + stage,
        )
        const saved = lstatSync(original, { throwIfNoEntry: false })
        const staged = lstatSync(next, { throwIfNoEntry: false })
        const current = lstatSync(path, { throwIfNoEntry: false })
        assert.ok(
          !saved || (existed && digest(readFileSync(original)) === originalHash),
          '原始備份已變更 ' + path,
        )
        assert.ok(!existed || saved || current, '缺少工作檔及原始備份 ' + path)
        const published =
          current && staged && current.ino === staged.ino && current.dev === staged.dev
        if (published)
          assert.ok(!remove && digest(readFileSync(path)) === nextHash, '保留手寫變更 ' + path)
        else if (current && (saved || !existed))
          assert.ok(
            saved && current.ino === saved.ino && current.dev === saved.dev,
            '保留競爭寫入 ' + path,
          )
        return {
          path,
          original,
          stage,
          published,
          staged,
          nextHash,
          restore: saved && (!current || published),
        }
      })
    for (const item of rollback) {
      if (item.published) {
        const current = lstatSync(item.path)
        assert.ok(
          current.isFile() &&
            current.dev === item.staged?.dev &&
            current.ino === item.staged.ino &&
            digest(readFileSync(item.path)) === item.nextHash,
          '復原期間工作檔已變更 ' + item.path,
        )
        unlinkSync(item.path)
      }
      if (item.restore) linkSync(item.original, item.path)
    }
    if (writer.context) {
      assert.match(writer.context, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
      const ownership = '.scaffold-contract-' + writer.context + '.lock'
      const source = readSyncTarget(ownership)
      if (source && JSON.parse(source).pid === writer.pid) unlinkSync(ownership)
    }
    unlinkSync(lock)
    for (const { stage } of rollback) {
      for (const file of readdirSync(stage)) {
        assert.ok(['original', 'next'].includes(file))
        unlinkSync(join(stage, file))
      }
      rmdirSync(stage)
    }
  } finally {
    closeSync(guard)
    unlinkSync(recovery)
  }
}
