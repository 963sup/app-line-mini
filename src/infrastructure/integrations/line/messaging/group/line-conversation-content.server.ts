import { conversationMediaByteLimit } from '../../../../../contexts/communication/contracts/channel-public.api.ts'
import { serverEnv } from '../../../../../environments/environment-server.server.ts'
import { readBoundedBody } from '../../../../http/request/http-bounded-body.server.ts'
import {
  discardUpstreamBody,
  upstreamResponse,
} from '../../../../http/request/http-upstream.server.ts'
import { lineSimulatorOrigin } from '../../config/line-api-origin.server.ts'

/** The pinned SDK Blob method has no cancellation argument. Use the same native LINE
 * data endpoint through the bounded HTTP transport for this read-only operation.
 * Only the signed message ID is used; external media URLs are not accepted.
 */
export async function downloadConversationContent(
  id: string,
  byteLimit = conversationMediaByteLimit,
) {
  const token = serverEnv('LINE_CHANNEL_ACCESS_TOKEN')?.trim()
  if (!token) return { blocked: 'missing-credential' as const }
  const origin = lineSimulatorOrigin() ?? 'https://api-data.line.me'
  const response = await upstreamResponse(
    origin + '/v2/bot/message/' + encodeURIComponent(id) + '/content',
    {
      headers: { Authorization: 'Bearer ' + token },
    },
  )
  const status = response.status
  if (status === 200) return readBoundedBody(response, byteLimit)
  await discardUpstreamBody(response)
  if (status === 404 || status === 410) return null
  if (status >= 400 && status < 500 && ![408, 409, 429].includes(status)) return { blocked: status }
  // LINE may return 202 while a media conversion is still processing.
  if (response.ok) throw Error('LINE 媒體尚未就緒（' + status + '）')
  throw Error('LINE 內容下載失敗（HTTP ' + status + '）')
}
