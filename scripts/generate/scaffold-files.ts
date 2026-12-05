import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import {
  closeSync,
  fstatSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'

/** Targets are repository-relative files; every existing ancestor must be a real directory. */
export function assertSafeTarget(path: string) {
  const parts = path.split('/')
  assert.ok(
    !isAbsolute(path) &&
      !path.includes('\\') &&
      parts.every((part) => part && part !== '.' && part !== '..' && part !== '.git'),
    '不合法的產出路徑 ' + path,
  )
  let current = '.'
  for (const [index, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (!stat) break
    assert.ok(
      index === parts.length - 1 ? stat.isFile() : stat.isDirectory(),
      '產出路徑衝突 ' + current,
    )
  }
}

export function writeScaffoldFiles(
  files: ReadonlyMap<string, string | Buffer>,
  existing: 'preserve' | 'identical',
) {
  function verifyExisting(path: string, content: string | Buffer) {
    assertSafeTarget(path)
    assert.ok(
      existing === 'preserve' || readFileSync(path).equals(Buffer.from(content)),
      '保留已存在的檔案 ' + path,
    )
  }
  const pending = new Map<string, string | Buffer>()
  const directories = new Set<string>()
  for (const [path, content] of files) {
    assertSafeTarget(path)
    for (let parent = dirname(path); parent !== '.'; parent = dirname(parent)) {
      assert.ok(!files.has(parent), '檔案與目錄名稱衝突 ' + parent)
      directories.add(parent)
    }
    if (lstatSync(path, { throwIfNoEntry: false })) {
      verifyExisting(path, content)
    } else pending.set(path, content)
  }

  const createdFiles: { path: string; descriptor: number; content: string | Buffer }[] = []
  const createdDirectories: string[] = []
  try {
    for (const dir of [...directories].sort()) {
      if (lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) continue
      try {
        mkdirSync(dir)
        createdDirectories.push(dir)
      } catch (error) {
        if (!(
          error instanceof Error &&
          'code' in error &&
          error.code === 'EEXIST' &&
          lstatSync(dir).isDirectory()
        ))
          throw error
      }
    }
    for (const [path, content] of pending) {
      assertSafeTarget(path)
      const temp = join(dirname(path), '.scaffold-' + randomUUID())
      const descriptor = openSync(temp, 'wx')
      let published = false
      try {
        writeFileSync(descriptor, content)
        // Publish complete bytes without replacing a concurrent creator or a handwritten file.
        try {
          linkSync(temp, path)
          // Keep the inode alive until the batch finishes, even if someone replaces this path.
          createdFiles.push({ path, descriptor, content })
          published = true
        } catch (error) {
          if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
          verifyExisting(path, content)
        }
      } finally {
        if (!published) closeSync(descriptor)
        unlinkSync(temp)
      }
    }
  } catch (error) {
    const conflicts: unknown[] = []
    for (const { path, descriptor, content } of createdFiles.reverse()) {
      try {
        assertSafeTarget(path)
        const current = lstatSync(path, { throwIfNoEntry: false })
        if (!current) continue
        const original = fstatSync(descriptor)
        assert.ok(
          current.dev === original.dev &&
            current.ino === original.ino &&
            readFileSync(path).equals(Buffer.from(content)),
          '保留已被其他寫入者變更的檔案 ' + path,
        )
        unlinkSync(path)
      } catch (cleanupError) {
        if (!(
          cleanupError instanceof Error &&
          'code' in cleanupError &&
          cleanupError.code === 'ENOENT'
        ))
          conflicts.push(cleanupError)
      }
    }
    for (const dir of createdDirectories.reverse()) {
      try {
        rmdirSync(dir)
      } catch (cleanupError) {
        if (!(
          cleanupError instanceof Error &&
          'code' in cleanupError &&
          (cleanupError.code === 'ENOENT' || cleanupError.code === 'ENOTEMPTY')
        ))
          conflicts.push(cleanupError)
      }
    }
    for (const conflict of conflicts) console.error(conflict)
    throw error
  } finally {
    for (const { descriptor } of createdFiles) closeSync(descriptor)
  }
}
