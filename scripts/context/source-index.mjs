import { buildCatalog, sourceTier } from './catalog.mjs'
import { implementationMap } from './architecture-index.ts'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { isScript, moduleIndex, scanModule } from './module-index.ts'

async function withLanguageServer(root, use, toolRoot = root) {
  const server = spawn(join(toolRoot, 'node_modules/.bin/tsc'), ['--lsp', '--stdio'], {
    cwd: root,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const pending = new Map()
  let buffer = Buffer.alloc(0)
  let sequence = 0
  let failure

  function fail(error) {
    failure = error
    for (const request of pending.values()) request.reject(error)
    pending.clear()
  }
  function send(message) {
    const body = Buffer.from(JSON.stringify({ jsonrpc: '2.0', ...message }))
    server.stdin.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]))
  }
  server.on('error', fail)
  server.stdin.on('error', fail)
  server.on('exit', (code) => fail(new Error(`TypeScript 原生語言伺服器結束 (${code})`)))
  server.stdout.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    while (true) {
      const end = buffer.indexOf('\r\n\r\n')
      if (end < 0) return
      const length = Number(
        buffer
          .subarray(0, end)
          .toString()
          .match(/content-length: (\d+)/i)?.[1],
      )
      if (!Number.isSafeInteger(length) || length < 1) {
        fail(new Error('LSP 回傳無效的 Content-Length'))
        return
      }
      if (buffer.length < end + 4 + length) return
      const message = JSON.parse(buffer.subarray(end + 4, end + 4 + length))
      buffer = buffer.subarray(end + 4 + length)
      if (message.method && message.id !== undefined) {
        const result =
          message.method === 'workspace/configuration' ? message.params.items.map(() => null) : null
        send({ id: message.id, result })
      } else {
        const request = pending.get(message.id)
        pending.delete(message.id)
        if (message.error) request?.reject(new Error(message.error.message))
        else request?.resolve(message.result)
      }
    }
  })

  function request(method, params) {
    if (failure) return Promise.reject(failure)
    const id = ++sequence
    const timeout = setTimeout(() => {
      pending.delete(id)
      rejectRequest(new Error(`LSP 查詢逾時 (${method})`))
    }, 60_000)
    let rejectRequest
    return new Promise((resolve, reject) => {
      rejectRequest = reject
      pending.set(id, { resolve, reject })
      send({ id, method, params })
    }).finally(() => clearTimeout(timeout))
  }

  try {
    const rootUri = pathToFileURL(root).href
    await request('initialize', {
      processId: process.pid,
      rootUri,
      workspaceFolders: [{ uri: rootUri, name: 'repository' }],
      capabilities: {
        textDocument: { documentSymbol: { hierarchicalDocumentSymbolSupport: true } },
      },
    })
    send({ method: 'initialized', params: {} })
    return await use({
      async open(path) {
        const uri = pathToFileURL(join(root, path)).href
        const languageId = /\.[cm]?tsx?$/.test(path)
          ? path.endsWith('.tsx')
            ? 'typescriptreact'
            : 'typescript'
          : path.endsWith('.jsx')
            ? 'javascriptreact'
            : 'javascript'
        send({
          method: 'textDocument/didOpen',
          params: {
            textDocument: {
              uri,
              languageId,
              version: 1,
              text: readFileSync(join(root, path), 'utf8'),
            },
          },
        })
        return { uri }
      },
      close(textDocument) {
        send({ method: 'textDocument/didClose', params: { textDocument } })
      },
      request,
    })
  } finally {
    if (failure) {
      server.kill()
    } else {
      try {
        await request('shutdown')
        await new Promise((resolve) => {
          const timeout = setTimeout(() => server.kill(), 2000)
          server.once('exit', () => {
            clearTimeout(timeout)
            resolve()
          })
          send({ method: 'exit' })
        })
      } catch {
        server.kill()
      }
    }
  }
}

