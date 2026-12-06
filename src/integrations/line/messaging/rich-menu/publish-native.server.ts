import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { messagingApi } from '@line/bot-sdk'
import { required } from '../../config.server.ts'
import { fingerprintedMenu } from './publish-grid.server.ts'

type Client = Pick<messagingApi.MessagingApiClient, 'validateRichMenuObject' | 'getRichMenuAliasList' |
  'getRichMenu' | 'getDefaultRichMenuId' | 'createRichMenu' | 'createRichMenuAlias' |
  'updateRichMenuAlias' | 'setDefaultRichMenu' | 'getRichMenuList' | 'deleteRichMenu' | 'deleteRichMenuAlias'>
type Images = Pick<messagingApi.MessagingApiBlobClient, 'setRichMenuImage'>
type Artifact = { alias: string; definition: messagingApi.RichMenuRequest; png: Buffer }

const managedPrefix = 'workspace-native-'
function nativeDefinition({ definition, png }: Artifact) {
  const menu = fingerprintedMenu(definition, png)
  return { ...menu, name: managedPrefix + menu.name.slice('grid-'.length) }
}

export async function publishNative(client: Client, images: Images, artifacts: Artifact[], defaultAlias: string) {
  const aliases = new Set(artifacts.map(({ alias }) => alias))
  if (!aliases.has(defaultAlias) || aliases.size !== artifacts.length ||
      [...aliases].some(alias => !/^[a-z0-9_-]{1,32}$/.test(alias)))
    throw new Error('無效的 LINE 選單發布清單')
  for (const artifact of artifacts) {
    const { definition, png } = artifact
    if (png.length < 24 || png.length > 1024 * 1024 ||
        !png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
        png.readUInt32BE(16) !== definition.size?.width || png.readUInt32BE(20) !== definition.size?.height)
      throw new Error('選單 PNG 尺寸或格式與契約不符')
    if (definition.areas?.some(({ action }) => action?.type === 'richmenuswitch' && !aliases.has(action.richMenuAliasId ?? '')))
      throw new Error('選單切換指向未發布的 Alias')
    await client.validateRichMenuObject(nativeDefinition(artifact))
  }

  const current = new Map((await client.getRichMenuAliasList()).aliases?.map(({ richMenuAliasId, richMenuId }) =>
    [richMenuAliasId, richMenuId]) ?? [])
  const desired = new Map<string, string>()
  for (const artifact of artifacts) {
    const { alias, png } = artifact
    const menu = nativeDefinition(artifact)
    const id = current.get(alias)
    if (id && (await client.getRichMenu(id)).name === menu.name) {
      desired.set(alias, id)
      continue
    }
    const { richMenuId } = await client.createRichMenu(menu)
    await images.setRichMenuImage(richMenuId, new Blob([new Uint8Array(png)], { type: 'image/png' }))
    desired.set(alias, richMenuId)
  }

  for (const [alias, richMenuId] of desired) {
    const existing = current.get(alias)
    if (existing === richMenuId) continue
    if (existing) await client.updateRichMenuAlias(alias, { richMenuId })
    else await client.createRichMenuAlias({ richMenuAliasId: alias, richMenuId })
  }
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
  const liveAliases = new Map((await client.getRichMenuAliasList()).aliases?.map(
    ({ richMenuAliasId, richMenuId }) => [richMenuAliasId, richMenuId],
  ) ?? [])
  for (const [alias, id] of desired) {
    if (liveAliases.get(alias) !== id) throw new Error('LINE 尚未確認新版選單 Alias：' + alias)
  }
  const { richmenus } = await client.getRichMenuList()
  const currentIds = new Set(desired.values())
  const retiredAttendanceIds = new Set(richmenus?.filter(({ richMenuId, chatBarText }) =>
    chatBarText === '出勤操作' && !currentIds.has(richMenuId),
  ).map(({ richMenuId }) => richMenuId))
  for (const [alias, id] of liveAliases) {
    if (!retiredAttendanceIds.has(id)) continue
    await client.deleteRichMenuAlias(alias)
    liveAliases.delete(alias)
  }
  const protectedIds = new Set([liveDefault, ...liveAliases.values()])
  const deletedIds: string[] = []
  for (const { richMenuId, name, chatBarText } of richmenus ?? []) {
    if (protectedIds.has(richMenuId)) continue
    if (richMenuId === active || chatBarText === '出勤操作' || /^workspace-native-[a-f0-9]{64}$/.test(name ?? '')) {
      await client.deleteRichMenu(richMenuId)
      deletedIds.push(richMenuId)
    }
  }
  return { defaultId: liveDefault, menusBeforeCleanup: richmenus?.map(({ richMenuId, chatBarText }) => ({ richMenuId, chatBarText })), deletedIds }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = 'dist/line-native-menu'
  const manifest = JSON.parse(await readFile(dir + '/manifest.json', 'utf8'))
  if (!Array.isArray(manifest.aliases) || manifest.aliases.some((alias: unknown) =>
      typeof alias !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(alias)))
    throw new Error('無效的 LINE 選單發布清單')
  const artifacts = await Promise.all(manifest.aliases.map(async (alias: string) => ({
    alias,
    definition: JSON.parse(await readFile(dir + '/' + alias + '.json', 'utf8')),
    png: await readFile(dir + '/' + alias + '.png'),
  })))
  const config = { channelAccessToken: required('LINE_CHANNEL_ACCESS_TOKEN') }
  const client = new messagingApi.MessagingApiClient(config)
  const { basicId, displayName } = await client.getBotInfo()
  console.log(JSON.stringify({ basicId, displayName }))
  const result = await publishNative(client,
    new messagingApi.MessagingApiBlobClient(config), artifacts, manifest.defaultAlias)
  console.log(JSON.stringify(result))
}
