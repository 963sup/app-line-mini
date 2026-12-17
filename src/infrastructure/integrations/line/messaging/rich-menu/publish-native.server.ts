import { guestMenuAlias } from './grid.ts'
import { validMenuAlias } from '../actions/rich-menu-switch.ts'
import type { messagingApi } from '@line/bot-sdk'
import { fingerprintedMenu } from './publish-grid.server.ts'

type Client = Pick<
  messagingApi.MessagingApiClient,
  | 'validateRichMenuObject'
  | 'getRichMenuAliasList'
  | 'getRichMenu'
  | 'getDefaultRichMenuId'
  | 'createRichMenu'
  | 'createRichMenuAlias'
  | 'updateRichMenuAlias'
  | 'setDefaultRichMenu'
  | 'getRichMenuList'
  | 'deleteRichMenu'
>
type Images = Pick<messagingApi.MessagingApiBlobClient, 'setRichMenuImage'>
type Artifact = { alias: string; definition: messagingApi.RichMenuRequest; png: Buffer }

const managedPrefix = 'workspace-native-'
function nativeDefinition({ definition, png }: Artifact) {
  const menu = fingerprintedMenu(definition, png)
  return { ...menu, name: managedPrefix + menu.name.slice('grid-'.length) }
}

export async function publishNative(
  client: Client,
  images: Images,
  artifacts: Array<Artifact>,
  defaultAlias: string,
  mode: 'activate' | 'prepare' = 'activate',
) {
  const aliases = new Set(artifacts.map(({ alias }) => alias))
  if (
    !aliases.has(defaultAlias) ||
    aliases.size !== artifacts.length ||
    [...aliases].some((alias) => !validMenuAlias(alias))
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
  const current = await readAliases()
  // The active Guest may still point to a previous generation after staging.
  // Stop a legacy release before changing any alias or uploading a replacement.
  if (current.has(guestMenuAlias) && !aliases.has(guestMenuAlias))
    throw Error('已有訪客選單，請使用完整發布清單')
  const desired = new Map<string, string>()
  for (const artifact of artifacts) {
    const { alias, png } = artifact
    const menu = nativeDefinition(artifact)
    const id = current.get(alias)
    if (id && (await client.getRichMenu(id)).name === menu.name) {
      desired.set(alias, id)
      continue
    }
    if (aliases.has(guestMenuAlias) && mode === 'activate')
      throw Error('選單版本尚未準備完成，請先核對全部別名')
    const { richMenuId } = await client.createRichMenu(menu)
    await images.setRichMenuImage(
      richMenuId,
      new Blob([new Uint8Array(png)], { type: 'image/png' }),
    )
    desired.set(alias, richMenuId)
  }

  for (const [alias, richMenuId] of desired) {
    const existing = current.get(alias)
    if (existing === richMenuId) continue
    if (existing) await client.updateRichMenuAlias(alias, { richMenuId })
    else await client.createRichMenuAlias({ richMenuAliasId: alias, richMenuId })
  }
  async function confirmAliases() {
    const live = await readAliases()
    for (const [alias, id] of desired) {
      if (live.get(alias) !== id) throw new Error('LINE 尚未確認新版選單 Alias：' + alias)
    }
    return live
  }
  await confirmAliases()
  // Staging must never switch the live default or retire existing user links.
  if (mode === 'prepare') return { prepared: Object.fromEntries(desired) }
  const defaultId = desired.get(defaultAlias)!
  let active: string | undefined
  try {
    active = (await client.getDefaultRichMenuId()).richMenuId
  } catch (error) {
    if (!(error instanceof Error && 'status' in error && error.status === 404)) throw error
  }
  if (active !== defaultId) await client.setDefaultRichMenu(defaultId)

  const liveDefault = (await client.getDefaultRichMenuId()).richMenuId
  if (liveDefault !== defaultId) throw new Error('LINE 尚未確認新版預設選單')
  const liveAliases = await confirmAliases()
  const { richmenus } = await client.getRichMenuList()
  if (!Array.isArray(richmenus)) throw new Error('LINE 未回傳選單清單')
  // Alias/default responses alone do not establish that the target menu still exists.
  // Do not retire anything until the authoritative menu list contains all desired IDs.
  const desiredIds = new Set(desired.values())
  const menuIds = new Set(richmenus.map(({ richMenuId }) => richMenuId))
  for (const id of desiredIds) {
    if (!menuIds.has(id)) throw new Error('LINE 清理前缺少新版選單：' + id)
  }
  const protectedIds = new Set([liveDefault, ...liveAliases.values()])
  const deletedIds: Array<string> = []
  for (const { richMenuId, name } of richmenus) {
    // Per-user links cannot be enumerated through the alias API. Keep old versions
    // while onboarding is staged or active until a separate migration proves retirement safe.
    if (liveAliases.has(guestMenuAlias) || protectedIds.has(richMenuId)) continue
    if (/^workspace-native-[a-f0-9]{64}$/.test(typeof name === 'string' ? name : '')) {
      await client.deleteRichMenu(richMenuId)
      deletedIds.push(richMenuId)
    }
  }
  if (deletedIds.length) {
    const [verifiedDefault, verifiedAliases, verifiedMenus] = await Promise.all([
      client.getDefaultRichMenuId(),
      client.getRichMenuAliasList(),
      client.getRichMenuList(),
    ])
    if (!Array.isArray(verifiedAliases.aliases) || !Array.isArray(verifiedMenus.richmenus))
      throw new Error('LINE 未回傳清理後的選單或 Alias 清單')
    const aliasesAfterCleanup = new Map(
      verifiedAliases.aliases.map(({ richMenuAliasId, richMenuId }) => [
        richMenuAliasId,
        richMenuId,
      ]),
    )
    const menusAfterCleanup = new Set(verifiedMenus.richmenus.map(({ richMenuId }) => richMenuId))
    if (verifiedDefault.richMenuId !== defaultId) throw new Error('LINE 清理後的預設選單不符')
    for (const [alias, id] of desired) {
      if (aliasesAfterCleanup.get(alias) !== id || !menusAfterCleanup.has(id))
        throw new Error('LINE 清理後缺少新版選單或 Alias：' + alias)
    }
    for (const id of deletedIds) {
      if (menusAfterCleanup.has(id)) throw new Error('LINE 仍存在已淘汰的選單：' + id)
    }
  }
  return {
    defaultId: liveDefault,
    menusBeforeCleanup: richmenus.map(({ richMenuId, chatBarText }) => ({
      richMenuId,
      chatBarText,
    })),
    deletedIds,
  }
}
