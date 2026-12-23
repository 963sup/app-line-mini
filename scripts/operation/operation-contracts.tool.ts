import { contractKey, layerRoot } from './operation-context-path.tool.ts'
import assert from 'node:assert/strict'
import { existsSync, globSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, relative, resolve } from 'node:path'
import { parseSync } from 'vite'

export interface ContractMetadata {
  file: string
  id: string
  endpoint?: string
  status?: number
  action?: string
  selectsOutput?: boolean
  rpcOutput?: boolean
  authentication: string
  placeholder: boolean
  exportName: string
}

/** Fields selected by the scaffold's ESTree shape checks. */
interface SyntaxNode {
  left?: SyntaxNode
  right?: SyntaxNode
  operator?: string
  type: string
  start: number
  name: string
  value: string | number | null
  callee?: SyntaxNode
  arguments?: Array<SyntaxNode>
  argument?: SyntaxNode
  property?: SyntaxNode
  body: SyntaxNode & Array<SyntaxNode>
  declaration?: SyntaxNode
  id: SyntaxNode
  source: { value: string }
  specifiers: Array<SyntaxNode>
  params?: Array<SyntaxNode>
  properties: Array<PropertyNode>
  computed: boolean
  method: boolean
  key?: SyntaxNode
  init?: SyntaxNode
  expression?: SyntaxNode
  declarations?: Array<SyntaxNode>
  importKind?: string
  local: SyntaxNode
  imported?: SyntaxNode
  object?: SyntaxNode
  elements?: Array<SyntaxNode>
}

interface PropertyNode extends Omit<SyntaxNode, 'value'> {
  value: SyntaxNode
}

function* nodes(value: unknown): Generator<SyntaxNode> {
  if (!value || typeof value !== 'object') return
  if ('type' in value && typeof value.type === 'string') yield value as SyntaxNode
  for (const child of Object.values(value)) yield* nodes(child)
}

export function syntax(file: string) {
  const parsed = parseSync(file, readFileSync(file, 'utf8'))
  assert.equal(parsed.errors.length, 0, file + ' 無法解析')
  return [...nodes(parsed.program)]
}

export function property(object: SyntaxNode | undefined, key: string | undefined) {
  return object && Array.isArray(object.properties)
    ? object.properties.find((p) => (p.key?.name ?? p.key?.value) === key)?.value
    : undefined
}

export function* readApiRoutes() {
  for (const file of globSync([
    'src/interfaces/routes/api/**/{route,index}.{ts,tsx}',
    'src/interfaces/webhooks/*/route.ts',
  ]).sort()) {
    const ast = syntax(file)
    const route = ast.find(
      (n) => n.type === 'CallExpression' && n.callee?.callee?.name === 'createFileRoute',
    )
    const path = route?.callee?.arguments?.[0]?.value
    const handlers = property(property(route?.arguments?.[0], 'server'), 'handlers')
    assert.ok(
      typeof path === 'string' && handlers?.type === 'ObjectExpression',
      file + ' 無法辨識路由或 handlers',
    )
    yield { file, ast, path, handlers }
  }
}

type ApiRoute = ReturnType<typeof readApiRoutes> extends Generator<infer Route> ? Route : never

/** New IDs name their source Context. Published IDs are checked against their exact contract instead. */
export function isNewOperationId(context: string, id: string): boolean {
  return (
    id.startsWith(context + '.') &&
    /^[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9]*$/.test(id)
  )
}

const accountSummary =
  'src/contexts/organization/contracts/operations/directory/read-public-summary.contract.ts'
const publicSummary =
  'src/contexts/repository/contracts/operations/repository/read-public-container.contract.ts'
