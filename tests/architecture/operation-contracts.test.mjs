import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { safeParse } from 'valibot'
import {
  isNewOperationId,
  operationTransport,
  readOperationContracts,
} from '../../scripts/operation/operation-contracts.ts'

void test('operation inputs report validation issues for null without throwing', async () => {
  const contracts = new Map(
    readOperationContracts().map(({ file, exportName }) => [file, exportName]),
  )
  for (const [file, name] of contracts) {
    const { input } = (await import(pathToFileURL(resolve(file)).href))[name]
    assert.equal(safeParse(input, null).success, false, file)
    assert.ok((await input['~standard'].validate(null)).issues?.length, file)
  }
})

void test('distinct operations can share a route but cannot reuse an ID or endpoint', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'contract-check-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const dir = join(cwd, 'src/contexts/catalog/contracts/operations/item')
  const routes = join(cwd, 'src/routes/api/items')
  mkdirSync(dir, { recursive: true })
  mkdirSync(routes, { recursive: true })
  const handlers = join(cwd, 'src/routes/api/handlers/catalog/item')
  const functions = join(cwd, 'src/routes/functions/catalog/item')
  mkdirSync(handlers, { recursive: true })
  mkdirSync(functions, { recursive: true })
  function contract(action, id, method) {
    const http = method ? `, http: {method: '${method}',path: '/api/items',status: 200}` : ''
    writeFileSync(
      join(dir, action + '.contract.ts'),
      `export const contract = {operationId:'${id}', authentication:'anonymous-allowed', input:v.never(), output:v.never()${http}}`,
    )
  }
  contract('list', 'catalog.item.list', 'GET')
  contract('create', 'catalog.item.create', 'POST')
  writeFileSync(
    join(routes, 'route.ts'),
    "import { GET, POST } from '../handlers/catalog/item/items.http.server.ts'; export const Route=createFileRoute('/api/items')({server:{handlers:{GET,POST}}})",
  )
  writeFileSync(
    join(handlers, 'items.http.server.ts'),
    ['GET', 'POST']
      .map((method) => `export function ${method}(){return new Response(null,{status:404})}`)
      .join('\n'),
  )
  const check = () =>
    spawnSync(process.execPath, [resolve('scripts/operation/operation-contracts.ts')], {
      cwd,
      encoding: 'utf8',
    })
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)
  contract('create', 'catalog.create', 'POST')
  assert.match(check().stderr, /invalid operationId/)
  contract('create', 'automation.followUp.run', 'POST')
  assert.match(check().stderr, /invalid operationId/)
  contract('create', 'catalog.item.create', 'POST')
  const orphan = join(functions, 'missing.functions.ts')
  writeFileSync(orphan, "import { contract } from './missing.contract.ts'")
  assert.match(check().stderr, /imports an unregistered operation contract/)
  rmSync(orphan)
  writeFileSync(
    join(dir, 'create.contract.ts'),
    "export const contract = {operationId:'catalog.item.create', authentication:'required', input:v.never()}",
  )
  assert.match(check().stderr, /missing output schema/)
  contract('create', 'catalog.item.create', 'POST')
  writeFileSync(
    join(dir, 'list.contract.ts'),
    "export const contract={operationId:'catalog.item.list',authentication:'anonymous-allowed',input:v.string(),output:v.string(),http:{method:'GET',path:'/api/items',status:200}}",
  )
  const imports =
    "import { contract } from '../../../../../contexts/catalog/contracts/operations/item/list.contract.ts'; import { list as perform } from '../../../../../bootstrap/operations/catalog/items.ts';"
  writeFileSync(
    join(handlers, 'items.http.server.ts'),
    imports +
      'export function GET({request}){return contractJsonEndpoint(request, contract, perform)} export function POST(){return new Response(null,{status:404})}',
  )
  const rpc =
    "export const list=createServerFn({method:'GET'}).validator(contract.input).handler(async({data})=>v.parse(contract.output,await perform(data)))"
  writeFileSync(
    join(functions, 'list.functions.ts'),
    imports.replaceAll('../../../../../', '../../../../') + rpc,
  )
  const shared = check()
  assert.equal(shared.status, 0, shared.stderr)
  const validate = (input) => {
    writeFileSync(
      join(functions, 'list.functions.ts'),
      "import * as v from 'valibot';" +
        imports.replaceAll('../../../../../', '../../../../') +
        rpc.replace('validator(contract.input)', 'validator(' + input + ')'),
    )
    return check()
  }
  const parsed = validate('v.parser(contract.input)')
  assert.equal(parsed.status, 0, parsed.stderr)
  for (const wrong of [
    'v.parser(contract.output)',
    'other.parser(contract.input)',
    'v.parser(contract.input, config)',
    '(data) => v.parse(contract.input, other)',
  ])
    assert.match(validate(wrong).stderr, /missing contract input validation/)
  writeFileSync(
    join(functions, 'list.functions.ts'),
    imports
      .replaceAll('../../../../../', '../../../../')
      .replace('list as perform', 'remove as perform') + rpc,
  )
  assert.match(check().stderr, /mismatched HTTP and RPC composition/)
  contract('create', 'catalog.item.create', 'GET')
  assert.match(check().stderr, /Duplicate HTTP operation/)
  contract('create', 'catalog.item.list')
  assert.match(check().stderr, /Duplicate operationId/)
})

