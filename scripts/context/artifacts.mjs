import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  lstatSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { run, runTogether } from '../run-command.ts'
import {
  buildSourceIndex,
  inspectSource,
  locateSymbol,
  queryCatalog,
  traceImports,
} from './source-index.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = join(root, '.data/repo-context')
const current = join(output, 'current')
const graphArtifacts = ['graph.json', 'graph.html', 'GRAPH_REPORT.md']
const artifactNames = [
  ...graphArtifacts,
  'repomix.xml',
  'source-index.json',
  'context-catalog.json',
]
const schemaVersion = 4
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

function included(path) {
  const parts = path.split('/')
  const basename = parts.at(-1)
  return (
    !parts.some((part) =>
      [
        '.git',
        '.data',
        'node_modules',
        'dist',
        'graphify-out',
        'test-results',
        'playwright-report',
      ].includes(part),
    ) &&
    (basename === '.env.example' || !/^\.env(?:\.|$)/i.test(basename)) &&
    !/^(?:\.npmrc|\.netrc|\.pypirc|id_(?:rsa|ed25519)|credentials(?:\.json)?|repomix-output\..*)$/i.test(
      basename,
    ) &&
    !/\.(?:pem|key|pfx|p12|sqlite(?:3)?|db)$/i.test(basename)
  )
}

function sourceSnapshot(stage, collectedEntries) {
  const listed = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
  const paths = [...new Set(listed.split('\0').filter((path) => path && included(path)))].sort()
  const entries = []
  const repository = realpathSync(root)
  for (const path of paths) {
    const source = join(root, path)
    if (!lstatSync(source, { throwIfNoEntry: false })?.isFile()) continue
    if (realpathSync(source) !== join(repository, path)) continue
    const bytes = readFileSync(source)
    entries.push([path, hash(bytes)])
    if (stage) {
      const destination = join(stage, path)
      mkdirSync(dirname(destination), { recursive: true })
      writeFileSync(destination, bytes)
    }
  }
  collectedEntries?.push(...entries)
  const dependencyFingerprint = hash(
    JSON.stringify(
      entries.filter(([path]) =>
        /(?:^|\/)(?:tsconfig[^/]*\.json|package\.json|pnpm-(?:lock|workspace)\.ya?ml)$/.test(path),
      ),
    ),
  )
  const indexFingerprint = hash(
    JSON.stringify(
      entries.filter(
        ([path]) =>
          path.startsWith('scripts/context/') || path === 'scripts/verify/module-references.ts',
      ),
    ),
  )
  const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  return {
    format: schemaVersion,
    dependencyFingerprint,
    indexFingerprint,
    revision: git('rev-parse', 'HEAD').trim(),
    sourceSha256: hash(JSON.stringify(entries)),
    fileCount: entries.length,
    tools: {
      graphify: scripts.graphify,
      repomix: scripts.repomix,
      ast: JSON.parse(readFileSync(join(root, 'node_modules/vite/package.json'), 'utf8')).version,
      languageServer: JSON.parse(
        readFileSync(join(root, 'node_modules/typescript/package.json'), 'utf8'),
      ).version,
    },
  }
}

function tool(name, args) {
  const cache = join(output, 'cache')
  const env = {
    ...process.env,
    UV_CACHE_DIR: process.env.UV_CACHE_DIR || join(cache, 'uv'),
    UV_TOOL_DIR: process.env.UV_TOOL_DIR || join(cache, 'uv-tools'),
    XDG_DATA_HOME: process.env.XDG_DATA_HOME || join(cache, 'data'),
    XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || join(cache, 'xdg'),
    npm_config_cache: process.env.npm_config_cache || join(cache, 'npm'),
  }
  // Run the pinned scripts from the repository while passing the staged source as an argument.
  return run('pnpm', ['--dir', root, 'run', name, ...args], { cwd: root, env })
}

function verify(snapshot, publication) {
  const { source, artifacts } = JSON.parse(readFileSync(join(publication, 'manifest.json'), 'utf8'))
  if (JSON.stringify(source) !== JSON.stringify(snapshot)) throw new Error('來源已變更')
  for (const name of artifactNames) {
    if (hash(readFileSync(join(publication, name))) !== artifacts[name])
      throw new Error(`${name} 已變更`)
  }
  for (const name of ['source-index.json', 'context-catalog.json']) {
    const index = JSON.parse(readFileSync(join(publication, name), 'utf8'))
    if (index.provenance !== snapshot.sourceSha256) throw new Error(name + ' 來源不一致')
  }
}

