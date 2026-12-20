import { serverEnv } from '../../../../environments/environment-server.server.ts'

export function lineSimulatorOrigin() {
  const origin = serverEnv('LINE_MOCK_PLATFORM_URL')
  if (origin === undefined) return undefined
  if (
    serverEnv('NODE_ENV') === 'production' ||
    serverEnv('VERCEL') === '1' ||
    !/^http:\/\/127\.0\.0\.1:[1-9]\d*$/.test(origin) ||
    new URL(origin).origin !== origin
  ) {
    throw new Error('LINE simulator requires a local HTTP origin')
  }
  return origin
}

export function lineApiOrigin() {
  return lineSimulatorOrigin() ?? 'https://api.line.me'
}