function compactSymbols(path, symbols, containers = []) {
  return (symbols ?? []).flatMap((symbol) => {
    const range = symbol.selectionRange ?? symbol.location?.range
    const line = range.start.line + 1
    const column = range.start.character + 1
    return [
      {
        id: path + ':' + line + ':' + column,
        name: [...containers, symbol.name].join('.'),
        kind: symbol.kind,
        line,
        column,
      },
      ...compactSymbols(path, symbol.children, [...containers, symbol.name]),
    ]
  })
}

export async function buildSourceIndex(root, stage, artifacts, entries, graph, source, previous) {
  const pack = readFileSync(join(artifacts, 'repomix.xml'), 'utf8')
  const provenance = new Map(entries)
  const paths = [...provenance.keys()]
  const packed = new Map()
  for (const match of pack.matchAll(/<file path="([^"]+)">([\s\S]*?)<\/file>/g)) {
    const [, name, content] = match
    const path = unescapeXml(name)
    if (!provenance.has(path) || packed.has(path))
      throw new Error('Unexpected Repomix path ' + path)
    const original = readFileSync(join(stage, path), 'utf8').replace(/\r\n/g, '\n')
    if (original.trim() !== unescapeXml(content).trim())
      throw new Error('Repomix source mismatch: ' + path)
    const end = match.index + match[0].length - '</file>'.length
    const lines = original
      .slice(0, original.length - original.trimStart().length)
      .split('\n').length
    packed.set(path, { start: end - content.length, end, firstLine: lines })
  }
  const syntax = new Map()
  const reusable = (path) =>
    previous?.files[path]?.sha256 === provenance.get(path) ? previous.files[path] : undefined
  let reusedAst = 0
  for (const path of paths.filter(isScript)) {
    const cached = reusable(path)
    if (cached?.syntax && cached.imports) {
      reusedAst++
      const imports = cached.imports
        .filter(({ fromGlob }) => !fromGlob)
        .map(({ target: _target, ...reference }) => reference)
      syntax.set(path, { ...cached.syntax, imports })
    } else syntax.set(path, scanModule(path, readFileSync(join(stage, path), 'utf8')))
  }
  const imports = moduleIndex(paths, syntax)
  const architecture = implementationMap(stage, paths, syntax)
  const files = new Map(
    paths.map((path) => [
      path,
      {
        sha256: provenance.get(path),
        tier: sourceTier(path),
        repomix: packed.get(path) ?? null,
        graph: [],
        ...(architecture[path] && { architecture: architecture[path] }),
        ...(syntax.has(path) && {
          syntax: {
            calls: syntax.get(path).calls,
            exports: syntax.get(path).exports,
            reexportsOnly: syntax.get(path).reexportsOnly,
          },
          imports: imports.get(path),
        }),
      },
    ]),
  )
  for (const path of paths) {
    if (
      ((isScript(path) && /^(src|mocks|scripts|tests)\//.test(path)) ||
        /(?:AGENTS\.md|\.rules)$/.test(path)) &&
      !packed.has(path)
    )
      throw new Error('Repomix lacks required source: ' + path)
  }
  for (const node of graph.nodes) files.get(node.source_file)?.graph.push(node.id)
  const pending = []
  let reusedLsp = 0
  for (const [path, entry] of files) {
    if (!syntax.has(path)) continue
    const cached = reusable(path)?.symbols
    if (cached) {
      entry.symbols = cached
      reusedLsp++
    } else pending.push([path, entry])
  }
  if (pending.length)
    await withLanguageServer(
      stage,
      async (lsp) => {
        for (const [path, entry] of pending) {
          const textDocument = await lsp.open(path)
          const symbols = await lsp.request('textDocument/documentSymbol', { textDocument })
          entry.symbols = compactSymbols(path, symbols)
          lsp.close(textDocument)
        }
      },
      root,
    )

  // Correlate only when Graphify and LSP name and location agree uniquely.
  const symbolLinks = new Map()
  for (const node of graph.nodes) {
    const line = Number(/^L(\d+)/.exec(node.source_location)?.[1])
    const label = node.label?.replace(/\(\)$/, '')
    const matches = files
      .get(node.source_file)
      ?.symbols?.filter((symbol) => symbol.line === line && symbol.name.split('.').at(-1) === label)
    if (matches?.length === 1) symbolLinks.set(node.id, matches[0].id)
  }

  const catalog = buildCatalog(stage, source, files)
  catalog.symbolLinks = Object.fromEntries(symbolLinks)
  const write = (name, data) => writeFileSync(join(artifacts, name), JSON.stringify(data) + '\n')
  write('context-catalog.json', catalog)
  write('source-index.json', {
    provenance: source.sourceSha256,
    files: Object.fromEntries(files),
  })
  console.log(
    `AST 重用 ${reusedAst}/${syntax.size} 檔，LSP 符號重用 ${reusedLsp}/${syntax.size} 檔，Repomix 核對 ${packed.size} 檔`,
  )
}