void test('inventory checks the published intent from its active transport', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'operation-inventory-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const dir = 'src/contexts/catalog/contracts/operations/item/'
  mkdirSync(join(cwd, dir), { recursive: true })
  const adapter = 'src/routes/functions/catalog/item/change.functions.ts'
  mkdirSync(join(cwd, 'src/routes/functions/catalog/item'), { recursive: true })
  const schema = join(cwd, dir + 'change.contract.ts')
  const declaration = `import { createServerFn as rpc } from '@tanstack/react-start'
import { contract } from '../../../../contexts/catalog/contracts/operations/item/change.contract.ts'
export const change = rpc({ method: 'POST' }).validator(contract.input).handler(() => { throw Error() })`
  writeFileSync(join(cwd, adapter), declaration)
  writeFileSync(
    schema,
    "export const contract = {operationId:'catalog.item.change', authentication:'required', input:v.never(), output:v.never()}",
  )
  writeFileSync(
    join(cwd, 'operations.md'),
    [
      '<!-- operation-inventory -->',
      '| catalog/change | Command | RPC [change](' +
        adapter +
        ') | 契約 `catalog.item.change` | test |',
      '<!-- /operation-inventory -->',
    ].join('\n'),
  )
  const check = () =>
    spawnSync(
      process.execPath,
      [resolve('scripts/operation/operation-contracts.ts'), '--inventory', 'operations.md'],
      { cwd, encoding: 'utf8' },
    )
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)
  const inventoryPath = join(cwd, 'operations.md')
  const namedInventory = readFileSync(inventoryPath, 'utf8')
  for (const disposition of ['待遷移', '保留協定']) {
    writeFileSync(inventoryPath, namedInventory.replace('契約 `catalog.item.change`', disposition))
    assert.match(check().stderr, /requires a named source operation/)
  }
  writeFileSync(inventoryPath, namedInventory)
  writeFileSync(join(cwd, adapter), declaration.replace("'POST'", "'GET'"))
  assert.match(check().stderr, /command uses GET/)
  writeFileSync(
    join(cwd, adapter),
    declaration + "\nexport const extra = rpc({method:'GET'}).handler(() => 'ok')",
  )
  assert.match(check().stderr, /Unregistered entry points/)
  rmSync(schema)
  writeFileSync(
    join(cwd, adapter),
    "import { createServerFn as rpc } from '@tanstack/react-start'; export const change=rpc({method:'POST'}).handler(()=>'ok')",
  )
  assert.match(check().stderr, /missing registered operation catalog.item.change/)
})

void test('a published dispatcher checks each action ID and its RPC result against the request', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'operation-actions-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const folder = 'src/contexts/catalog/contracts/operations/item/'
  mkdirSync(join(cwd, folder), { recursive: true })
  const module = 'src/routes/functions/catalog/item/change.functions.ts'
  mkdirSync(join(cwd, 'src/routes/functions/catalog/item'), { recursive: true })
  const schema = join(cwd, folder + 'change.contract.ts')
  const definition = `const add = {operationId:'catalog.item.add', input: addInput, output: addResult}
const remove = {operationId:'catalog.item.remove', input: removeInput, output: removeResult}
const actions = {add, remove}
export const contract = {authentication:'anonymous-allowed',actions,input:variant,outputFor(input){return actions[input.action].output}}`
  const rpc = `import {createServerFn} from '@tanstack/react-start'
import { contract } from '../../../../contexts/catalog/contracts/operations/item/change.contract.ts'
export const run = createServerFn({method:'POST'}).validator(contract.input).handler(async({data})=>v.parse(contract.outputFor(data),await change(data)))`
  const inventory = [
    '<!-- operation-inventory -->',
    ...['add', 'remove'].map(
      (action) =>
        '| catalog/item/' +
        action +
        ' | Command | RPC [run](' +
        module +
        ') | 契約 `catalog.item.' +
        action +
        '` |',
    ),
    '<!-- /operation-inventory -->',
  ].join('\n')
  const inventoryPath = join(cwd, 'operations.md')
  writeFileSync(join(cwd, module), rpc)
  writeFileSync(schema, definition)
  writeFileSync(inventoryPath, inventory)
  const check = () =>
    spawnSync(
      process.execPath,
      [resolve('scripts/operation/operation-contracts.ts'), '--inventory', 'operations.md'],
      { cwd, encoding: 'utf8' },
    )
  const valid = check()
  assert.equal(valid.status, 0, valid.stderr)
  writeFileSync(inventoryPath, inventory.replace('catalog/item/remove |', 'catalog/item/add |'))
  assert.match(check().stderr, /contract action mismatch/)
  writeFileSync(
    inventoryPath,
    inventory
      .split('\n')
      .filter((line) => !line.includes('catalog/item/remove'))
      .join('\n'),
  )
  assert.match(check().stderr, /Missing inventory operation catalog.item.remove/)
  writeFileSync(inventoryPath, inventory)
  writeFileSync(
    join(cwd, module),
    rpc.replace('contract.outputFor(data)', 'contract.outputFor(otherInput)'),
  )
  assert.match(check().stderr, /handler must return validated output/)
  const checkedSelector =
    "import { operationOutputFor as selectOutput } from '../../../../core/operation/contract.ts'\n" +
    rpc.replace('contract.outputFor(data)', 'selectOutput(contract, data)')
  writeFileSync(join(cwd, module), checkedSelector)
  const sharedSelector = check()
  assert.equal(sharedSelector.status, 0, sharedSelector.stderr)
  for (const args of ['otherContract, data', 'contract, otherInput']) {
    writeFileSync(join(cwd, module), checkedSelector.replace('contract, data', args))
    assert.match(check().stderr, /handler must return validated output/)
  }
  const sameResult = definition
    .replace(', output: addResult', '')
    .replace(', output: removeResult', '')
    .replace('outputFor(input){return actions[input.action].output}', 'output: result')
  writeFileSync(schema, sameResult)
  writeFileSync(join(cwd, module), rpc.replace('contract.outputFor(data)', 'contract.output'))
  const shared = check()
  assert.equal(shared.status, 0, shared.stderr)
  writeFileSync(schema, sameResult.replace('input: addInput', 'input: addInput, output: addResult'))
  assert.match(check().stderr, /action shadows shared output schema/)
  writeFileSync(schema, definition.replace('catalog.item.remove', 'catalog.item.add'))
  assert.match(check().stderr, /Duplicate operationId/)
})

