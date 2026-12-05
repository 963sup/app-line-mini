import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

test('Adapter 綁定會補上所選埠，並在寫入前編譯手寫埠與實作', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'checked-bindings-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const context = join(cwd, 'src/contexts/orders')
  const ports = join(context, 'application/ports/out')
  const adapters = join(context, 'adapters/out')
  mkdirSync(ports, { recursive: true })
  const run = (...args: string[]) =>
    spawnSync(
      process.execPath,
      [resolve('scripts/generate/component.ts'), 'context', 'orders', ...args],
      { cwd, encoding: 'utf8' },
    )

  for (const [kind, portKind] of [
    ['persistence', 'repository'],
    ['integration', 'gateway'],
    ['event-publisher', 'publisher'],
  ]) {
    const adapterName = 'local-' + kind
    const portName = 'order-' + portKind
    const args = [kind, adapterName, '--implements', portKind, portName]
    const result = run(...args)
    assert.equal(result.status, 0, result.stderr)
    const file = join(adapters, adapterName + '.server.ts')
    const source = readFileSync(file, 'utf8')
    assert.ok(source.includes("from '../../application/ports/out/" + portName + ".ts'"))
    assert.match(source, /\): BoundPort</)
    assert.ok(existsSync(join(ports, portName + '.ts')))
    assert.equal(run(...args).status, 0)
    assert.equal(readFileSync(file, 'utf8'), source)
  }
  const domain = join(context, 'domain')
  mkdirSync(domain)
  writeFileSync(join(domain, 'maybe.ts'), 'export type Maybe<T> = T | undefined\n')
  const edited = join(ports, 'existing.ts')
  const contract = `import type { Maybe } from '../../../domain/maybe.ts'

export interface Existing<Key, Value> {
  find(key: Key): Promise<Maybe<Value>>
  save(value: Value): Promise<void>
}
`
  writeFileSync(edited, contract)
  const bind = (name: string) => run('persistence', name, '--implements', 'repository', 'existing')
  const good = bind('sql-orders')
  assert.equal(good.status, 0, good.stderr)
  assert.equal(readFileSync(edited, 'utf8'), contract)

  for (const [adapterKind, portKind, portName, declaration] of [
    [
      'persistence',
      'repository',
      'inventory',
      'export interface Inventory { find(id: string): Promise<number | undefined>; save(quantity: number): Promise<void> }',
    ],
    ['integration', 'gateway', 'pricing', 'export type Pricing = (sku: string) => Promise<number>'],
    [
      'event-publisher',
      'publisher',
      'notifications',
      'export interface Notifications { (event: { id: number }): Promise<void> }',
    ],
  ]) {
    const path = join(ports, portName + '.ts')
    writeFileSync(path, declaration)
    const adapterName = 'bound-' + portName
    const check = run(adapterKind, adapterName, '--implements', portKind, portName)
    assert.equal(check.status, 0, check.stderr)
    assert.match(
      readFileSync(join(adapters, adapterName + '.server.ts'), 'utf8'),
      /\): BoundPort \{/,
    )
    assert.equal(readFileSync(path, 'utf8'), declaration)
  }

  const extraMethod = contract.replace(
    '  save(value:',
    '  remove(key: Key): Promise<void>\n  save(value:',
  )
  writeFileSync(edited, extraMethod)
  const bad = bind('sql-orders-again')
  assert.notEqual(bad.status, 0)
  assert.match(bad.stderr, /remove/)
  assert.equal(existsSync(join(adapters, 'sql-orders-again.server.ts')), false)
  assert.equal(readFileSync(edited, 'utf8'), extraMethod)

  const keep = join(adapters, 'protected.server.ts')
  writeFileSync(keep, '// 手寫\n')
  const conflict = run('integration', 'protected', '--implements', 'gateway', 'brand-new')
  assert.notEqual(conflict.status, 0)
  assert.equal(readFileSync(keep, 'utf8'), '// 手寫\n')
  assert.equal(existsSync(join(ports, 'brand-new.ts')), false)

  const wrong = run('persistence', 'sql-clock', '--implements', 'clock', 'clock')
  assert.notEqual(wrong.status, 0)
  assert.equal(existsSync(join(ports, 'clock.ts')), false)
})