function unescapeXml(value) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
  return value.replace(/&(amp|lt|gt|quot|apos);/g, (_, entity) => entities[entity])
}

function readArtifact(current, name) {
  return JSON.parse(readFileSync(join(current, name + '.json'), 'utf8'))
}

export function inspectSource(current, path, start, end) {
  const { provenance, files: index } = readArtifact(current, 'source-index')
  const catalog = readArtifact(current, 'context-catalog')
  if (!Object.hasOwn(index, path)) throw new Error(`索引中找不到 ${path}`)
  const entry = index[path]
  const last = start ? Math.min(end ?? start + 19, start + 19) : undefined
  const containsLine = ({ line }) => start === undefined || (line >= start && line <= last)
  let excerpt
  let excerptLine
  if (start !== undefined && entry.repomix) {
    const { start: xmlStart, end: xmlEnd, firstLine } = entry.repomix
    const lines = unescapeXml(
      readFileSync(join(current, 'repomix.xml'), 'utf8').slice(xmlStart, xmlEnd),
    ).split(/\r?\n/)
    const offset = Math.max(0, start - firstLine)
    const selected = lines.slice(offset, Math.max(0, last - firstLine + 1))
    if (selected.length) {
      excerpt = selected.join('\n').slice(0, 4000)
      excerptLine = firstLine + offset
    }
  }
  const graph = JSON.parse(readFileSync(join(current, 'graph.json'), 'utf8'))
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const selected = new Set(entry.graph)
  const relationships = (graph.links ?? graph.edges).filter(
    ({ source, target }) =>
      (selected.has(source) || selected.has(target)) &&
      !(selected.has(source) && selected.has(target)),
  )
  const guides = []
  for (let directory = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''; ;) {
    const guide = directory ? directory + '/AGENTS.md' : 'AGENTS.md'
    if (Object.hasOwn(catalog.guides, guide)) {
      for (let currentGuide = guide; currentGuide; currentGuide = catalog.guides[currentGuide])
        guides.unshift(currentGuide)
      break
    }
    if (!directory) break
    directory = directory.includes('/') ? directory.slice(0, directory.lastIndexOf('/')) : ''
  }
  const nodeRef = (id) => ({
    name: nodes.get(id)?.label,
    path: nodes.get(id)?.source_file,
    symbol: catalog.symbolLinks[id],
  })
  return {
    provenance,
    path,
    repomix: Boolean(entry.repomix),
    sha256: entry.sha256,
    tier: entry.tier,
    architecture: entry.architecture,
    guides,
    excerpt,
    excerptLine,
    exports: entry.syntax?.exports.slice(0, 15),
    calls: entry.syntax?.calls.filter(containsLine).slice(0, 15),
    consumers: catalog.dependencies[path]?.slice(0, 15),
    imports: entry.imports?.filter(containsLine).slice(0, 15),
    symbols: entry.symbols?.filter(containsLine).slice(0, 20),
    relationships: relationships.slice(0, 15).map(({ source, target, relation, confidence }) => ({
      from: nodeRef(source),
      to: nodeRef(target),
      relation,
      confidence,
    })),
    counts: {
      imports: entry.imports?.length,
      symbols: entry.symbols?.length,
      relationships: relationships.length,
    },
  }
}