// Published two-part and pre-transfer IDs are exceptions only for the listed file and action.
const publishedIds = new Map([
  [
    'src/contexts/resource/contracts/operations/file/extract-work-items.contract.ts',
    new Map([['', 'content.file.extractWorkItems']]),
  ],
  [
    'src/contexts/resource/contracts/operations/file/read-files.contract.ts',
    new Map([
      ['list', 'content.file.list'],
      ['history', 'content.file.history'],
    ]),
  ],
  [
    'src/contexts/resource/contracts/operations/file/write-file.contract.ts',
    new Map([
      ['create', 'content.file.create'],
      ['revise', 'content.file.revise'],
    ]),
  ],
  [
    'src/contexts/resource/contracts/operations/budget/budget.contract.ts',
    new Map([
      ['create', 'finance.budget.create'],
      ['read', 'finance.budget.read'],
      ['list', 'finance.allocation.list'],
      ['setCheckoutRate', 'finance.budget.setCheckoutRate'],
      ['adjust', 'finance.budget.adjust'],
      ['allocate', 'finance.allocation.allocate'],
      ['reclaim', 'finance.allocation.reclaim'],
      ['readHistorical', 'finance.allocation.readHistorical'],
      ['recover', 'finance.allocation.recover'],
    ]),
  ],
  [
    'src/contexts/resource/contracts/operations/disbursement/disbursement.contract.ts',
    new Map([
      ['history', 'finance.request.history'],
      ['recipients', 'finance.reward.recipients'],
      ['submit', 'finance.request.submit'],
      ['read', 'finance.request.read'],
      ['reconcile', 'finance.disbursement.reconcile'],
      ['list', 'finance.request.list'],
      ['approve', 'finance.request.approve'],
      ['reject', 'finance.request.reject'],
      ['withdraw', 'finance.request.withdraw'],
      ['grant', 'finance.reward.grant'],
      ['reverse', 'finance.disbursement.reverse'],
    ]),
  ],
  [
    'src/contexts/resource/contracts/operations/expense-claim/expense-claim.contract.ts',
    new Map([
      ['personal', 'finance.expenseClaim.personal'],
      ['createDraft', 'finance.expenseClaim.createDraft'],
      ['updateDraft', 'finance.expenseClaim.updateDraft'],
      ['attachReceipt', 'finance.expenseClaim.attachReceipt'],
      ['submitPersonal', 'finance.expenseClaim.submitPersonal'],
      ['approvePersonal', 'finance.expenseClaim.approvePersonal'],
      ['rejectPersonal', 'finance.expenseClaim.rejectPersonal'],
      ['summarize', 'finance.expenseClaim.summarize'],
      ['read', 'finance.expenseClaim.read'],
      ['list', 'finance.expenseClaim.list'],
      ['submit', 'finance.expenseClaim.submit'],
      ['approve', 'finance.expenseClaim.approve'],
      ['reject', 'finance.expenseClaim.reject'],
    ]),
  ],
  [
    'src/contexts/resource/contracts/operations/points/points.contract.ts',
    new Map([
      ['list', 'points.account.list'],
      ['read', 'points.account.read'],
      ['create', 'points.program.create'],
      ['authorize', 'points.authorization.set'],
      ['grant', 'points.transaction.grant'],
      ['deduct', 'points.transaction.deduct'],
      ['reverse', 'points.transaction.reverse'],
    ]),
  ],
  [publicSummary, new Map([['', 'repository.readPublicRepositorySummary']])],
  [
    'src/contexts/repository/contracts/operations/actions/read-actions-usage.contract.ts',
    new Map([['', 'repository.read-actions-usage']]),
  ],
  [
    'src/contexts/resource/contracts/operations/knowledge-entry/knowledge-entry.contract.ts',
    new Map([
      ['read', 'knowledge.knowledgeEntry.read'],
      ['draft', 'knowledge.knowledgeEntry.draft'],
      ['verify', 'knowledge.knowledgeEntry.verify'],
      ['publish', 'knowledge.knowledgeEntry.publish'],
      ['withdraw', 'knowledge.knowledgeEntry.withdraw'],
    ]),
  ],

  [
    'src/contexts/repository/contracts/operations/browse/browse-resources.contract.ts',
    new Map([['', 'explore.resources.browse']]),
  ],
])

// A transfer retains its exact transport namespace regardless of the ID prefix.
// Other modules under the same owner continue to use the current Context.
const retainedTransport = new Map<string, string>()
function retainContracts(
  owner: string,
  transport: string,
  files: Record<string, Record<string, string>>,
) {
  for (const [module, actions] of Object.entries(files)) {
    const file = 'src/contexts/' + owner + '/contracts/operations/' + module + '.contract.ts'
    assert.ok(!publishedIds.has(file), 'Duplicate published contract: ' + file)
    publishedIds.set(file, new Map(Object.entries(actions)))
    retainedTransport.set(file, transport)
  }
}

