import { serverEnv } from './environment-server.server.ts'
import type { ServerKey } from './environment-server.server.ts'

export function requiredEnv(name: ServerKey) {
  const value = serverEnv(name)?.trim()
  if (!value) throw new Error(`缺少設定 ${name}`)
  return value
}