export function queryCatalog(current, term, scope) {
  const catalog = readArtifact(current, 'context-catalog')
  const pathOf = (match) => (typeof match === 'string' ? match : match.path)
  const matchesScope = (path) => !scope || path === scope || path.startsWith(scope + '/')
  const priorities = ['contract', 'implementation', 'verification', 'support']
  const rank = (match) => priorities.indexOf(sourceTier(pathOf(match)))
  function result(key, evidence) {
    const selected = evidence.filter((match) => matchesScope(pathOf(match)))
    return {
      provenance: catalog.provenance,
      key,
      term,
      scope,
      total: selected.length,
      matches: selected.toSorted((a, b) => rank(a) - rank(b)).slice(0, 25),
    }
  }
  if (Object.hasOwn(catalog.contexts, term)) {
    const context = catalog.contexts[term]
    if (matchesScope(context.charter))
      return { provenance: catalog.provenance, term, scope, context }
    return result('contexts', [])
  }
  for (const key of ['owners', 'operations', 'capabilities', 'contextDependencies']) {
    if (!Object.hasOwn(catalog[key], term)) continue
    return result(key, catalog[key][term])
  }
  const matches = [
    ...catalog.routes.filter(({ routeId }) => routeId === term),
    ...catalog.resources.filter(({ collection }) => collection === term),
  ]
  if (matches.length) {
    const collection = Object.hasOwn(catalog.collections, term)
      ? catalog.collections[term]
      : undefined
    const found = result('routes-and-resources', matches)
    if (collection && found.matches.some(({ collection }) => collection === term)) {
      found.ruleCandidates = collection.rules.map((i) => catalog.rules[i])
      found.indexCandidates = collection.indexes.map((i) => catalog.indexes[i])
    }
    return found
  }
  const { files } = readArtifact(current, 'source-index')
  const symbols = Object.entries(files).flatMap(([path, entry]) =>
    (entry.symbols ?? [])
      .filter(({ id, name }) => id === term || name === term || name.split('.').at(-1) === term)
      .map((symbol) => ({ path, owner: entry.architecture?.owner, tier: entry.tier, ...symbol })),
  )
  if (symbols.length) {
    const graph = new Map()
    for (const [node, id] of Object.entries(catalog.symbolLinks)) {
      const nodes = graph.get(id) ?? []
      nodes.push(node)
      graph.set(id, nodes)
    }
    const found = result('symbols', symbols)
    found.matches = found.matches.map((symbol) => ({
      ...symbol,
      graph: graph.get(symbol.id) ?? [],
    }))
    return found
  }
  if (scope) return result('catalog', [])
}

