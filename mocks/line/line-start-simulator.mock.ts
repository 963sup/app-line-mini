import '../firebase/firebase-require-emulators.mock.ts'
import { mockChannelSecret } from '../config/config-mock-values.mock.ts'
import { botToken } from '../fixtures/fixtures-line-api-fixtures.mock.ts'
import { lineSimulatorOrigin } from '../../src/infrastructure/integrations/line/config/line-api-origin.server.ts'
import { startPlatform } from './simulator/line-api-simulator.mock.ts'

if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1')
  throw new Error('LINE simulator requires a local test process')

process.env.LINE_MOCK_PLATFORM_URL = lineSimulatorOrigin() ?? (await startPlatform()).baseURL

process.env.LINE_CHANNEL_SECRET = mockChannelSecret
process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
