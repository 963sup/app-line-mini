import { conversationMediaByteLimit } from '../../../../../contexts/conversation/contracts/index.ts'
import { serverEnv } from '../../../../../environments/server.server.ts'
import { HTTPFetchError } from '@line/bot-sdk'
import { botClient } from '../client.server.ts'

/** 只使用驗簽來源的 LINE 訊息 ID。外部提供者的網址不屬於此下載契約。 */
export async function downloadConversationContent(
  id: string,
  byteLimit = conversationMediaByteLimit,
) {
  if (!serverEnv('LINE_CHANNEL_ACCESS_TOKEN')?.trim())
    return { blocked: 'missing-credential' as const }
  const client = await botClient()
  const content = await client.getMessageContentWithHttpInfo(id).catch((error: unknown) => {
    if (!(error instanceof HTTPFetchError)) throw error
    if (error.status === 404 || error.status === 410) return null
    if (error.status >= 400 && error.status < 500 && ![408, 409, 429].includes(error.status))
      return { blocked: error.status }
    // SDK 例外含完整回應標頭及本文；提供可重送診斷時只傳遞平台狀態碼。
    throw Error('LINE 內容下載失敗（HTTP ' + error.status + '）')
  })
  if (!content || 'blocked' in content) return content
  const { body, httpResponse } = content
  // LINE 轉碼中的語音可能回傳 202；讓 Webhook 重送，不能把空內容標成解析完成。
  if (httpResponse.status !== 200) {
    body.destroy()
    throw Error('LINE 媒體尚未就緒（' + httpResponse.status + '）')
  }
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of body) {
    const bytes = Buffer.from(chunk)
    length += bytes.length
    if (length > byteLimit) return null
    chunks.push(bytes)
  }
  return Buffer.concat(chunks, length)
}