retainContracts('iam', 'account', {
  'all/list-global-resources': { '': 'explore.resources.listGlobal' },
})
retainContracts('social', 'account', {
  'follow/set-follow': { '': 'account.profile.setFollow' },
  'profile/read-public-profile': { '': 'account.profile.readPublic' },
})
retainContracts('workforce', 'repository', {
  'activity/list-eligible': { '': 'repository.activity.listEligible' },
  'activity/read-own-active': { '': 'repository.activity.readOwnActive' },
  'activity/repository-activity': {
    checkIn: 'repository.activity.checkIn',
    checkOut: 'repository.activity.checkOut',
    list: 'repository.activity.list',
    participation: 'repository.activity.participation',
  },
})
retainContracts('workforce', 'resource', {
  'human/human': {
    approveCorrection: 'resource.human.approveCorrection',
    approveLeave: 'resource.human.approveLeave',
    cancelCorrection: 'resource.human.cancelCorrection',
    cancelLeave: 'resource.human.cancelLeave',
    cancelMovement: 'resource.human.cancelMovement',
    correctParticipation: 'resource.human.correctParticipation',
    endBreak: 'resource.human.endBreak',
    list: 'resource.human.list',
    rejectCorrection: 'resource.human.rejectCorrection',
    rejectLeave: 'resource.human.rejectLeave',
    requestLeave: 'resource.human.requestLeave',
    startBreak: 'resource.human.startBreak',
  },
})
retainContracts('notification', 'repository', {
  'subscription/read-subscription': { '': 'notification.subscription.read' },
  'subscription/set-subscription': { '': 'notification.subscription.set' },
  'inbox/read-inbox': { '': 'notification.inbox.read' },
  'inbox/set-notice-state': { '': 'notification.setNoticeState' },
})
retainContracts('gist', 'account', {
  'gists/gists': {
    list: 'account.gist.list',
    create: 'account.gist.create',
    edit: 'account.gist.update',
    delete: 'account.gist.delete',
  },
})
retainContracts('channel', 'account', {
  'ownership/manage-group-binding': {
    bind: 'interaction.groupBinding.bind',
    inspect: 'interaction.groupBinding.inspect',
    remove: 'interaction.groupBinding.remove',
    'set-state': 'interaction.groupBinding.setState',
    'set-capability': 'interaction.groupBinding.setCapability',
  },
})
retainContracts('iam', 'account', {
  'profile/user-profile': { '': 'account.profile.update' },
  'profile/update-locale': { '': 'account.profile.setInterfaceLocale' },
  'profile/delete-profile': { '': 'account.profile.delete' },
  'profile/update-status': {
    'set-status': 'account.profileStatus.set',
    'clear-status': 'account.profileStatus.clear',
  },
})
retainContracts('notification', 'account', {
  'read-receipt/discussion-announcement-read': {
    read: 'notification.discussionAnnouncementRead.read',
    mark: 'notification.discussionAnnouncementRead.mark',
  },
})
retainContracts('notification', 'account', {
  'reminder/source-reminder': {
    list: 'notification.sourceReminder.list',
    read: 'notification.sourceReminder.read',
    subscribe: 'notification.sourceReminder.subscribe',
    cancel: 'notification.sourceReminder.cancel',
    mark: 'notification.sourceReminder.mark',
  },
})
retainContracts('iam', 'account', {
  'search/search-resources': { '': 'explore.resources.search' },
})
retainContracts('social', 'account', {
  'sponsors/sponsors': {
    list: 'account.sponsorPage.list',
    listBookmarks: 'account.sponsorBookmark.list',
    publish: 'account.sponsorPage.publish',
    unpublish: 'account.sponsorPage.unpublish',
    bookmark: 'account.sponsorBookmark.add',
    removeBookmark: 'account.sponsorBookmark.remove',
  },
})
retainContracts('organization', 'account', {
  'addresses/list-addresses': { '': 'account.address.list' },
  'directory/list-my-accounts': { '': 'account.directory.listMine' },
  'directory/read-account': { '': 'account.directory.read' },
  'directory/read-public-summary': { '': 'account.directory.readPublicSummary' },
  'governance/read-governance': { '': 'account.governance.read' },
  'ownership/manage-owners': {
    createOrganization: 'account.organization.create',
    visibilityOrganization: 'account.organization.setVisibility',
    renameOrganization: 'account.organization.rename',
    deleteOrganization: 'account.organization.delete',
    inspectOrganization: 'account.organization.inspect',
    createEnterprise: 'account.enterprise.create',
    visibilityEnterprise: 'account.enterprise.setVisibility',
    renameEnterprise: 'account.enterprise.rename',
    deleteEnterprise: 'account.enterprise.delete',
    inspectEnterprise: 'account.enterprise.inspect',
    grant: 'account.owner.grant',
    remove: 'account.owner.remove',
    transfer: 'account.owner.transfer',
  },
  'slugs/slugs': {
    read: 'account.slug.read',
    change: 'account.slug.change',
    resolve: 'account.slug.resolve',
  },
  'team/manage-teams': {
    'creation-policy': 'account.team.setCreationPolicy',
    create: 'account.team.create',
    visibility: 'account.team.setVisibility',
    rename: 'account.team.rename',
    delete: 'account.team.delete',
    'set-parent': 'account.team.setParent',
    affiliate: 'account.enterpriseAffiliation.attach',
    detach: 'account.enterpriseAffiliation.detach',
    link: 'account.enterpriseTeamLink.create',
    unlink: 'account.enterpriseTeamLink.delete',
  },
  'username/change-username': { '': 'account.username.change' },
  'username/read-username': { '': 'account.username.read' },
  'username/resolve-username': { '': 'account.username.resolve' },
})
retainContracts('organization', 'iam', {
  'membership/change-owner-eligibility': {
    'membership-visibility': 'iam.member.setVisibility',
    'add-member': 'iam.member.add',
    'remove-member': 'iam.member.remove',
  },
  'membership/change-team-membership': {
    grant: 'iam.teamMembership.grant',
    revoke: 'iam.teamMembership.revoke',
  },
  'membership/read-members': { '': 'iam.membership.list' },
})
retainContracts('repository', 'content', {
  'announcement/announcement': {
    inbox: 'content.announcement.inbox',
    markRead: 'content.announcement.markRead',
    feed: 'content.announcement.feed',
    read: 'content.announcement.read',
    publish: 'content.announcement.publish',
    revise: 'content.announcement.revise',
    list: 'content.announcement.list',
    withdraw: 'content.announcement.withdraw',
  },
})
retainContracts('notification', 'line-messaging', {
  'digest-subscription/digest-subscription': {
    read: 'conversation.digestSubscription.read',
    subscribe: 'conversation.digestSubscription.subscribe',
    cancel: 'conversation.digestSubscription.cancel',
  },
})

/** Resolve the retained bootstrap composition namespace for a source-relative contract path. */
export function operationTransport(file: string): string {
  return retainedTransport.get(contractKey(file)) ?? contractKey(file).split('/')[2]
}

export function contractExportName(operation: string) {
  assert.match(
    operation,
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    'Expected kebab-case operation: ' + operation,
  )
  return operation.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase()) + 'Contract'
}

function checkContractImports(operations: Array<ContractMetadata>) {
  const contracts = new Map(operations.map((op) => [resolve(op.file), op]))
  for (const file of globSync('{src,tests}/**/*.{ts,tsx}')) {
    const text = readFileSync(file, 'utf8')
    if (!text.includes('.contract')) continue
    const imports = new Map<string, Set<string>>()
    const aliases = []
    const parsed = parseSync(file, text)
    assert.equal(parsed.errors.length, 0, file + ' 無法解析')
    for (const node of parsed.program.body) {
      if (node.type !== 'ImportDeclaration') continue
      const source = node.source.value
      if (!/\.contract(?:\.ts)?$/.test(source)) continue
      if (!source.startsWith('.') && !source.startsWith('@/')) continue
      const path = source.startsWith('@/')
        ? resolve('src', source.slice(2))
        : resolve(dirname(file), source)
      const op = contracts.get(path.replace(/\.ts$/, '') + '.ts')
      assert.ok(op, file + ' imports an unregistered operation contract: ' + source)
      for (const spec of node.specifiers) {
        if (spec.type !== 'ImportSpecifier') continue
        const name = spec.imported.type === 'Identifier' ? spec.imported.name : spec.imported.value
        assert.notEqual(name, 'contract', file + ' must import ' + op.exportName)
        if (name !== op.exportName) continue
        const owners = imports.get(name) ?? new Set<string>()
        const owner = contractKey(op.file).split('/')[2]
        owners.add(owner)
        imports.set(name, owners)
        if (spec.local.name !== name) aliases.push({ name, owner, local: spec.local.name })
      }
    }
    for (const { name, owner, local } of aliases) {
      const qualified = owner + name[0].toUpperCase() + name.slice(1)
      assert.ok(
        (imports.get(name)?.size ?? 0) > 1 && local === qualified,
        file + ' unexpected contract alias: ' + local + ' for ' + name,
      )
    }
  }
}

