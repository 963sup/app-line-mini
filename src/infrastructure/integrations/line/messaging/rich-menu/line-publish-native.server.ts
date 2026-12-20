import { createHash } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { isValidMenuAlias } from '../actions/line-rich-menu-switch.protocol.ts'
import type { messagingApi } from '@line/bot-sdk'

type Client = Pick<
  messagingApi.MessagingApiClient,
  | 'validateRichMenuObject'
  | 'getRichMenuAliasList'
  | 'cancelDefaultRichMenu'
  | 'getDefaultRichMenuId'
  | 'createRichMenu'
  | 'createRichMenuAlias'
  | 'deleteRichMenuAlias'
  | 'setDefaultRichMenu'
  | 'getRichMenuList'
  | 'deleteRichMenu'
>
type Images = Pick<messagingApi.MessagingApiBlobClient, 'setRichMenuImage'>
type Artifact = { alias: string; definition: messagingApi.RichMenuRequest; png: Buffer }

const managedPrefix = 'workspace-native-'
function nativeDefinition({ definition, png }: Artifact) {
  const digest = createHash('sha256').update(JSON.stringify(definition)).update(png).digest('hex')
  return { ...definition, name: managedPrefix + digest }
}

export async function publishNative(
  client: Client,
  images: Images,
  artifacts: Array<Artifact>,
  defaultAlias: string,
  waitForQuota = () => delay(61 * 60_000),
) {
  const aliases = new Set(artifacts.map(({ alias }) => alias))
  if (
    !aliases.has(defaultAlias) ||
    aliases.size !== artifacts.length ||
    [...aliases].some((alias) => !isValidMenuAlias(alias))
  )
    throw new Error('無效的 LINE 選單發布清單')
  for (const artifact of artifacts) {
    const { definition, png } = artifact
    if (
      png.length < 24 ||
      png.length > 1024 * 1024 ||
      !png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
      png.readUInt32BE(16) !== definition.size?.width ||
      png.readUInt32BE(20) !== definition.size.height
    )
      throw new Error('選單 PNG 尺寸或格式與契約不符')
    if (
      definition.areas?.some(
        ({ action }) =>
          action?.type === 'richmenuswitch' && !aliases.has(action.richMenuAliasId ?? ''),
      )
    )
      throw new Error('選單切換指向未發布的 Alias')
    await client.validateRichMenuObject(nativeDefinition(artifact))
  }

  async function readAliases() {
    const { aliases: inputAliases } = await client.getRichMenuAliasList()
    if (!Array.isArray(inputAliases)) throw new Error('LINE 未回傳選單 Alias 清單')
    return new Map(
      inputAliases.map(({ richMenuAliasId, richMenuId }) => [richMenuAliasId, richMenuId]),
    )
  }
  async function readDefault() {
    try {
      return (await client.getDefaultRichMenuId()).richMenuId
    } catch (error) {
      if (error instanceof Error && 'status' in error && error.status === 404) return undefined
      throw error
    }
  }
  async function readMenus() {
    const { richmenus } = await client.getRichMenuList()
    if (!Array.isArray(richmenus)) throw new Error('LINE 未回傳選單清單')
    return richmenus.map(({ richMenuId }) => richMenuId)
  }

  const previous = await readDefault()
  const current = await readAliases()
  const linked = new Set(current.values())
  const ids = await readMenus()
  // LINE allows 100 menu deletions per hour. Retire unreferenced menus first.
  const priority = (id: string) => (id === previous ? 2 : linked.has(id) ? 1 : 0)
  ids.sort((a, b) => priority(a) - priority(b))
  const deletedIds: Array<string> = []
  let remaining = 100
  let waits = 0
  async function nextWindow() {
    if (++waits > 4) throw new Error('LINE 刪除配額不足，請重新執行發布')
    console.log('等待 LINE 刪除配額', deletedIds.length, ids.length)
    await waitForQuota()
    remaining = 100
  }
  async function deleteRichMenuWithRetry(id: string) {
    if (!remaining) await nextWindow()
    for (;;) {
      try {
        await client.deleteRichMenu(id)
        remaining--
        deletedIds.push(id)
        return
      } catch (error) {
        if (!(error instanceof Error && 'status' in error && error.status === 429)) throw error
        await nextWindow()
      }
    }
  }
  const referenced = ids.filter((id) => priority(id) > 0)
  for (const id of ids) {
    if (!priority(id)) await deleteRichMenuWithRetry(id)
  }
  if (referenced.length > remaining && remaining < 100) await nextWindow()
  for (const alias of current.keys()) await client.deleteRichMenuAlias(alias)
  if (previous) await client.cancelDefaultRichMenu()
  for (const id of referenced) await deleteRichMenuWithRetry(id)

  if ((await readMenus()).length || (await readAliases()).size || (await readDefault()))
    throw new Error('LINE 舊選單、Alias 或預設尚未清空')

  const desired = new Map<string, string>()
  for (const artifact of artifacts) {
    const { alias, png } = artifact
    const { richMenuId } = await client.createRichMenu(nativeDefinition(artifact))
    await images.setRichMenuImage(
      richMenuId,
      new Blob([new Uint8Array(png)], { type: 'image/png' }),
    )
    desired.set(alias, richMenuId)
  }

  for (const [richMenuAliasId, richMenuId] of desired) {
    await client.createRichMenuAlias({ richMenuAliasId, richMenuId })
  }
  async function confirmRelease() {
    const live = await readAliases()
    const menus = new Set(await readMenus())
    if (live.size !== desired.size || menus.size !== desired.size)
      throw new Error('LINE 選單或 Alias 數量不符')
    for (const [alias, id] of desired) {
      if (live.get(alias) !== id || !menus.has(id))
        throw new Error('LINE 尚未確認新版選單 Alias：' + alias)
    }
  }
  await confirmRelease()
  const defaultId = desired.get(defaultAlias)!
  await client.setDefaultRichMenu(defaultId)
  if ((await readDefault()) !== defaultId) throw new Error('LINE 尚未確認新版預設選單')
  await confirmRelease()
  return { defaultId, deletedIds, menus: Object.fromEntries(desired) }
}
