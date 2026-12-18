import { detectImageMimeType } from '@tanstack/ai'
import { serverEnv } from '../../../environments/server.server.ts'
import { requestOpenAI } from './request.server.ts'
import { recognizeDocument } from './recognition/recognition.server.ts'

/** 從位元組辨識可接受格式；檔名與事件類別都不能單獨證明檔案格式。 */
function mediaType(kind: 'image' | 'pdf' | 'audio', bytes: Buffer) {
  // latin1 保留每個位元，避免 ASCII 解碼將高位元不同的簽章視為相同。
  const tag = bytes.toString('latin1', 0, 12)
  if (kind === 'image') {
    // 只編碼簽章。AI 會把 RIFF 音訊也判為 WebP，須另核對容器類型。
    const mime = detectImageMimeType(bytes.toString('base64', 0, 8))
    if (mime === 'image/jpeg' || mime === 'image/png') return mime
    if (tag.startsWith('RIFF') && tag.startsWith('WEBP', 8)) return 'image/webp'
    return
  }
  if (kind === 'pdf' && tag.startsWith('%PDF-')) return 'application/pdf'
  if (kind === 'audio') {
    if (tag.startsWith('RIFF') && tag.startsWith('WAVE', 8)) return 'audio/wav'
    if (tag.slice(4, 8) === 'ftyp') return 'audio/mp4'
    if (
      tag.startsWith('ID3') ||
      (bytes[0] === 255 && (bytes[1] & 224) === 224 && (bytes[1] & 6) !== 0)
    )
      return 'audio/mpeg'
  }
}

const invalidMedia = Symbol('invalid-media')
/** 只根據供應商明確的檔案錯誤碼排除來源；未知的 400 保留給維運查核。 */
async function mediaFailure(response: Response) {
  if (response.status === 400 || response.status === 422) {
    const body = await response.json().catch(() => null)
    if (
      [
        'invalid_image',
        'invalid_pdf',
        'invalid_image_format',
        'image_parse_error',
        'invalid_audio_format',
      ].includes(body?.error?.code)
    )
      return invalidMedia
  }
  return response.status
}

export async function mediaReader(
  kind: 'image' | 'pdf' | 'audio',
  bytes: Buffer,
  task: { prompt: string; name: string; schema: object },
) {
  try {
    let text: unknown
    const type = mediaType(kind, bytes)
    if (!type) return null
    if (!serverEnv('OPENAI_API_KEY')?.trim()) return { missingCredential: true as const }
    const file = new File(
      [new Uint8Array(bytes)],
      'source.' + (type === 'audio/mpeg' ? 'mp3' : type.split('/')[1]),
      { type },
    )
    if (kind === 'audio') {
      const body = new FormData()
      body.set('file', file)
      body.set('model', 'gpt-4o-mini-transcribe')
      const response = await requestOpenAI('audio/transcriptions', body, mediaFailure)
      text = (await response.json()).text
    } else {
      const result = await recognizeDocument(
        file,
        {
          filename: file.name,
          ...task,
        },
        mediaFailure,
      )
      text = result && typeof result === 'object' && 'text' in result ? result.text : undefined
    }
    return { text }
  } catch (error) {
    if (error === invalidMedia) return null
    throw error
  }
}
