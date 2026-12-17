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
import { dirname, relative, resolve } from 'node:path'
import { test } from 'node:test'

void test('scaffold keeps HTTP and RPC methods independent and existing routes intact', (t) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'operation-fixture-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(resolve(cwd, 'src/contexts/repository'), { recursive: true })
  symlinkSync(resolve('node_modules'), resolve(cwd, 'node_modules'), 'dir')
  const run = (operation, ...args) =>
    spawnSync(
      process.execPath,
      [
        resolve('scripts/operation/operation-scaffold.ts'),
        'repository',
        operation,
        '--id=repository.repository.' + operation.replaceAll('-', ''),
        '--authentication=required',
        ...args,
      ],
      { cwd, encoding: 'utf8' },
    )
  for (const module of ['common', 'utils', 'helpers', 'misc', 'shared']) {
    for (const flags of [[], ['--dry-run']]) {
      const rejected = run('read-repository', '--transport=rpc', '--module=' + module, ...flags)
      assert.notEqual(rejected.status, 0)
      assert.match(rejected.stderr, /specific business responsibility/)
      assert.equal(
        existsSync(resolve(cwd, 'src/contexts/repository/contracts/operations', module)),
        false,
      )
    }
  }
  const path = '/api/repositories/$repositoryId'
  const options = [
    '--status=200',
    '--transport=both',
    '--method=PATCH',
    '--rpc-method=POST',
    '--path=' + path,
  ]
  const operationFile = (name, suffix) => {
    const root = {
      '.contract.ts': 'src/contexts/repository/contracts/operations',
      '.test.ts': 'src/contexts/repository/tests/contracts',
      '.functions.ts': 'src/routes/functions/repository',
      '.http.server.ts': 'src/routes/api/handlers/repository',
    }[suffix]
    return resolve(cwd, root, 'repository', name + suffix)
  }
  const prefix = (suffix) => operationFile('update-repository', suffix)
  const route = resolve(cwd, 'src/routes' + path + '/route.ts')
  assert.equal(run('update-repository', ...options, '--dry-run').status, 0)
  assert.equal(existsSync(prefix('.contract.ts')), false)
  const generated = run('update-repository', ...options)
  assert.equal(generated.status, 0, generated.stderr)
  assert.match(readFileSync(prefix('.functions.ts'), 'utf8'), /method: 'POST'/)
  symlinkSync(resolve('src/core'), resolve(cwd, 'src/core'), 'dir')
  symlinkSync(resolve('src/infrastructure'), resolve(cwd, 'src/infrastructure'), 'dir')
  const compile = spawnSync(
    resolve('node_modules/.bin/tsc'),
    [
      '--ignoreConfig',
      '--types',
      'node',
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--allowImportingTsExtensions',
      '--module',
      'esnext',
      '--moduleResolution',
      'bundler',
      '--target',
      'es2022',
      resolve('mocks/config/mock-mode.d.ts'),
      prefix('.functions.ts'),
      prefix('.test.ts'),
    ],
    { cwd, encoding: 'utf8' },
  )
  assert.equal(compile.status, 0, compile.stdout + compile.stderr)
  const original = readFileSync(route, 'utf8')
  assert.match(original, /handlers: \{ PATCH \}/)
  const tests = spawnSync(process.execPath, ['--test', prefix('.test.ts')], {
    cwd,
    encoding: 'utf8',
  })
  assert.equal(tests.status, 0, tests.stdout + tests.stderr)
  assert.equal(run('update-repository', ...options).status, 0)
  assert.equal(readFileSync(route, 'utf8'), original)
  const append = run('delete-repository', ...options.map((arg) => arg.replace('PATCH', 'DELETE')))
  assert.equal(append.status, 0, append.stderr)
  assert.match(readFileSync(route, 'utf8'), /DELETE, PATCH/)
  assert.notEqual(run('other', ...options).status, 0)
  assert.notEqual(run('read-repository', '--transport=rpc', '--rpc-method=PATCH').status, 0)
  assert.equal(run('read-repository', '--transport=rpc', '--rpc-method=GET').status, 0)
  const extend = ['--transport=http', '--status=200', '--method=GET', '--path=/api/read']
  assert.equal(run('read-repository', ...extend, '--dry-run').status, 0)
  assert.equal(run('read-repository', ...extend).status, 0)
  assert.equal(run('read-repository', ...extend).status, 0)
  assert.equal(
    run('inspect', ...extend.map((arg) => arg.replace('/api/read', '/api/inspect'))).status,
    0,
  )
  assert.equal(run('inspect', '--transport=rpc').status, 0)
  assert.equal(run('inspect', '--transport=rpc').status, 0)
  const rpcFile = prefix('.functions.ts')
  const existingRpc = readFileSync(rpcFile, 'utf8')
  const ambiguousRpc = existingRpc + "\nexport const second = createServerFn({ method: 'GET' })\n"
  writeFileSync(rpcFile, ambiguousRpc)
  for (const flags of [[], ['--dry-run']]) {
    const ambiguous = run('update-repository', ...options, ...flags)
    assert.notEqual(ambiguous.status, 0)
    assert.match(ambiguous.stderr, /Cannot identify a unique RPC declaration/)
    assert.equal(readFileSync(rpcFile, 'utf8'), ambiguousRpc)
  }
  writeFileSync(rpcFile, existingRpc)
  const duplicate = run('read-repository', '--transport=rpc', '--module=another')
  assert.notEqual(duplicate.status, 0)
  assert.match(duplicate.stderr, /Duplicate operationId/)
  const beforeFailure = readFileSync(route, 'utf8')
  writeFileSync(route, beforeFailure.replace('DELETE, PATCH', 'DELETE, PATCH: DELETE'))
  const wrongBinding = run('update-repository', ...options, '--dry-run')
  assert.notEqual(wrongBinding.status, 0)
  assert.match(wrongBinding.stderr, /Cannot verify route handler/)
  writeFileSync(route, beforeFailure)
  const failing = (suffix) => operationFile('rollback', suffix)
  mkdirSync(dirname(failing('.test.ts')), { recursive: true })
  symlinkSync('absent-target', failing('.test.ts'))
  const preview = run('rollback', ...options.map((arg) => arg.replace('PATCH', 'PUT')), '--dry-run')
  assert.notEqual(preview.status, 0)
  assert.match(preview.stderr, /Conflict:/)
  const failure = run('rollback', ...options.map((arg) => arg.replace('PATCH', 'PUT')))
  assert.notEqual(failure.status, 0)
  assert.match(failure.stderr, /Conflict:/)
  assert.equal(readFileSync(route, 'utf8'), beforeFailure)
  for (const suffix of ['.contract.ts', '.functions.ts', '.http.server.ts'])
    assert.equal(existsSync(failing(suffix)), false)
  rmSync(failing('.test.ts'))
  const injectFailure = resolve(cwd, 'fail-final-write.cjs')
  writeFileSync(
    injectFailure,
    `const fs = require('node:fs')
const open = fs.openSync
fs.openSync = function(file, flags, ...args) {
  if (flags === 'wx' && file.endsWith('rollback.test.ts')) throw Error('simulated write failure')
  return open.call(this, file, flags, ...args)
}
require('node:module').syncBuiltinESMExports()
`,
  )
  const interrupted = spawnSync(
    process.execPath,
    [
      '--require',
      injectFailure,
      resolve('scripts/operation/operation-scaffold.ts'),
      'repository',
      'rollback',
      '--id=repository.repository.rollback',
      '--authentication=required',
      ...options.map((arg) => arg.replace('PATCH', 'PUT')),
    ],
    { cwd, encoding: 'utf8' },
  )
  assert.notEqual(interrupted.status, 0)
  assert.match(interrupted.stderr, /simulated write failure/)
  assert.equal(readFileSync(route, 'utf8'), beforeFailure)
  for (const suffix of ['.contract.ts', '.functions.ts', '.http.server.ts', '.test.ts'])
    assert.equal(existsSync(failing(suffix)), false)
  // Exercise both directions with implemented adapters. The registered import can have an alias.
  const httpOptions = ['--method=POST', '--status=200']
  for (const initial of ['rpc', 'http']) {
    const name = 'wired-' + initial
    const base = (suffix) => operationFile(name, suffix)
    const endpoint = [...httpOptions, '--path=/api/' + name]
    const args = ['--transport=' + initial, ...(initial === 'http' ? endpoint : [])]
    assert.equal(run(name, ...args).status, 0)
    const schema = readFileSync(base('.contract.ts'), 'utf8').replaceAll('v.never()', 'v.string()')
    writeFileSync(base('.contract.ts'), schema)
    const adapter = base(initial === 'http' ? '.http.server.ts' : '.functions.ts')
    const local = (localPath) => relative(dirname(adapter), resolve(cwd, localPath))
    const contract = relative(dirname(adapter), base('.contract.ts'))
    const imports = `import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '${local('src/infrastructure/http/middleware/server-function-middleware.ts')}'
import { contractJsonEndpoint } from '${local('src/infrastructure/http/response/json-endpoint.server.ts')}'
import { contract } from '${contract}'
import { read as dispatch } from '${local('src/bootstrap/operations/repository/items.server.ts')}'
import { withPrincipal } from '${local('src/bootstrap/index.server.ts')}'
`
    const body =
      initial === 'http'
        ? `export function POST({request}) {return contractJsonEndpoint(request, contract, data=>withPrincipal(request,data,dispatch))}`
        : `export const run=createServerFn({method:'POST'}).middleware([operationResponse]).validator(contract.input).handler(async({data})=>v.parse(contract.output,await withPrincipal(getRequest(),data,dispatch)))`
    const extensionArgs =
      initial === 'http' ? ['--transport=rpc'] : ['--transport=http', ...endpoint]
    const other = base(initial === 'http' ? '.functions.ts' : '.http.server.ts')
    writeFileSync(adapter, imports.replace(contract, './other.contract.ts') + body)
    for (const flags of [[], ['--dry-run']]) {
      const rejected = run(name, ...extensionArgs, ...flags)
      assert.notEqual(rejected.status, 0)
      assert.match(
        rejected.stderr,
        /contract-bound server function|must return the contract response/,
      )
      assert.equal(existsSync(other), false)
      assert.equal(readFileSync(base('.contract.ts'), 'utf8'), schema)
    }
    if (initial === 'rpc') {
      writeFileSync(
        adapter,
        imports + body.replace('[operationResponse]', '[operationResponse, extraPolicy]'),
      )
      const guarded = run(name, ...extensionArgs)
      assert.notEqual(guarded.status, 0)
      assert.match(guarded.stderr, /custom RPC middleware/)
      assert.equal(existsSync(other), false)
    }
    writeFileSync(adapter, imports + body)
    const extensionPreview = run(name, ...extensionArgs, '--dry-run')
    assert.equal(extensionPreview.status, 0, extensionPreview.stderr)
    assert.equal(existsSync(other), false)
    const applied = run(name, ...extensionArgs)
    assert.equal(applied.status, 0, applied.stderr)
    const extendedSource = readFileSync(other, 'utf8')
    assert.match(
      extendedSource,
      /import \{ read as invoke \} from '(?:\.\.\/)+bootstrap\/operations\/repository\/items\.server\.ts'/,
    )
    assert.equal(readFileSync(adapter, 'utf8'), imports + body)
    const rerun = run(name, ...extensionArgs)
    assert.equal(rerun.status, 0, rerun.stderr)
    assert.equal(readFileSync(other, 'utf8'), extendedSource)
  }
  const check = spawnSync(process.execPath, [resolve('scripts/operation/operation-contracts.ts')], {
    cwd,
    encoding: 'utf8',
  })
  assert.equal(check.status, 0, check.stderr)
  assert.match(
    readFileSync(operationFile('read-repository', '.functions.ts'), 'utf8'),
    /method: 'GET'/,
  )
})

