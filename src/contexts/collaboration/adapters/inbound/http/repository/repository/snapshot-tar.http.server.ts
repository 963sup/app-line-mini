import { gzipSync } from 'fflate'

// USTAR regular files only. Reject unrepresentable names instead of truncating them.
export function snapshotTar(files: Record<string, Uint8Array>) {
  const encoder = new TextEncoder()
  const size = Object.values(files).reduce(
    (n, data) => n + 512 + Math.ceil(data.length / 512) * 512,
    1024,
  )
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const [path, data] of Object.entries(files)) {
    const header = bytes.subarray(offset, offset + 512)
    let name = encoder.encode(path)
    if (name.length > 100) {
      const split = path.lastIndexOf('/')
      if (split < 1) return
      const prefix = encoder.encode(path.slice(0, split))
      name = encoder.encode(path.slice(split + 1))
      if (prefix.length > 155 || name.length > 100) return
      header.set(prefix, 345)
    }
    header.set(name)
    const write = (pos: number, value: string) => header.set(encoder.encode(value), pos)
    write(100, '0000600')
    write(108, '0000000')
    write(116, '0000000')
    write(124, data.length.toString(8).padStart(11, '0'))
    write(136, '00000000000')
    header.fill(32, 148, 156)
    write(156, '0')
    write(257, 'ustar')
    write(263, '00')
    const sum = header.reduce((a, b) => a + b, 0)
    write(148, sum.toString(8).padStart(6, '0'))
    header[154] = 0
    bytes.set(data, offset + 512)
    offset += 512 + Math.ceil(data.length / 512) * 512
  }
  return gzipSync(bytes, { level: 1 })
}