export function readOperationContracts(): Array<ContractMetadata> {
  const ids = new Map()
  const endpoints = new Map()
  const operations = []
  for (const file of globSync('src/**/*.contract.ts').sort()) {
    assert.match(
      contractKey(file),
      /^src\/contexts\/[^/]+\/contracts\/operations\/.+\.contract\.ts$/,
      'Operation Contract must belong to its context contracts',
    )
    const ast = syntax(file)
    const variables = new Map<string, SyntaxNode>()
    for (const node of ast[0].body.flatMap(
      (statement) => (statement.declaration ?? statement).declarations ?? [],
    )) {
      let value = node.init
      while (value && ['TSAsExpression', 'TSSatisfiesExpression'].includes(value.type))
        value = value.expression
      if (value) variables.set(node.id.name, value)
    }
    const declarations = ast
      .filter((node) => node.type === 'ExportNamedDeclaration')
      .flatMap((node) => node.declaration?.declarations ?? [])
      .map((node) => ({ name: node.id.name, object: variables.get(node.id.name) }))
      .filter(({ object }) => property(object, 'operationId') || property(object, 'actions'))
    assert.equal(declarations.length, 1, file + ' requires one exported operation contract')
    const { name: exportName, object } = declarations[0]
    assert.equal(
      exportName,
      contractExportName(basename(contractKey(file), '.contract.ts')),
      file + ' invalid contract export',
    )
    const authentication = property(object, 'authentication')?.value
    assert.ok(
      authentication === 'required' || authentication === 'anonymous-allowed',
      file + ' missing actor policy',
    )
    const actions = property(object, 'actions')
    assert.ok(property(object, 'input'), file + ' missing input schema')
    const selectsOutput = Boolean(actions && property(object, 'outputFor'))
    const commonOutput = property(object, 'output')
    assert.ok(selectsOutput || commonOutput, file + ' missing output schema')
    assert.ok(!(selectsOutput && commonOutput), file + ' ambiguous output schema')
    const http = property(object, 'http')
    let endpoint: string | undefined
    let status: number | undefined
    if (http) {
      const method = property(http, 'method')?.value
      const path = property(http, 'path')?.value
      const httpStatus = property(http, 'status')?.value
      assert.ok(
        typeof method === 'string' &&
          ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(method) &&
          typeof path === 'string' &&
          path.startsWith('/api/') &&
          typeof httpStatus === 'number' &&
          Number.isInteger(httpStatus) &&
          httpStatus >= 200 &&
          (httpStatus < 300 || (method === 'GET' && httpStatus === 302)),
        file + ' invalid HTTP metadata',
      )
      endpoint = method + ' ' + path
      status = httpStatus
      assert.ok(!endpoints.has(endpoint), 'Duplicate HTTP operation ' + endpoint)
      endpoints.set(endpoint, file)
    }
    let variants: Array<[string | undefined, SyntaxNode | undefined]> = [[undefined, object]]
    if (actions) {
      const map = actions.type === 'Identifier' ? variables.get(actions.name) : actions
      assert.ok(
        map?.type === 'ObjectExpression' && map.properties.length,
        file + ' missing action table',
      )
      variants = map.properties.map((entry) => {
        const name = entry.key?.name ?? entry.key?.value
        assert.ok(
          typeof name === 'string' && name && !entry.computed && !entry.method,
          file + ' invalid action mapping',
        )
        return [
          name,
          entry.value.type === 'Identifier' ? variables.get(entry.value.name) : entry.value,
        ]
      })
    }
    // The published follow-up endpoint and IDs survive the transfer to Repository.Issue.
    const followUp =
      contractKey(file) ===
      'src/contexts/repository/contracts/operations/issue/follow-up.contract.ts'
    if (followUp) {
      assert.equal(endpoint, 'POST /api/automation/follow-ups')
      assert.equal(status, 200)
      assert.equal(authentication, 'required')
      assert.deepEqual(
        variants
          .map(([name]) => name)
          .sort((left, right) =>
            (left ?? '') < (right ?? '') ? -1 : (left ?? '') > (right ?? '') ? 1 : 0,
          ),
        ['read', 'run'],
      )
    }
    const published = publishedIds.get(contractKey(file))
    if (published) {
      assert.equal(
        authentication,
        contractKey(file) === publicSummary || contractKey(file) === accountSummary
          ? 'anonymous-allowed'
          : 'required',
      )
      for (const action of published.keys())
        assert.ok(
          variants.some(([name]) => (name ?? '') === action),
          file + ' missing published action ' + action,
        )
    }
    for (const [action, variant] of variants) {
      const requiredId = followUp ? 'automation.followUp.' + action : published?.get(action ?? '')
      const id = property(variant, 'operationId')?.value
      assert.ok(
        typeof id === 'string' &&
          (requiredId ? id === requiredId : isNewOperationId(contractKey(file).split('/')[2], id)),
        file + ' invalid operationId',
      )
      assert.ok(!ids.has(id), 'Duplicate operationId ' + id + ': ' + ids.get(id) + ', ' + file)
      ids.set(id, file)
      const input = property(variant, 'input')
      const output = property(variant, 'output')
      assert.ok(input, file + ' missing input schema')
      if (actions && commonOutput) assert.ok(!output, file + ' action shadows shared output schema')
      assert.ok(output || commonOutput, file + ' missing output schema')
      const placeholder = [input, output ?? commonOutput].every(
        (schema) => schema?.callee?.property?.name === 'never',
      )
      operations.push({
        file,
        id,
        endpoint,
        authentication,
        placeholder,
        exportName,
        action,
        selectsOutput,
        rpcOutput: Boolean(property(object, 'rpcOutput')),
        status,
      })
    }
  }
  return operations
}

