import assert from 'node:assert/strict'
import {
  appendFileSync,
  closeSync,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { parseSync } from 'vite'
import { verifyArchitecture } from '../../verify/architecture.ts'
import { assertSafeTarget, writeScaffoldFiles } from '../scaffold-files.ts'
import { ownerDirectory, planComponent } from './plan.ts'

import { componentDecision } from './catalog.ts'

function exportedTypes(path: string, source: string) {
  const parsed = parseSync(path, source)
  assert.equal(parsed.errors.length, 0, '無法解析型別契約：' + path)
  return parsed.module.staticExports.flatMap((declaration) => declaration.entries)
}

export function assertPrivateContractOwnership(
  owner: string,
  kind: string,
  name: string,
  plan: ReturnType<typeof planComponent>,
) {
  if (!componentDecision(kind).publishable) return
  const root = ownerDirectory('context', owner) + '/contracts/'
  const source = root + name + '.ts'
  const barrel = root + 'index.ts'
  for (const path of [source, barrel]) assertSafeTarget(path)
  if (!existsSync(source) || !existsSync(barrel)) return
  const symbol = plan.symbol
  const declared = exportedTypes(source, readFileSync(source, 'utf8')).some(
    (entry) => entry.isType && entry.exportName.name === symbol,
  )
  if (!declared) return
  const visible = exportedTypes(barrel, readFileSync(barrel, 'utf8')).some(
    (entry) =>
      (entry.importName.name === symbol || entry.importName.kind === 'AllButDefault') &&
      (entry.moduleRequest?.value === './' + name ||
        entry.moduleRequest?.value === './' + name + '.ts'),
  )
  assert.ok(!visible, '本 Context 已發布同名型別，請重用公開契約：' + source)
}

// Serialize public and private writes even while a feature is creating its owner directory.
export function withContractOwnership<T>(owner: string, commit: () => T): T {
  ownerDirectory('context', owner)
  const lock = '.scaffold-contract-' + owner + '.lock'
  assertSafeTarget(lock)
  const descriptor = openSync(lock, 'wx')
  try {
    writeFileSync(descriptor, JSON.stringify({ pid: process.pid, owner }) + '\n')
    return commit()
  } finally {
    closeSync(descriptor)
    unlinkSync(lock)
  }
}

export function generatePublicContract(owner: string, kind: string, name: string) {
  const root = ownerDirectory('context', owner)
  const plan = planComponent('context', owner, kind, name)
  assert.ok(componentDecision(kind).publishable, '只能發布具名 Port 或 DTO 的型別契約')
  assert.ok(name !== 'index', 'index 保留給公開匯出')
  const exports = exportedTypes(plan.path, plan.source)
  assert.ok(
    exports.length === 1 && exports[0].isType,
    '此構件含執行期行為，請明確設計公開契約：' + kind,
  )
  const symbol = exports[0].exportName.name
  assert.ok(symbol, '缺少公開契約名稱')
  const file = root + '/contracts/' + name + '.ts'
  const barrel = root + '/contracts/index.ts'
  for (const path of [file, barrel, plan.path]) assertSafeTarget(path)
  assert.ok(lstatSync(root, { throwIfNoEntry: false })?.isDirectory(), '請先建立 Context：' + root)
  return withContractOwnership(owner, () => {
    if (existsSync(plan.path)) {
      const privateTypes = exportedTypes(plan.path, readFileSync(plan.path, 'utf8'))
      assert.ok(
        !privateTypes.some((entry) => entry.isType && entry.exportName.name === symbol),
        '已有本地構件，請先確定唯一契約的歸屬：' + plan.path,
      )
    }
    const existing = existsSync(barrel)
    const before = existing ? readFileSync(barrel, 'utf8') : ''
    const entries = exportedTypes(barrel, before)
    assert.ok(
      !entries.some((entry) => entry.importName.kind === 'AllButDefault'),
      '請先明確列出 export * 的公開名稱：' + barrel,
    )
    const collisions = entries.filter((entry) => entry.exportName.name === symbol)
    const modulePath = './' + name + '.ts'
    assert.ok(
      collisions.length === 0 ||
        (collisions.length === 1 &&
          collisions[0].isType &&
          collisions[0].moduleRequest?.value === modulePath &&
          collisions[0].importName.name === symbol),
      '公開名稱衝突：' + symbol,
    )
    const newline = before.includes('\r\n') ? '\r\n' : '\n'
    const prefix = before && !before.endsWith('\n') ? newline : ''
    const entry = `${prefix}export type { ${symbol} } from '${modulePath}'${newline}`
    const changes = new Map([
      [file, plan.source],
      [barrel, before + (collisions.length ? '' : entry)],
    ])
    verifyArchitecture(resolve('src/contexts'), changes)
    if (!existing) {
      writeScaffoldFiles(changes, 'identical')
    } else {
      const initialFile = existsSync(file)
      // Append one explicit declaration to the existing inode; preserve every handwritten byte.
      const descriptor = openSync(barrel, collisions.length ? 'r' : 'a')
      try {
        const opened = fstatSync(descriptor)
        const current = lstatSync(barrel)
        assert.ok(
          opened.nlink === 1 &&
            current.dev === opened.dev &&
            current.ino === opened.ino &&
            readFileSync(barrel, 'utf8') === before,
          '公開入口已變更，請重新執行：' + barrel,
        )
        writeScaffoldFiles(new Map([[file, plan.source]]), 'identical')
        if (!collisions.length) {
          try {
            appendFileSync(descriptor, entry)
          } catch (error) {
            if (!initialFile && readFileSync(file, 'utf8') === plan.source) unlinkSync(file)
            throw error
          }
        }
      } finally {
        closeSync(descriptor)
      }
    }
    return [file, barrel]
  })
}
