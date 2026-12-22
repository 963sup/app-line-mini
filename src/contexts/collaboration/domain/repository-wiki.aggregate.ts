export type WikiRevision = Readonly<{
  slug: string
  version: number
  content: string
  pathVersion: number
}>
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
export function mayWriteWiki(
  repository: { archived?: boolean; features?: { wiki?: boolean } } | undefined,
) {
  return !!repository && !repository.archived && repository.features?.wiki !== false
}

/** The initial path is part of the create intent only. Later edits can replay after a rename. */
export function sameWikiRevision(
  receipt: { author?: unknown; content?: unknown; initialSlug?: unknown } | undefined,
  subject: string,
  content: string,
  slug: string,
  expectedVersion: number,
) {
  return (
    receipt?.author === subject &&
    receipt.content === content &&
    (expectedVersion > 0 || receipt.initialSlug === slug)
  )
}

export function sameWikiRename(
  receipt: { author?: unknown; from?: unknown; to?: unknown } | undefined,
  subject: string,
  slug: string,
  newSlug: string,
) {
  return receipt?.author === subject && receipt.from === slug && receipt.to === newSlug
}
