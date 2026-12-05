import { featureRoutes } from '../generate/feature-routes.ts'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { findPackageJSON, isBuiltin } from 'node:module'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseSync } from 'vite'
import { references } from './module-references.ts'
import { checkModuleCycles, referencedModule } from './module-graph.ts'

export function verifyArchitecture(
  root = resolve('src/contexts'),
  planned?: ReadonlyMap<string, string>,
  removed: readonly string[] = [],
) {
  const contexts = new Set(
    existsSync(root)
      ? readdirSync(root, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
      : [],
  )
  for (const path of planned?.keys() ?? []) {
    const [name, ...pieces] = relative(root, resolve(path)).split(sep)
    if (name !== '..' && pieces.length > 0) contexts.add(name)
  }
  const overlay = new Map(Array.from(planned ?? [], ([file, text]) => [resolve(file), text]))
  const removedFiles = new Set(removed.map((file) => resolve(file)))
  const textOf = (file: string) => overlay.get(file) ?? readFileSync(file, 'utf8')
  function targetOf(name: string, source: string) {
    if (name.startsWith('@/')) return resolve(root, '..', name.slice(2))
    if (name.startsWith('.') || isAbsolute(name)) return resolve(dirname(source), name)
    if (isBuiltin(name)) return undefined
    // 套件可用裸名稱，本機模組使用相對路徑；未知別名回報錯誤。
    const manifest = findPackageJSON(name, pathToFileURL(source))
    assert.ok(manifest, `無法解析 ${name}`)
    if (manifest.includes(sep + 'node_modules' + sep)) return undefined
    throw new Error(`本機套件請使用相對路徑：${name}`)
  }

  let count = 0
  const scopes: { name: string | null; base: string }[] = Array.from(contexts, (name) => ({
    name,
    base: resolve(root, name),
  }))
  const routes = resolve(root, '../routes')
  if (planned || existsSync(routes)) scopes.push({ name: null, base: routes })
  const integrations = resolve(root, '../integrations')
  if (planned || existsSync(integrations)) scopes.push({ name: null, base: integrations })
  const composition = resolve(root, '../composition')
  if (planned || existsSync(composition)) scopes.push({ name: null, base: composition })
  if (!planned) {
    for (const retired of ['../platform', 'rich-menu', 'tools']) {
      const path = resolve(root, retired)
      assert.ok(
        !existsSync(path) ||
          readdirSync(path, { recursive: true, withFileTypes: true }).every((entry) =>
            entry.isDirectory(),
          ),
        `${path} 的能力應由具名 Integration 或業務 Context 維護`,
      )
    }
  }
  const sharedUI = new Map([
    [resolve(root, '../shadcn'), ['shadcn']],
    [resolve(root, '../layouts'), ['layouts', 'shadcn']],
  ])
  for (const base of sharedUI.keys())
    if (planned || existsSync(base)) scopes.push({ name: null, base })

  function checkCompositionCalls(value: unknown, source: string) {
    if (!value || typeof value !== 'object') return
    const node = value as Record<string, unknown>
    if (node.type === 'CallExpression') {
      const callee = node.callee as { name?: string; property?: { name?: string } }
      const name = callee.name ?? callee.property?.name
      assert.ok(
        name !== 'fetch' && name !== 'useMutation' && name !== 'mutationOptions',
        `${source} → ${name} 應由領域 UI 管理`,
      )
    }
    for (const child of Object.values(node)) checkCompositionCalls(child, source)
  }
  const modules = new Map<string, (typeof scopes)[number]>()
  const pending = new Set<string>()
  for (const scope of scopes) {
    const local = existsSync(scope.base)
      ? readdirSync(scope.base, { recursive: true, encoding: 'utf8' })
      : []
    for (const file of [...local.map((entry) => resolve(scope.base, entry)), ...overlay.keys()]) {
      if (
        !file.startsWith(scope.base + sep) ||
        !/\.(?:[cm]?ts|tsx)$/.test(file) ||
        removedFiles.has(file)
      )
        continue
      modules.set(file, scope)
      // A removed registration can still have an inbound edge from any retained file.
      if (!planned || removedFiles.size || overlay.has(file)) pending.add(file)
    }
  }
  // Audit application bootstrap files and reject unowned source directories in both disk and proposed trees.
  const app = resolve(root, '..')
  const bootstrap = new Set(['router.tsx', 'start.ts', 'routeTree.gen.ts'])
  const appFiles = existsSync(app)
    ? readdirSync(app, { recursive: true, encoding: 'utf8' }).map((path) => resolve(app, path))
    : []
  for (const file of [...appFiles, ...overlay.keys()]) {
    if (
      !file.startsWith(app + sep) ||
      !/\.(?:[cm]?[jt]s|[jt]sx)$/.test(file) ||
      removedFiles.has(file) ||
      modules.has(file)
    )
      continue
    assert.ok(bootstrap.has(relative(app, file)), '原始碼缺少架構所有者：' + file)
    modules.set(file, { name: null, base: app })
    if (!planned || removedFiles.size || overlay.has(file)) pending.add(file)
  }
  const edges = new Map<string, Set<string>>()
  for (const source of pending) {
    const { name, base } = modules.get(source)!
    const file = relative(base, source)
    const imports = new Set<string>()
    edges.set(source, imports)
    const [layer, side] = file.split(sep)
    if (name) {
      assert.ok(
        ['domain', 'application', 'contracts', 'composition', 'ui', 'tests', 'adapters'].includes(
          layer,
        ),
        '未登記的 Context 層級：' + source,
      )
      if (layer === 'adapters')
        assert.ok(side === 'in' || side === 'out', 'Adapter 方向不明：' + source)
    }
    const sourceText = textOf(source)
    const parsed = parseSync(source, sourceText)
    if (parsed.errors.length) throw parsed.errors
    if (name && file === 'contracts/index.ts')
      assert.ok(
        parsed.module.staticExports.some((declaration) => declaration.entries.length > 0),
        '公開契約入口必須匯出實際契約：' + source,
      )
    const routeUI = base === routes && file.endsWith('.tsx') && layer !== 'api'
    if (base === routes && layer === '_workspace' && file !== '_workspace/-workspace-shell.tsx') {
      for (const declaration of parsed.module.staticImports) {
        const module = declaration.moduleRequest.value
        for (const entry of declaration.entries) {
          const symbol = entry.importName.name
          const ownsShell =
            module.endsWith('/layouts/workspace-layout') ||
            (module === '@tanstack/react-query' &&
              ['QueryClient', 'QueryClientProvider'].includes(symbol ?? '')) ||
            (module.endsWith('/iam/ui') && symbol === 'MiniAppAccess')
          assert.ok(!ownsShell, source + ' 應繼承工作區外框、Session 與查詢快取')
        }
      }
    }
    const sharedDependencies = sharedUI.get(base)
    if (routeUI || sharedDependencies) checkCompositionCalls(parsed.program, source)
    for (const expression of references(parsed.program)) {
      const ref = expression as { value?: unknown; glob?: boolean } | undefined
      const message = `${source} → ${ref?.value ?? '執行時組合的路徑'}`
      assert.ok(typeof ref?.value === 'string', message)
      if (ref.glob) {
        assert.ok(
          source === resolve(composition, 'line-events.server.ts') &&
            ref.value === '../contexts/*/adapters/in/*.line.ts',
          message,
        )
        for (const candidate of modules.keys()) {
          const match = relative(root, candidate)
            .replaceAll(sep, '/')
            .match(/^([^/]+)\/adapters\/in\/([^/]+)\.line\.ts$/)
          if (!match) continue
          const operation = match[1] + '.' + match[2]
          const contract = resolve(app, '../docs/features', operation + '.json')
          assert.ok(
            (overlay.has(contract) || existsSync(contract)) &&
              JSON.parse(textOf(contract)).chat &&
              textOf(candidate).startsWith('// feature:new registration ' + operation + '\n'),
            '未登記 LINE 入口 ' + candidate,
          )
          imports.add(candidate)
          pending.add(candidate)
        }
        continue
      }
      assert.ok(
        !/^(?:better-auth|pg|node:sqlite|(?:@tanstack\/[^/]*sqlite-persistence))(?:\/|$)/.test(ref.value),
        `${message} 領域資料使用 Firestore`,
      )
      if (base === composition || base === routes) {
        assert.ok(
          !/^(?:@line\/(?:bot-sdk|liff)|firebase-admin)(?:\/|$)/.test(ref.value),
          `${message} 應透過具名 Integration`,
        )
      }
      const target = targetOf(ref.value, source)
      const [localLayer, targetSide] = target ? relative(base, target).split(sep) : []
      if (name && layer === 'adapters' && localLayer === 'adapters') {
        assert.ok(side === targetSide, message)
      }
      if (name && ['domain', 'application', 'contracts'].includes(layer)) {
        assert.ok(
          localLayer === layer ||
            (layer === 'application' && (localLayer === 'domain' || localLayer === 'contracts')),
          message,
        )
      }
      if (!target) continue
      const destination = referencedModule(
        target,
        (path) => modules.has(path) || removedFiles.has(path),
      )
      if (destination) {
        if (relative(root, destination).split(sep)[1] === 'tests')
          assert.ok(name && layer === 'tests', message)

        assert.ok(!removedFiles.has(destination), `${message} 仍引用預定移除的檔案`)
        // TanStack emits a type augmentation back to the router for its registration.
        if (!(
          source === resolve(app, 'routeTree.gen.ts') &&
          destination === resolve(app, 'router.tsx') &&
          parsed.module.staticImports.some(
            (imp) =>
              imp.moduleRequest.value === ref.value && imp.entries.every((entry) => entry.isType),
          )
        ))
          imports.add(destination)
        pending.add(destination)
      }
      const [owner, ...parts] = relative(root, target).split(sep)
      if (sharedDependencies)
        assert.ok(owner === '..' && sharedDependencies.includes(parts[0]), message)
      if (name && layer === 'ui') {
        assert.ok(
          !/\.server(?:\.|$)/.test(target) &&
            !['routes', 'layouts'].includes(parts[0]) &&
            !(localLayer === 'adapters' && targetSide === 'out') &&
            localLayer !== 'composition',
          message,
        )
      }
      if (base === integrations) {
        const foundationUI = parts[0] === 'shadcn'
        const browserUI = /(?:^|[/\\])ui(?:[/\\]|\.tsx$)/.test(file)
        // Vite removes these guarded dynamic imports from production and verifies the bundle.
        const lineMockEntry =
          owner === '..' &&
          parts[0] === '..' &&
          parts[1] === 'mocks' &&
          ['line/api.server.ts', 'line/messaging/delivery/enqueue.server.ts'].includes(
            file.replaceAll(sep, '/'),
          ) &&
          sourceText.includes('__LINE_LOCAL_MOCK__')
        assert.ok(
          owner === '..' &&
            (parts[0] === 'integrations' || (browserUI && foundationUI) || lineMockEntry),
          message,
        )
        if (browserUI) assert.ok(!/\.server(?:\.|$)/.test(target), message)
      }
      if ((routeUI || (name && layer === 'ui')) && parts[0] === 'integrations')
        assert.ok(!/\.server(?:\.|$)/.test(target), message)
      if (owner === '..' || owner === name) continue
      const entry = parts.join('/')
      const publicUI =
        ['ui', 'ui/index', 'ui/index.ts', 'ui/index.tsx'].includes(entry) &&
        destination &&
        /^ui[/\\]index\.tsx?$/.test(relative(resolve(root, owner), destination))
      const serverEntry =
        destination && parts[0] === 'composition' && destination.endsWith('.server.ts')
          ? textOf(destination).split('\n', 1)[0]
          : undefined
      const publicServer = serverEntry === '/** @publicServerContract */'
      const publicContract =
        destination === resolve(root, owner, 'contracts/index.ts') &&
        ['contracts', 'contracts/index', 'contracts/index.ts', 'contracts/index.js'].includes(
          parts.join('/'),
        )
      if (base === composition) {
        assert.ok(publicContract || (file.endsWith('.server.ts') && publicServer), message)
        continue
      }
      if (name === null) {
        const generatedOperation = sourceText
          .split('\n', 1)[0]
          .match(/^\/\/ feature:new registration (.+)$/)?.[1]
        const operation = generatedOperation?.startsWith(owner + '.')
          ? generatedOperation.slice(owner.length + 1)
          : undefined
        const module = entry.replace(/\.tsx?$/, '')
        let registeredRoute: string | undefined
        if (operation && base === routes && /^[a-z][a-z0-9-]*$/.test(operation)) {
          const contract = resolve(app, '../docs/features', owner + '.' + operation + '.json')
          if (overlay.has(contract) || existsSync(contract)) {
            const decision = JSON.parse(textOf(contract))
            if (decision.context === owner && decision.operation === operation) {
              const locations = featureRoutes(decision)
              registeredRoute = routeUI ? locations.page : locations.http
            }
          }
        }
        const registeredEntry =
          registeredRoute &&
          source === resolve(app, '..', registeredRoute) &&
          operation &&
          (routeUI
            ? [
                `ui/${operation}`,
                `ui/${operation}.query`,
                `adapters/in/${operation}.functions`,
              ].includes(module)
            : base === routes &&
              layer === 'api' &&
              module === `adapters/in/${operation}.http.server`)
        const httpRoute =
          base === routes &&
          layer === 'api' &&
          serverEntry ===
            `/** @publicHttpRoute /${file
              .replaceAll(sep, '/')
              .replace(/\.ts$/, '')
              .replace(/\/index$/, '/')} */`
        assert.ok(publicContract || publicUI || registeredEntry || httpRoute, message)
        continue
      }
      if (layer === 'ui' && publicUI) continue
      assert.ok(
        publicContract ||
          (publicServer &&
            (layer === 'tests' ||
              (file.endsWith('.server.ts') && ['adapters', 'composition'].includes(layer)))),
        message,
      )
    }
    count++
  }
  checkModuleCycles(edges)
  return { contexts: contexts.size, count }
}

if (import.meta.main) {
  const { contexts, count } = verifyArchitecture(resolve(process.argv[2] ?? 'src/contexts'))
  console.log('已檢查 ' + contexts + ' 個上下文、' + count + ' 個 TypeScript 檔案')
}