void test('scaffold resolves transferred IDs by their registered contract and preserves source checks', (t) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'operation-transfer-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const folder = resolve(cwd, 'src/contexts/repository/contracts/operations/browse')
  mkdirSync(folder, { recursive: true })
  const file = resolve(folder, 'browse-resources.contract.ts')
  const id = 'explore.resources.browse'
  const source = `export const contract = { operationId: '${id}', authentication: 'required', input: v.never(), output: v.never() }`
  writeFileSync(file, source)
  const rpc = resolve(cwd, 'src/routes/functions/repository/browse/browse-resources.functions.ts')
  const run = (operation, intent, ...flags) =>
    spawnSync(
      process.execPath,
      [
        resolve('scripts/operation/operation-scaffold.ts'),
        'repository',
        operation,
        '--module=browse',
        '--id=' + intent,
        '--transport=rpc',
        '--authentication=required',
        ...flags,
      ],
      { cwd, encoding: 'utf8' },
    )

  const preview = run('browse-resources', id, '--dry-run')
  assert.equal(preview.status, 0, preview.stderr)
  assert.match(preview.stdout, /reuse .*browse-resources.contract.ts/)
  assert.equal(existsSync(rpc), false)
  assert.match(run('other', id).stderr, /Duplicate operationId/)
  for (const invalid of ['explore.resources.other', 'repository.other']) {
    assert.match(run('other', invalid).stderr, /Specify --id/)
  }
  assert.equal(existsSync(resolve(folder, 'other.contract.ts')), false)
  const generated = run('browse-resources', id)
  assert.equal(generated.status, 0, generated.stderr)
  const first = readFileSync(rpc, 'utf8')
  assert.match(first, /browse-resources.contract.ts/)
  const repeated = run('browse-resources', id)
  assert.equal(repeated.status, 0, repeated.stderr)
  assert.equal(readFileSync(rpc, 'utf8'), first)
  assert.equal(readFileSync(file, 'utf8'), source)
})

