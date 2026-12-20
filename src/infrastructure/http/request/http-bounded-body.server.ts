/** 依實讀位元組執行大小限制，超量即取消串流。預設與部署的 Function 請求容量一致。 */
export async function readBoundedBody(request: Pick<Request, 'body'>, limit = 4.5 * 1024 * 1024) {
  if (!request.body) return Buffer.alloc(0)
  const reader = request.body.getReader()
  const chunks: Array<Uint8Array> = []
  let length = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return Buffer.concat(chunks, length)
      length += value.byteLength
      if (length > limit) {
        await reader.cancel()
        return null
      }
      if (value.byteLength) chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
}
