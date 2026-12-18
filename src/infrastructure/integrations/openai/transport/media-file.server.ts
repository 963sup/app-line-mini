import { detectImageMimeType } from '@tanstack/ai'
import { configured } from './openai-config.server.ts'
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

export function mediaFile(kind: 'image' | 'pdf' | 'audio', bytes: Buffer) {
  const type = mediaType(kind, bytes)
  if (!type) return null
  if (!configured()) return { missingCredential: true as const }
  return new File(
    [new Uint8Array(bytes)],
    'source.' + (type === 'audio/mpeg' ? 'mp3' : type.split('/')[1]),
    { type },
  )
}