// Published IDs and bootstrap namespaces survive ownership changes.
export function adapterDirectory(context: string, capability: string) {
  if (
    context === 'organization' &&
    [
      'addresses',
      'directory',
      'governance',
      'ownership',
      'slugs',
      'team',
      'username',
      'membership',
    ].includes(capability)
  )
    return 'iam'
  if (context === 'notification' && ['inbox', 'subscription'].includes(capability))
    return 'repository'
  if (
    (context === 'notification' && ['reminder', 'read-receipt'].includes(capability)) ||
    (context === 'social' && ['follow', 'sponsors', 'profile'].includes(capability)) ||
    (context === 'channel' && capability === 'ownership')
  )
    return 'iam'
  if (context === 'gist' && capability === 'gists') return 'iam'
  if (context !== 'resource') return context
  if (['file', 'knowledge-entry'].includes(capability)) return 'resource/information'
  if (['budget', 'disbursement', 'expense-claim', 'points'].includes(capability))
    return 'resource/financial'
  return context
}

function operationRpc(contract: string) {
  const [, , context, , , capability] = contractKey(contract).split('/')
  return contractKey(contract)
    .replace(
      'src/contexts/' + context + '/contracts/operations/',
      layerRoot(context) +
        '/adapters/inbound/functions/' +
        adapterDirectory(context, capability) +
        '/',
    )
    .replace('.contract.ts', '.functions.ts')
}