void test('transferred contracts reuse the published RPC and HTTP handlers on dry-run', () => {
  for (const [context, module, operation, id, ...options] of [
    ['iam', 'addresses', 'list-addresses', 'account.address.list', '--transport=rpc'],
    [
      'repository',
      'digest-subscription',
      'digest-subscription',
      'conversation.digestSubscription.read',
      '--transport=rpc',
    ],
    [
      'iam',
      'directory',
      'list-my-accounts',
      'account.directory.listMine',
      '--transport=http',
      '--method=POST',
      '--path=/api/account/list-my-accounts',
      '--status=200',
    ],
    [
      'repository',
      'announcement',
      'announcement',
      'content.announcement.read',
      '--transport=http',
      '--method=POST',
      '--path=/api/content/announcements',
      '--status=200',
    ],
  ]) {
    const result = spawnSync(
      process.execPath,
      [
        resolve('scripts/operation/operation-scaffold.ts'),
        context,
        operation,
        '--module=' + module,
        '--id=' + id,
        '--authentication=required',
        '--dry-run',
        ...options,
      ],
      { encoding: 'utf8' },
    )
    assert.equal(result.status, 0, result.stderr)
    assert.equal(
      result.stdout.trim(),
      'reuse src/contexts/' +
        context +
        '/contracts/operations/' +
        module +
        '/' +
        operation +
        '.contract.ts',
    )
  }
})
