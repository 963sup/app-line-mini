import type {
  AttachmentArchive,
  ConversationMediaProvider,
} from '../../../contexts/repository/contracts/index.ts'

type Rejection = { blocked: number | 'missing-credential' }
type Download = (id: string, limit?: number) => Promise<Uint8Array | null | Rejection>
type Parse = (
  ...args: Parameters<ConversationMediaProvider['parse']>
) => Promise<string | null | Rejection>

function blocked({ blocked: status }: Rejection) {
  return { state: 'blocked' as const, status }
}

/** Permanent failures pause extraction. Transient exceptions reach the retry loop. */
export function conversationMedia(download: Download, parse: Parse): ConversationMediaProvider {
  return {
    async download(id) {
      const result = await download(id)
      return result && 'blocked' in result ? blocked(result) : result
    },
    async parse(...args) {
      const result = await parse(...args)
      return result && typeof result === 'object' ? blocked(result) : result
    },
    reportBlocked: (status) => console.error('LINE 附件處理需修正服務配置', status),
  }
}

export function lineArchiveDownload(download: Download): AttachmentArchive['download'] {
  return async (id, limit, kind, label) => {
    const bytes = await download(id, limit)
    if (!bytes) return null
    if ('blocked' in bytes)
      throw new Error('LINE attachment download blocked (' + bytes.blocked + ')')
    const name = kind === 'image' || kind === 'audio' ? 'LINE-' + kind + '-' + id : label
    return { bytes, name }
  }
}