export function inspectOperationWiring(
  {
    file,
    endpoint,
    authentication,
    placeholder,
    exportName,
    selectsOutput,
    rpcOutput,
  }: ContractMetadata,
  requireComposition = false,
  routesByPath?: ReadonlyMap<string, Array<ApiRoute>>,
): { module: string; symbol: string } | undefined {
  const rpc = operationRpc(file)
  if (rpcOutput)
    assert.ok(
      endpoint && existsSync(rpc) && !selectsOutput,
      file + ' requires both transports for rpcOutput',
    )
  let http
  let handlerName
  if (endpoint) {
    const [method, path] = endpoint.split(' ')
    const matches = routesByPath
      ? (routesByPath.get(path) ?? [])
      : [...readApiRoutes()].filter((route) => route.path === path)
    assert.equal(matches.length, 1, file + ' requires one route for ' + path)
    const [{ file: route, ast, handlers: handler }] = matches
    const local = property(handler, method)?.name
    assert.ok(local, route + ' missing named handler for ' + method)
    const declaration = ast.find(
      (n) => n.type === 'ImportDeclaration' && n.specifiers.some((s) => s.local.name === local),
    )
    handlerName = declaration?.specifiers.find((s) => s.local.name === local)?.imported?.name
    assert.ok(declaration && handlerName, route + ' missing named HTTP adapter import')
    http = resolve(dirname(route), declaration.source.value)
    if (!existsSync(http)) http += '.ts'
  }
  assert.ok(endpoint || existsSync(rpc), file + ' missing transport')
  const compositions = []
  for (const adapter of [existsSync(rpc) ? rpc : undefined, http].filter(
    (path) => path !== undefined,
  )) {
    const ast = syntax(adapter)
    function namedImport(source: string, symbol: string) {
      for (const node of ast) {
        if (node.type !== 'ImportDeclaration' || node.importKind === 'type') continue
        const path = node.source.value
        const target = path.startsWith('.')
          ? resolve(dirname(adapter), path).replace(/\.ts$/, '')
          : path
        if (target === source) {
          const spec = node.specifiers.find(
            (s) => s.imported?.name === symbol && s.importKind !== 'type',
          )
          if (spec) return spec.local.name
        }
      }
    }
    const binding = namedImport(resolve(file).replace(/\.ts$/, ''), exportName)
    let execution
    if (adapter === http) {
      const fn: SyntaxNode | undefined = ast.find(
        (n) => n.type === 'ExportNamedDeclaration' && n.declaration?.id.name === handlerName,
      )?.declaration
      assert.ok(fn, http + ' missing exported handler ' + handlerName)
      if (requireComposition)
        assert.equal(
          fn.body.body.length,
          1,
          http + ' cannot extend a handler with additional statements',
        )
      const result = fn.body.body.find((n) => n.type === 'ReturnStatement')?.argument
      if (placeholder) {
        assert.ok(
          fn.body.body.length === 1 &&
            result?.type === 'NewExpression' &&
            result.callee?.name === 'Response' &&
            result.arguments?.[0]?.value === null &&
            property(result.arguments[1], 'status')?.value === 404,
          http + ' unfinished handler must refuse requests',
        )
        continue
      }
      assert.ok(
        binding &&
          result?.callee?.name === 'contractJsonEndpoint' &&
          result.arguments?.[1]?.name === binding,
        http + ' must return the contract response',
      )
      if (requireComposition) {
        const currentEndpoint = namedImport(
          resolve('src/infrastructure/http/response/http-json-endpoint.server'),
          'contractJsonEndpoint',
        )
        assert.ok(
          currentEndpoint &&
            result.callee.name === currentEndpoint &&
            result.arguments[0]?.name === 'request',
          http + ' cannot extend custom request handling',
        )
      }
      execution = result.arguments[2]
    } else {
      const chains = ast.filter(
        (n) =>
          n.type === 'CallExpression' &&
          n.callee?.property?.name === 'handler' &&
          n.callee.object?.callee?.property?.name === 'validator',
      )
      assert.equal(chains.length, 1, rpc + ' requires exactly one contract-bound server function')
      const [chain] = chains
      assert.ok(binding, rpc + ' missing contract-bound server function')
      const schema = (n: SyntaxNode | undefined, key: string) =>
        n?.type === 'MemberExpression' && n.object?.name === binding && n.property?.name === key
      if (requireComposition) {
        const middleware = chain.callee?.object?.callee?.object
        const core = middleware?.callee?.object
        const items = middleware?.arguments?.[0]?.elements
        const response = namedImport(
          resolve('src/infrastructure/http/middleware/http-server-function-middleware.adapter'),
          'operationResponse',
        )
        assert.ok(
          core?.callee?.name === namedImport('@tanstack/react-start', 'createServerFn') &&
            middleware?.callee?.property?.name === 'middleware' &&
            items?.length === 1 &&
            response &&
            items[0]?.name === response,
          adapter + ' cannot automatically extend custom RPC middleware',
        )
      }
      const validator = chain.callee?.object?.arguments?.[0]
      assert.ok(validator, rpc + ' missing validator')
      const parse = validator.type === 'ArrowFunctionExpression' ? validator.body : validator
      const inputSchema = parse.arguments?.[0]
      // An RPC can intersect business input with transport-specific session data.
      // That mapping requires explicit handling when extending to another transport.
      const intersection =
        !requireComposition &&
        inputSchema?.type === 'Identifier' &&
        ast.find((n) => n.type === 'VariableDeclarator' && n.id.name === inputSchema.name)?.init
      const valibot = ast
        .find((n) => n.type === 'ImportDeclaration' && n.source.value === 'valibot')
        ?.specifiers.find((spec) => spec.type === 'ImportNamespaceSpecifier')?.local.name
      const scoped =
        intersection &&
        valibot &&
        intersection.callee?.object?.name === valibot &&
        intersection.callee.property?.name === 'intersect' &&
        intersection.arguments?.[0]?.elements?.some((n) => schema(n, 'input'))
      assert.ok(
        schema(validator, 'input') ||
          (valibot &&
            parse.callee?.object?.name === valibot &&
            (schema(inputSchema, 'input') || scoped) &&
            (parse === validator
              ? parse.callee.property?.name === 'parser' && parse.arguments?.length === 1
              : parse.callee.property?.name === 'parse' &&
                validator.params?.length === 1 &&
                validator.params[0].type === 'Identifier' &&
                parse.arguments?.length === 2 &&
                parse.arguments[1].type === 'Identifier' &&
                parse.arguments[1].name === validator.params[0].name)),
        rpc + ' missing contract input validation',
      )
      const handler = chain.arguments?.[0]
      assert.ok(handler?.body, rpc + ' missing handler body')
      execution = handler.body
      if (placeholder) {
        assert.ok(
          Array.isArray(execution.body) &&
            execution.body.length === 1 &&
            execution.body[0].type === 'ThrowStatement',
          rpc + ' unfinished handler must refuse requests',
        )
        continue
      }
      const outputSchema = execution.arguments?.[0]
      const outputSelector = namedImport(
        resolve('src/core/operation/operation-contract.core'),
        'operationOutputFor',
      )
      const selectsFromRequest =
        outputSelector &&
        outputSchema?.type === 'CallExpression' &&
        outputSchema.callee?.name === outputSelector &&
        outputSchema.arguments?.length === 2 &&
        outputSchema.arguments[0]?.name === binding &&
        outputSchema.arguments[1]?.name === 'data'
      assert.ok(
        execution.callee?.property?.name === 'parse' &&
          (selectsFromRequest ||
            (selectsOutput
              ? schema(outputSchema?.callee, 'outputFor') &&
                outputSchema?.arguments?.[0]?.name === 'data'
              : schema(outputSchema, rpcOutput ? 'rpcOutput' : 'output'))),
        rpc + ' handler must return validated output',
      )
    }
    let principal: string | undefined
    if (authentication === 'required') {
      principal = namedImport(resolve('src/bootstrap/bootstrap-public.server'), 'withPrincipal')
      assert.ok(
        principal &&
          [...nodes(execution)].some(
            (n) => n.type === 'CallExpression' && n.callee?.name === principal,
          ),
        adapter + ' missing authenticated principal',
      )
    }
    if (requireComposition || (endpoint && existsSync(rpc))) {
      const invocation: SyntaxNode | undefined =
        adapter === http ? execution : execution.arguments?.[1]?.argument
      const call: SyntaxNode | undefined = adapter === http ? invocation?.body : invocation
      if (authentication === 'required') {
        const requestArg: SyntaxNode | undefined = call?.arguments?.[0]
        const input: string | undefined = adapter === http ? invocation?.params?.[0]?.name : 'data'
        assert.ok(
          principal &&
            call?.callee?.name === principal &&
            input &&
            call.arguments?.length === 3 &&
            call.arguments[1].name === input &&
            (adapter === http
              ? requestArg?.name === 'request'
              : requestArg?.callee?.name ===
                (requireComposition
                  ? namedImport('@tanstack/react-start/server', 'getRequest')
                  : 'getRequest')),
          adapter + ' cannot extend custom principal or input mapping',
        )
      } else if (adapter !== http) {
        assert.ok(
          invocation?.arguments?.length === 1 && invocation.arguments[0]?.name === 'data',
          adapter + ' cannot extend custom input mapping',
        )
      }
      const local: string | undefined =
        authentication === 'required'
          ? call?.arguments?.[2]?.name
          : adapter === http
            ? invocation?.name
            : invocation?.callee?.name
      const contextComposition = resolve('src/bootstrap/operations', operationTransport(file)) + '/'
      const declaration: SyntaxNode | undefined = ast.find(
        (node) =>
          node.type === 'ImportDeclaration' &&
          resolve(dirname(adapter), node.source.value).startsWith(contextComposition) &&
          node.specifiers.some((spec) => spec.local.name === local && spec.imported?.name),
      )
      assert.ok(declaration, adapter + ' missing direct shared composition binding')
      const symbol: string | undefined = declaration.specifiers.find(
        (spec) => spec.local.name === local && spec.imported?.name,
      )?.imported?.name
      assert.ok(symbol, adapter + ' missing direct shared composition binding')
      compositions.push({
        module: resolve(dirname(adapter), declaration.source.value).replace(/\.ts$/, '') + '.ts',
        symbol,
      })
    }
  }
  if (compositions.length === 2)
    assert.deepEqual(
      compositions[0],
      compositions[1],
      file + ' mismatched HTTP and RPC composition',
    )
  return compositions[0]
}