function previousIndex(source) {
  try {
    const publication = realpathSync(current)
    const manifest = JSON.parse(readFileSync(join(publication, 'manifest.json'), 'utf8'))
    const prior = manifest.source
    if (
      ['format', 'dependencyFingerprint', 'indexFingerprint'].some(
        (key) => prior[key] !== source[key],
      ) ||
      JSON.stringify(prior.tools) !== JSON.stringify(source.tools)
    )
      return
    const bytes = readFileSync(join(publication, 'source-index.json'))
    if (hash(bytes) !== manifest.artifacts['source-index.json']) return
    const index = JSON.parse(bytes)
    if (index.provenance === prior.sourceSha256) return index
  } catch {
    // Missing, old or invalid snapshots are rebuilt.
  }
}

async function refresh() {
  const full = process.argv.includes('--full')
  if (!full) {
    try {
      verify(sourceSnapshot(), realpathSync(current))
      return
    } catch {
      // Publish a replacement only after the new snapshot passes all checks.
    }
  }
  mkdirSync(output, { recursive: true })
  const work = mkdtempSync(join(output, 'build-'))
  const stage = join(work, 'source')
  const artifacts = join(work, 'artifacts')
  mkdirSync(artifacts)
  try {
    const entries = []
    const source = sourceSnapshot(stage, entries)
    const pack = join(artifacts, 'repomix.xml')
    const repomixConfig = join(work, 'repomix.config.json')
    writeFileSync(repomixConfig, '{}')
    const graphStage = join(work, 'graph', 'source')
    cpSync(stage, graphStage, { recursive: true })
    const graphCache = join(graphStage, 'graphify-out/cache/ast')
    const sharedGraphCache = join(output, 'cache/graphify-ast')
    if (!full) {
      mkdirSync(sharedGraphCache, { recursive: true })
      mkdirSync(dirname(graphCache), { recursive: true })
      symlinkSync(sharedGraphCache, graphCache, 'dir')
    }
    await runTogether([
      tool('repomix', [
        stage,
        '--config',
        repomixConfig,
        '--style',
        'xml',
        '--parsable-style',
        '--no-gitignore',
        '--quiet',
        '--output',
        pack,
      ]),
      tool('graphify', ['update', graphStage]),
    ])
    if (full && existsSync(graphCache)) {
      mkdirSync(sharedGraphCache, { recursive: true })
      cpSync(graphCache, sharedGraphCache, { recursive: true, force: false })
    }
    if (!readFileSync(pack, 'utf8').includes('<file path='))
      throw new Error('Repomix 產物不含原始碼')
    for (const name of graphArtifacts) {
      renameSync(join(graphStage, 'graphify-out', name), join(artifacts, name))
    }
    const graph = JSON.parse(readFileSync(join(artifacts, 'graph.json'), 'utf8'))
    if (!Array.isArray(graph.nodes) || graph.nodes.length === 0)
      throw new Error('Graphify 產物不含節點')
    symlinkSync(join(root, 'node_modules'), join(stage, 'node_modules'), 'dir')
    await buildSourceIndex(
      root,
      stage,
      artifacts,
      entries,
      graph,
      source,
      full ? undefined : previousIndex(source),
    )
    const afterEntries = []
    const after = sourceSnapshot(undefined, afterEntries)
    if (JSON.stringify(source) !== JSON.stringify(after)) {
      const before = new Map(entries)
      const currentFiles = new Map(afterEntries)
      const changed = [...new Set([...before.keys(), ...currentFiles.keys()])].filter(
        (path) => before.get(path) !== currentFiles.get(path),
      )
      throw new Error('產出期間來源已變更 ' + changed.slice(0, 8).join(', '))
    }
    const digests = Object.fromEntries(
      artifactNames.map((name) => [name, hash(readFileSync(join(artifacts, name)))]),
    )
    writeFileSync(
      join(artifacts, 'manifest.json'),
      JSON.stringify(
        {
          source,
          artifacts: digests,
          generatedAt: new Date().toISOString(),
        },
        null,
        2,
      ) + '\n',
    )
    const snapshots = join(output, 'snapshots')
    mkdirSync(snapshots, { recursive: true })
    const published = mkdtempSync(join(snapshots, 'snapshot-'))
    renameSync(artifacts, published)
    const next = join(work, 'current')
    symlinkSync(relative(output, published), next, 'dir')
    renameSync(next, current)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

try {
  const [mode, ...args] = process.argv.slice(2)
  if (mode === 'refresh') await refresh()
  const methods = [
    'definition',
    'typeDefinition',
    'references',
    'implementation',
    'hover',
    'rename',
  ]
  if (!['refresh', 'check', 'query', 'trace', 'inspect', 'definition'].includes(mode))
    throw new Error('請使用 refresh、check、query、trace、inspect 或 definition')
  const snapshot = sourceSnapshot()
  const publication = existsSync(current) ? realpathSync(current) : current
  verify(snapshot, publication)
  if (mode === 'query') {
    const option = args.indexOf('--scope')
    const scope =
      option === -1 ? undefined : args[option + 1]?.replace(/^\.\//, '').replace(/\/+$/, '')
    if (option !== -1 && (!scope || args.length !== option + 2))
      throw new Error('--scope 需要一個儲存庫相對路徑')
    const question = (option < 0 ? args : args.slice(0, option)).join(' ').trim()
    if (!question) throw new Error('請提供函數、檔案名稱或要查詢的流程')
    const match = queryCatalog(publication, question, scope)
    if (match) console.log(JSON.stringify(match, null, 2))
    else
      await tool('graphify', [
        'query',
        question,
        '--graph',
        join(publication, 'graph.json'),
        '--budget',
        '1200',
      ])
  } else if (mode === 'trace') {
    const [from, to, flag, ...extra] = args
    if (!from || !to || (flag && flag !== '--types') || extra.length)
      throw new Error('需要起點、終點及選用的 --types')
    console.log(JSON.stringify(traceImports(publication, from, to, flag === '--types'), null, 2))
  } else if (mode === 'inspect' || mode === 'definition') {
    const [path, row, col, method = 'definition', newName] = args
    const line = Number(row)
    const column = Number(col)
    if (mode === 'inspect') {
      if (
        (row !== undefined && (!Number.isSafeInteger(line) || line < 1)) ||
        (col !== undefined && (!Number.isSafeInteger(column) || column < line)) ||
        args.length > 3
      )
        throw new Error('inspect 需要路徑及可選的起訖行號，行號從 1 開始')
      console.log(
        JSON.stringify(
          inspectSource(
            publication,
            path,
            row === undefined ? undefined : line,
            col === undefined ? undefined : column,
          ),
          null,
          2,
        ),
      )
    } else {
      if (
        ![line, column].every((value) => Number.isSafeInteger(value) && value > 0) ||
        !methods.includes(method) ||
        (method === 'rename' && !newName)
      )
        throw new Error('需要檔案、行號、UTF-16 欄號（從 1 開始）與有效的 LSP 操作')
      const index = JSON.parse(readFileSync(join(publication, 'source-index.json'), 'utf8'))
      if (!Object.hasOwn(index.files, path)) throw new Error('索引中找不到 ' + path)
      const result = await locateSymbol(root, path, line, column, method, newName)
      if (JSON.stringify(snapshot) !== JSON.stringify(sourceSnapshot()))
        throw new Error('查詢期間來源已變更')
      const enriched =
        typeof result === 'string'
          ? { type: result }
          : {
              ...result,
              matches: result.matches.map((match) => {
                const entry = Object.hasOwn(index.files, match.path)
                  ? index.files[match.path]
                  : undefined
                return {
                  ...match,
                  owner: entry?.architecture?.owner,
                  symbol: entry?.symbols?.find(({ id }) => id === match.id)?.name,
                }
              }),
            }
      console.log(JSON.stringify({ provenance: snapshot.sourceSha256, ...enriched }, null, 2))
    }
  } else {
    console.log('Graphify、Repomix、AST 與 Language Server 索引已與工作樹同步')
    for (const name of [...artifactNames, 'manifest.json']) console.log(join(current, name))
  }
} catch (error) {
  console.error(error.message)
  console.error('產物缺失或過期時，執行 pnpm context:refresh。')
  process.exitCode = 1
}
