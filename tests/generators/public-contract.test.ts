import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

test('公開契約由來源 Context 發布；消費端只透過具名公開型別接線', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'scaffold-public-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (script: string, ...args: string[]) =>
    spawnSync(process.execPath, [resolve(script), ...args], { cwd, encoding: 'utf8' })
  const create = (kind: string, name: string) =>
    run('scripts/generate/component.ts', '--public', 'catalog', kind, name)
  function ok(result: ReturnType<typeof run>) {
    assert.equal(result.status, 0, result.stderr)
  }
  ok(run('scripts/generate/context.ts', 'catalog'))
  ok(run('scripts/generate/context.ts', 'ordering'))
  ok(create('query-port', 'read-price'))
  const base = join(cwd, 'src/contexts/catalog')
  const barrel = join(base, 'contracts/index.ts')
  const first = readFileSync(barrel, 'utf8')
  assert.match(first, /export type \{ ReadPrice \} from '.\/read-price.ts'/)
  const custom = '// boundary\r\nexport interface Owner { id: string }\r\n' + first.trimEnd()
  writeFileSync(barrel, custom)
  ok(create('dto', 'price'))
  const after = readFileSync(barrel, 'utf8')
  assert.ok(after.startsWith(custom + '\r\n'))
  ok(create('dto', 'price'))
  assert.equal(readFileSync(barrel, 'utf8'), after)
  const consumer = join(cwd, 'src/contexts/ordering/adapters/out')
  mkdirSync(consumer, { recursive: true })
  writeFileSync(
    join(consumer, 'quote.ts'),
    `import type { Owner, Price, ReadPrice } from '../../../catalog/contracts/index.ts'
export const quote = (read: ReadPrice<Owner, string, Price<{cents: number}>>, owner: Owner) => read(owner, 'order')
`,
  )
  ok(run('scripts/verify/architecture.ts'))
  writeFileSync(
    join(cwd, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        allowImportingTsExtensions: true,
        target: 'esnext',
        types: [],
      },
      include: ['src'],
    }),
  )
  const tsc = spawnSync(resolve('node_modules/.bin/tsc'), ['-p', 'tsconfig.json'], {
    cwd,
    encoding: 'utf8',
  })
  assert.equal(tsc.status, 0, tsc.stdout + tsc.stderr)

  writeFileSync(barrel, custom + "\nexport type { Owner as OtherId } from './other.ts'\n")
  assert.notEqual(create('dto', 'other-id').status, 0)
  assert.ok(!existsSync(join(base, 'contracts/other-id.ts')))
  writeFileSync(barrel, custom + "\nexport * from './others.ts'\n")
  assert.notEqual(create('dto', 'more').status, 0)
  assert.ok(!existsSync(join(base, 'contracts/more.ts')))
  writeFileSync(barrel, after)
  const price = join(base, 'contracts/price.ts')
  writeFileSync(price, 'export type Price = number\n')
  assert.notEqual(create('dto', 'price').status, 0)
  assert.equal(readFileSync(price, 'utf8'), 'export type Price = number\n')
  assert.notEqual(create('entity', 'customer').status, 0)
  assert.notEqual(create('query-port', 'index').status, 0)

  const privateDto = (name: string) =>
    run('scripts/generate/component.ts', 'context', 'catalog', 'dto', name)
  assert.notEqual(privateDto('price').status, 0)
  assert.ok(!existsSync(join(base, 'application/dto/price.ts')))
  writeFileSync(join(base, 'contracts/source.ts'), 'export type Separate = string\n')
  ok(privateDto('source'))
  assert.notEqual(create('dto', 'source').status, 0)
  writeFileSync(join(base, 'application/dto/source.ts'), 'export type Local = number\n')
  writeFileSync(join(base, 'contracts/source.ts'), 'export type UserEdit = string\n')
  assert.notEqual(create('dto', 'source').status, 0)
  assert.equal(
    readFileSync(join(base, 'contracts/source.ts'), 'utf8'),
    'export type UserEdit = string\n',
  )

  const other = join(cwd, 'other.ts')
  writeFileSync(other, 'export type Audit = string\n')
  symlinkSync(other, join(base, 'contracts/audit.ts'))
  assert.notEqual(create('dto', 'audit').status, 0)
  assert.equal(readFileSync(other, 'utf8'), 'export type Audit = string\n')
  const lock = join(cwd, '.scaffold-contract-catalog.lock')
  writeFileSync(lock, 'another process')
  assert.notEqual(create('dto', 'invoice').status, 0)
  assert.notEqual(privateDto('concurrent').status, 0)
  assert.ok(!existsSync(join(base, 'application/dto/concurrent.ts')))
  assert.equal(readFileSync(lock, 'utf8'), 'another process')
  assert.ok(!existsSync(join(base, 'contracts/invoice.ts')))
  assert.equal(readFileSync(barrel, 'utf8'), after)
})