// Published platform protocols and compatibility adapters are not new business operations.
const retainedProtocols = new Set([
  'account/firebase.exchangeToken',
  'account/session.create',
  'account/session.end',
  'app/cron.retry',
  'app/webhook.receive',
  'telegram/identity.verify',
  'content/file.download',
  'contract/recognizeUpload',
  'interaction/groupBinding/http',
  'repository/issueTemplate.recognizeUpload',
])

// A trace to an old scenario must never imply current executable coverage.
function checkVerification(file: string, intent: string, evidence: string) {
  const message = intent + ' invalid verification source: ' + evidence
  if (evidence === 'Pending') return
  const pending = evidence.startsWith('Pending · ')
  if (pending) {
    assert.ok(evidence.slice('Pending · '.length).trim(), message)
  } else {
    assert.match(evidence, /^Current · \[[^\]]+\]\([^\s)#]+\)$/, message)
  }
  for (const [, href] of evidence.matchAll(/\]\(([^)]+)\)/g)) {
    if (pending && href.startsWith('https://')) continue
    const path = decodeURIComponent(href.split('#')[0])
    assert.ok(path && !path.startsWith('/') && !path.includes(':'), message)
    const target = resolve(dirname(file), path)
    assert.ok(existsSync(target) && statSync(target).isFile(), message)
    assert.ok(!relative(process.cwd(), realpathSync(target)).startsWith('..'), message)
    if (!pending) assert.match(path, /\.(test|spec)\.[cm]?[jt]sx?$/, message)
  }
}

function checkInventory(
  file: string,
  operations: Array<ContractMetadata>,
  routes: Array<ApiRoute>,
) {
  const entries = new Map()
  function record(module: string, name: string, method: string) {
    const key = resolve(module) + '#' + name
    assert.ok(!entries.has(key), 'Duplicate entry point: ' + key)
    entries.set(key, method)
  }
  for (const { file: route, path, handlers } of routes) {
    for (const handler of handlers.properties) {
      const method = handler.key?.name ?? handler.key?.value
      assert.ok(typeof method === 'string', route + ' invalid HTTP method')
      record(route, method + ' ' + path, method)
    }
  }
  for (const module of globSync('src/**/*.{ts,tsx}')) {
    if (
      /\/tests\/|\.test\.[^.]+$/.test(module) ||
      !readFileSync(module, 'utf8').includes('createServerFn')
    )
      continue
    const ast = syntax(module)
    const imports = ast
      .filter((n) => n.type === 'ImportDeclaration' && n.source.value === '@tanstack/react-start')
      .flatMap((n) => n.specifiers)
    const names = new Set(
      imports
        .filter((spec) => spec.imported?.name === 'createServerFn')
        .map((spec) => spec.local.name),
    )
    const namespaces = new Set(
      imports
        .filter((spec) => spec.type === 'ImportNamespaceSpecifier')
        .map((spec) => spec.local.name),
    )
    const declarations = new Map<SyntaxNode, string>()
    for (const node of ast.filter((n) => n.type === 'VariableDeclarator')) {
      let call = node.init
      while (
        call?.type === 'CallExpression' &&
        call.callee?.type === 'MemberExpression' &&
        call.callee.object?.type === 'CallExpression'
      )
        call = call.callee.object
      if (call?.type === 'CallExpression') declarations.set(call, node.id.name)
    }
    for (const call of ast.filter((n) => n.type === 'CallExpression')) {
      const callee = call.callee
      assert.ok(callee, module + ' missing callee')
      if (
        !names.has(callee.name) &&
        !(
          callee.object &&
          namespaces.has(callee.object.name) &&
          callee.property?.name === 'createServerFn'
        )
      )
        continue
      const symbol = declarations.get(call)
      assert.ok(symbol, module + ' contains an unnamed server function')
      const method = property(call.arguments?.[0], 'method')
      assert.ok(
        !method || method.value === 'GET' || method.value === 'POST',
        module + '#' + symbol + ' needs an explicit RPC method',
      )
      record(module, symbol, method ? String(method.value) : 'GET')
    }
  }
  const documented = new Set()
  const known = new Map(operations.map((op) => [op.id, op]))
  const boundIds = new Set()
  for (const { intent, kind, transport, disposition, id } of operationRows(file)) {
    const contract = id ? known.get(id) : undefined
    if (id) assert.ok(contract, intent + ' missing registered operation ' + id)
    else
      assert.ok(
        disposition === 'Retain protocol' && retainedProtocols.has(intent),
        intent + ' requires a named source operation or an explicit retained protocol',
      )
    const links = [...transport.matchAll(/(HTTP|RPC) \[([^\]]+)\]\(([^)]+)\)/g)]
    assert.ok(links.length, intent + ' missing entry points')
    for (const [, mode, name, link] of links) {
      const module = resolve(dirname(file), decodeURIComponent(link))
      const key = module + '#' + name
      assert.ok(entries.has(key), intent + ' missing entry point ' + key)
      documented.add(key)
      if (kind === 'Command') assert.notEqual(entries.get(key), 'GET', intent + ' command uses GET')
      if (!id || !contract) continue
      boundIds.add(id)
      if (contract.action)
        assert.equal(
          intent.split('/').at(-1),
          contract.action,
          intent + ' contract action mismatch',
        )
      if (mode === 'RPC')
        assert.equal(
          module,
          resolve(operationRpc(contract.file)),
          intent + ' RPC contract mismatch',
        )
      else assert.equal(name, contract.endpoint, intent + ' HTTP contract mismatch')
    }
  }
  for (const id of known.keys()) assert.ok(boundIds.has(id), 'Missing inventory operation ' + id)
  assert.deepEqual(
    [...entries.keys()].filter((key) => !documented.has(key)),
    [],
    'Unregistered entry points in operation inventory',
  )
}

