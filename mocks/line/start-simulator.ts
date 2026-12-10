import '../firebase/require-emulators.ts'
import { mockChannelSecret } from '../config/mock-values.ts'
import { botToken, liffAdminToken } from '../fixtures/line-api-fixtures.ts'
import { lineSimulatorOrigin } from '../../src/infrastructure/integrations/line/config/api-origin.server.ts'
import { startPlatform } from './simulator/line-api-simulator.ts'

if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1')
  throw new Error('LINE simulator requires a local test process')

process.env.LINE_MOCK_PLATFORM_URL = lineSimulatorOrigin() ?? (await startPlatform()).baseURL

process.env.LINE_CHANNEL_SECRET = mockChannelSecret
process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
process.env.LINE_LOGIN_CHANNEL_ACCESS_TOKEN = liffAdminToken