void test('new operations use current ownership even next to a transferred contract', () => {
  for (const [owner, module, old] of [
    ['iam', 'addresses', 'account'],
    ['repository', 'announcement', 'content'],
  ]) {
    const file = 'src/contexts/' + owner + '/contracts/operations/' + module + '/new.contract.ts'
    assert.equal(operationTransport(file), owner)
    assert.equal(isNewOperationId(owner, owner + '.' + module + '.add'), true)
    assert.equal(isNewOperationId(owner, old + '.' + module + '.add'), false)
  }
})

void test('Published IDs stay bound to their exact source contract and action', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'integration-contract-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const check = () =>
    spawnSync(process.execPath, [resolve('scripts/operation/operation-contracts.ts')], {
      cwd,
      encoding: 'utf8',
    })
  for (const [context, module, id] of [
    ['repository', 'actions/read-actions-usage', 'repository.read-actions-usage'],
    ['repository', 'repository/read-public-container', 'repository.readPublicRepositorySummary'],
    ['resource', 'knowledge-entry/knowledge-entry', 'knowledge.knowledgeEntry.publish'],
    ['resource', 'budget/budget', 'finance.budget.read'],
    ['resource', 'points/points', 'points.account.read'],
    [
      'iam',
      'read-receipt/discussion-announcement-read',
      'notification.discussionAnnouncementRead.read',
    ],
    ['iam', 'directory/read-public-summary', 'account.directory.readPublicSummary'],
    ['iam', 'ownership/manage-owners', 'account.owner.remove'],
    ['repository', 'announcement/announcement', 'content.announcement.read'],
    ['iam', 'reminder/source-reminder', 'notification.sourceReminder.list'],
    ['repository', 'inbox/read-inbox', 'notification.inbox.read'],
    ['repository', 'inbox/set-notice-state', 'notification.setNoticeState'],
    ['repository', 'subscription/read-subscription', 'notification.subscription.read'],
    ['repository', 'subscription/set-subscription', 'notification.subscription.set'],
    ['repository', 'browse/browse-resources', 'explore.resources.browse'],
    ['iam', 'all/list-global-resources', 'explore.resources.listGlobal'],
    ['iam', 'search/search-resources', 'explore.resources.search'],
    ['iam', 'group-binding/manage-group-binding', 'interaction.groupBinding.bind'],
    [
      'repository',
      'digest-subscription/digest-subscription',
      'conversation.digestSubscription.read',
    ],
  ]) {
    const file = 'src/contexts/' + context + '/contracts/operations/' + module + '.contract.ts'
    const original = readFileSync(file, 'utf8')
    mkdirSync(join(cwd, file, '..'), { recursive: true })
    writeFileSync(join(cwd, file), original.replace(id, id + '.extra'))
    assert.match(check().stderr, /invalid operationId/)
    const renamed = id.startsWith(context + '.')
      ? context + '.item.read'
      : id.replace(/^[^.]+/, context)
    writeFileSync(join(cwd, file), original.replace(id, renamed))
    assert.match(check().stderr, /invalid operationId/)
    rmSync(join(cwd, file))
  }
})