if (import.meta.main && process.argv[2] === '--available') {
  const [, , , id, endpoint] = process.argv
  for (const operation of readOperationContracts()) {
    assert.notEqual(operation.id, id, 'Duplicate operationId: ' + id)
    if (endpoint)
      assert.notEqual(operation.endpoint, endpoint, 'Duplicate HTTP endpoint: ' + endpoint)
  }
} else if (import.meta.main) {
  const operations = readOperationContracts()
  checkContractImports(operations)
  const inventory = process.argv[2] === '--inventory'
  const routes =
    inventory || operations.some(({ endpoint }) => endpoint) ? [...readApiRoutes()] : []
  const routesByPath = new Map<string, Array<ApiRoute>>()
  for (const route of routes) {
    const matches = routesByPath.get(route.path)
    if (matches) matches.push(route)
    else routesByPath.set(route.path, [route])
  }
  for (const operation of operations) inspectOperationWiring(operation, false, routesByPath)
  if (inventory) {
    checkInventory(process.argv[3], operations, routes)
    import('./operation-openapi.tool.ts')
      .then(async ({ auditGitHub, classifyReferenceFindings }) => {
        const result = await auditGitHub(routes, operations)
        if (process.env.CONTRACT_FIELDS === '1')
          for (const field of result.fields) console.log(JSON.stringify(field))
        for (const evidence of [...result.representations, ...result.exclusions])
          console.log(JSON.stringify(evidence))
        // checkInventory and inspectOperationWiring have already validated local bindings.
        const { blocking, referenceOnly } = classifyReferenceFindings(result.issues, true)
        for (const evidence of referenceOnly)
          console.log(JSON.stringify({ ...evidence, disposition: 'reference-only' }))
        const scopes = { direct: 0, adapted: 0, extension: 0, integration: 0 }
        for (const issue of result.issues) {
          scopes[issue.scope]++
          if (blocking.includes(issue)) console.error(JSON.stringify(issue))
        }
        console.log(
          JSON.stringify({
            revision: result.revision,
            checked: result.checked,
            matched: result.matched,
            findings: result.issues.length,
            blocking: blocking.length,
            referenceOnly: referenceOnly.length,
            excludedResponses: result.exclusions.length,
            representations: result.representations.length,
            fieldDifferences: result.fields.length,
            rejectedRequestFields: result.fields.filter(
              (f) => f.part === 'request' && f.gap === 'rejected',
            ).length,
            fixedRequestFields: result.fields.filter(
              (f) => f.part === 'request' && f.gap.startsWith('fixed to '),
            ).length,
            scopes,
          }),
        )
        if (blocking.length) process.exitCode = 1
      })
      .catch((error) => {
        console.error(error)
        process.exitCode = 1
      })
  }
}

export function* operationRows(file: string) {
  const source = readFileSync(file, 'utf8')
  const inventory =
    /<!-- operation-inventory -->\s*([\s\S]*?)\s*<!-- \/operation-inventory -->/.exec(source)
  assert.ok(inventory, file + ' missing operation inventory')
  for (const row of inventory[1].split('\n')) {
    if (!row.startsWith('|')) continue
    const cells = row.split('|').map((cell) => cell.trim())
    const [, intent, kind, transport, disposition, , evidence] = cells
    if (!['Query', 'Command', 'Protocol'].includes(kind)) continue
    assert.equal(cells.length, 8, intent + ' requires six inventory columns')
    checkVerification(file, intent, evidence)
    const id = disposition.match(/`([^`]+)`/)?.[1]
    yield { intent, kind, transport, disposition, id, evidence }
  }
}
