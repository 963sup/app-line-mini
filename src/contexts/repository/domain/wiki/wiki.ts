export type WikiRevision = { slug: string; version: number; content: string; pathVersion: number }
export function wikiSlug(value: unknown) {
  if (typeof value !== 'string') throw new Error('無效 Wiki 路徑')
  const slug = value.normalize('NFC').trim().toLowerCase()
  if (slug.length > 100 || !/^[\p{L}\p{N}]+(?:[-_][\p{L}\p{N}]+)*$/u.test(slug))
    throw new Error('Wiki 路徑限文字、數字及分隔符號 - 或 _')
  return slug
}
export function wikiVersion(value: unknown, minimum: number) {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > 2147483646
  )
    throw new Error('無效 Wiki 版本')
  return value
}

/** Wiki 寫入須有當前可管理的儲存庫，封存後仍可依讀權查閱歷史版本。 */
export function mayWriteWiki(repository: { archived?: boolean } | undefined) {
  return !!repository && !repository.archived
}
