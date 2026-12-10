import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cp, mkdir, mkdtemp, readdir, symlink, writeFile } from 'node:fs/promises'
import { createServer, type AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import firebase from '../../firebase.json' with { type: 'json' }

const selected = process.argv[2]
if (process.argv.length > 3 || (selected && selected !== '1' && selected !== '2'))
  throw new Error('用法：pnpm verify:browser [1|2]')

const root = process.cwd()
const reports = resolve('.data/verification')
await mkdir(reports, { recursive: true })
const run = await mkdtemp(join(reports, 'browser-'))
const cache = resolve(process.env.FIREBASE_EMULATORS_PATH ?? '.data/firebase/emulators')
const jars = (
  await readdir(cache).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
).filter((file) => file.endsWith('.jar'))
const shards = selected ? [Number(selected)] : [1, 2]

async function prepareShard(index: number, source: string) {
  const cwd = join(run, 'shard-' + index)
  await mkdir(cwd)
  const sources = [
    'src',
    'tests',
    'mocks',
    'scripts',
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'tsconfig.json',
    'vite.config.ts',
    'playwright.config.ts',
    '.prettierrc.json',
  ]
  await Promise.all(
    sources.map((path) => cp(join(source, path), join(cwd, path), { recursive: true })),
  )
  // pnpm validates the workspace path before running scripts. Each shard needs its own install.
  const install = spawn('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], {
    cwd,
    stdio: 'inherit',
  })
  const [code, signal] = await once(install, 'close')
  if (code !== 0) throw new Error(`分片 ${index} 安裝失敗：${code ?? signal}`)
  const emulatorCache = join(cwd, '.data/firebase/emulators')
  await mkdir(emulatorCache, { recursive: true })
  await Promise.all(jars.map((file) => symlink(join(cache, file), join(emulatorCache, file))))
  return cwd
}

const directories = [await prepareShard(shards[0], root)]
// Take both shards from the same local snapshot before either starts Vite.
if (shards.length === 2) directories.push(await prepareShard(shards[1], directories[0]))
const sockets = Array.from({ length: 7 * shards.length }, () => createServer())
const host = '127.0.0.1'
let ports: number[]
try {
  await Promise.all(
    sockets.map(async (socket) => {
      socket.listen(0, host)
      await once(socket, 'listening')
    }),
  )
  ports = sockets.map((socket) => (socket.address() as AddressInfo).port)
} finally {
  await Promise.all(
    sockets.map((socket) => new Promise<void>((done) => socket.close(() => done()))),
  )
}

const results = await Promise.allSettled(
  shards.map(async (index, offset) => {
    const [auth, firestore, storage, hub, logging, websocketPort, app] = ports.slice(
      offset * 7,
      offset * 7 + 7,
    )
    const cwd = directories[offset]
    await writeFile(
      join(cwd, 'firebase.json'),
      JSON.stringify({
        ...firebase,
        emulators: {
          ...firebase.emulators,
          auth: { host, port: auth },
          firestore: { host, port: firestore, websocketPort },
          storage: { host, port: storage },
          hub: { host, port: hub },
          logging: { host, port: logging },
          ui: { enabled: false },
        },
      }),
    )
    const started = performance.now()
    const child = spawn(
      'pnpm',
      ['firebase:exec', `pnpm exec playwright test --shard=${index}/2 --trace=retain-on-failure`],
      {
        cwd,
        env: {
          ...process.env,
          FIREBASE_EMULATOR_CONFIG: 'firebase.json',
          FIREBASE_EMULATORS_PATH: join(cwd, '.data/firebase/emulators'),
          LINE_TEST_PORT: String(app),
        },
        stdio: 'inherit',
      },
    )
    const [code, signal] = await once(child, 'close')
    console.log(
      `Playwright ${index}/2 · ${((performance.now() - started) / 1000).toFixed(1)} s · ${cwd}`,
    )
    if (code !== 0) throw new Error(`Playwright ${index}/2 結束：${code ?? signal}`)
  }),
)
for (const result of results) {
  if (result.status === 'rejected') {
    console.error(result.reason)
    process.exitCode = 1
  }
}