export function traceImports(publication, from, to, includeTypes = false) {
  const { files, provenance } = readArtifact(publication, 'source-index')
  const catalog = readArtifact(publication, 'context-catalog')
  function endpoints(term) {
    if (Object.hasOwn(files, term)) return [term]
    const paths = new Set(
      catalog.routes.filter(({ routeId }) => routeId === term).map(({ path }) => path),
    )
    for (const { path } of Object.hasOwn(catalog.capabilities, term)
      ? catalog.capabilities[term]
      : [])
      paths.add(path)
    for (const { path, collection } of catalog.resources) if (collection === term) paths.add(path)
    if (!paths.size) throw new Error('索引中找不到 ' + term)
    return [...paths]
  }
  const destinations = new Set(endpoints(to))
  const queue = endpoints(from).map((path) => ({ path, names: null, previous: null }))
  const stateKey = ({ path, names }) => JSON.stringify([path, names])
  const seen = new Set(queue.map(stateKey))
  for (const state of queue) {
    const { path, names } = state
    if (destinations.has(path)) {
      const hops = []
      for (let cursor = state; cursor.previous; cursor = cursor.previous) hops.unshift(cursor.edge)
      return {
        provenance,
        kind: includeTypes ? 'module-imports' : 'runtime-module-imports',
        from,
        to,
        hops,
        destination: path,
        owner: files[path].architecture?.owner,
      }
    }
    const imports = files[path].imports ?? []
    const explicit = new Set(
      imports.flatMap(({ bindings }) =>
        (bindings ?? [])
          .filter(({ typeOnly }) => includeTypes || !typeOnly)
          .map(({ exported }) => exported),
      ),
    )
    for (const { target, line, bindings, typeOnly, fromGlob } of imports) {
      if (!target || !Object.hasOwn(files, target)) continue
      if (typeOnly && !includeTypes) continue
      const selected = bindings?.filter((binding) => {
        if (!includeTypes && binding.typeOnly) return false
        if (!names) return true
        if (binding.name !== 'AllButDefault') return names.includes(binding.exported)
        const exports = files[target].syntax?.exports ?? []
        return names.some(
          (name) =>
            name !== 'default' &&
            !explicit.has(name) &&
            (exports.includes(name) || exports.includes('*')),
        )
      })
      if ((bindings?.length || names) && !selected?.length) continue
      const named = selected?.flatMap(({ name }) =>
        name === 'AllButDefault' && names
          ? names.filter((name) => name !== 'default' && !explicit.has(name))
          : [name],
      )
      const nextNames =
        files[target].syntax?.reexportsOnly &&
        named?.length &&
        !named.some((name) => ['NamespaceObject', 'All', 'AllButDefault'].includes(name))
          ? [...new Set(named)].sort()
          : null
      const next = {
        path: target,
        names: nextNames,
        previous: state,
        edge: {
          path,
          target,
          line,
          bindings: selected,
          typeOnly,
          fromGlob,
          owner: files[path].architecture?.owner,
        },
      }
      const key = stateKey(next)
      if (seen.has(key)) continue
      seen.add(key)
      queue.push(next)
    }
  }
  return { provenance, from, to, hops: null }
}

export async function locateSymbol(root, path, line, column, method = 'definition', newName) {
  if (!isScript(path)) throw new Error('LSP 只支援 TypeScript 與 JavaScript 來源')
  return withLanguageServer(root, async (lsp) => {
    const textDocument = await lsp.open(path)
    const range = { line: line - 1, character: column - 1 }
    const found = await lsp.request('textDocument/' + method, {
      textDocument,
      position: range,
      ...(method === 'references' && { context: { includeDeclaration: true } }),
      ...(method === 'rename' && { newName }),
    })
    if (method === 'hover') {
      const contents = Array.isArray(found?.contents) ? found.contents : [found?.contents]
      return contents
        .filter(Boolean)
        .map((part) => (typeof part === 'string' ? part : part.value))
        .join('\n')
        .slice(0, 4000)
    }
    const normalize = (uri, span) => {
      const path = relative(root, fileURLToPath(uri))
      const line = span.start.line + 1
      const column = span.start.character + 1
      return { path, line, column, id: path + ':' + line + ':' + column }
    }
    if (method === 'rename') {
      const changes = [
        ...Object.entries(found?.changes ?? {}).flatMap(([uri, edits]) =>
          edits.map(({ range, newText }) => ({ ...normalize(uri, range), newText })),
        ),
        ...(found?.documentChanges ?? []).flatMap((change) =>
          (change.edits ?? []).map(({ range, newText }) => ({
            ...normalize(change.textDocument.uri, range),
            newText,
          })),
        ),
      ]
      return { total: changes.length, matches: changes.slice(0, 40) }
    }
    const locations = (Array.isArray(found) ? found : found ? [found] : []).map((location) =>
      normalize(
        location.uri ?? location.targetUri,
        location.range ?? location.targetSelectionRange,
      ),
    )
    return { total: locations.length, matches: locations.slice(0, 40) }
  })
}
