import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const [service, ...options] = process.argv.slice(2)
if (service !== 'vite' && service !== 'worker')
  throw new Error('Usage: pnpm dev:vite | pnpm dev:worker, with optional --real')
if (options.length > 1 || (options.length === 1 && options[0] !== '--real'))
  throw new Error('Only --real is supported')
const real = options.includes('--real')
const port = Number(process.env.LINE_WORKSPACE_PORT ?? 5173)
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Invalid LINE_WORKSPACE_PORT')

const env = { ...process.env }
delete env.VERCEL

if (real) {
  if (!existsSync('.env.line-development'))
    throw new Error(
      'Missing .env.line-development. See src/infrastructure/integrations/line/AGENTS.md and .env.example.',
    )
  const config = parseEnv(readFileSync('.env.line-development', 'utf8'))
  function required(key: string) {
    const value = config[key]?.trim()
    if (!value) throw new Error('Missing development setting: ' + key)
    return value
  }
  for (const key of ['LINE_CHANNEL_SECRET', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_APP_ID']) {
    required(key)
  }
  const configuredOrigin = required('LINE_DEV_ORIGIN')
  const origin = new URL(configuredOrigin)
  if (origin.protocol !== 'https:' || origin.origin !== configuredOrigin || origin.port)
    throw new Error('LINE_DEV_ORIGIN must be a canonical HTTPS origin')

  const project = required('VITE_FIREBASE_PROJECT_ID')
  const bucket = required('VITE_FIREBASE_STORAGE_BUCKET')
  if (
    project === 'app-line-mini' ||
    project.startsWith('demo-') ||
    bucket.startsWith('app-line-mini.')
  )
    throw new Error('LINE development requires a dedicated Firebase project')
  for (const key of Object.keys(env)) {
    if (/^(LINE_|VITE_|FIREBASE_|FIRESTORE_|STORAGE_EMULATOR_HOST$)/.test(key)) delete env[key]
  }
  for (const [key, value] of Object.entries(config)) {
    if (/^(LINE_(?!MOCK_)|VITE_FIREBASE_)/.test(key)) env[key] = value
  }
  env.FIREBASE_PROJECT_ID = project
  env.FIREBASE_STORAGE_BUCKET = bucket
  const expectedBot = required('LINE_DEV_BOT_USER_ID')
  const channelAccessToken = required('LINE_CHANNEL_ACCESS_TOKEN')
  const { LineBotClient } = await import('@line/bot-sdk')
  const bot = await LineBotClient.fromChannelAccessToken({ channelAccessToken }).getBotInfo()
  if (bot.userId !== expectedBot)
    throw new Error('LINE access token does not match the development bot')
  console.log('LINE development bot ' + bot.basicId)
} else {
  await import('../../mocks/firebase/firebase-require-emulators.mock.ts')
  const { lineSimulatorOrigin } =
    await import('../../src/infrastructure/integrations/line/config/line-api-origin.server.ts')
  if (!lineSimulatorOrigin()) throw new Error('Set LINE_MOCK_PLATFORM_URL from pnpm dev:simulator')
  for (const key of Object.keys(env)) {
    if (/^(LINE_(?!MOCK_)|VITE_FIREBASE_)/.test(key)) delete env[key]
  }
}

const args =
  service === 'vite'
    ? [
        'node_modules/vite/bin/vite.js',
        '--mode',
        real ? 'line-development' : 'firebase-local',
        '--host',
        '127.0.0.1',
        '--strictPort',
        '--port',
        String(port),
      ]
    : ['src/bootstrap/operations/line-messaging/line-messaging-line-worker-entry.server.ts']

const child = spawn(
  process.execPath,
  [
    ...(service === 'worker' ? ['--watch', '--watch-preserve-output'] : []),
    ...(real ? [] : ['--import', './mocks/line/line-start-simulator.mock.ts']),
    ...args,
  ],
  { env, stdio: 'inherit' },
)
const shutdown = new AbortController()
function stop() {
  shutdown.abort()
  child.kill('SIGTERM')
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
try {
  const [code] = await once(child, 'close')
  process.exitCode = code ?? (shutdown.signal.aborted ? 0 : 1)
} finally {
  process.off('SIGINT', stop)
  process.off('SIGTERM', stop)
}
