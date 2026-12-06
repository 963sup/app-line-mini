import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { messagingApi } from '@line/bot-sdk'

type MenuClient = Pick<messagingApi.MessagingApiClient, 'validateRichMenuObject' | 'getDefaultRichMenuId' |
  'getRichMenu' | 'createRichMenu' | 'setDefaultRichMenu'>
type ImageClient = Pick<messagingApi.MessagingApiBlobClient, 'setRichMenuImage'>

export function fingerprintedMenu(menu: messagingApi.RichMenuRequest, png: Buffer) {
  const digest = createHash('sha256').update(JSON.stringify(menu)).update(png).digest('hex')
  return { ...menu, name: 'grid-' + digest }
}

export async function publishGrid(client: MenuClient, images: ImageClient, menu: messagingApi.RichMenuRequest, png: Buffer) {
  const definition = fingerprintedMenu(menu, png)
  await client.validateRichMenuObject(definition)
  let previous: string | undefined
  try {
    previous = (await client.getDefaultRichMenuId()).richMenuId
  } catch (error) {
    if (!(error instanceof Error && 'status' in error && error.status === 404)) throw error
  }
  if (previous && (await client.getRichMenu(previous)).name === definition.name) {
    console.log('目前預設選單已是此版本', previous)
    return
  }
  console.log('切換前的預設選單', previous ?? '(無)')
  const { richMenuId } = await client.createRichMenu(definition)
  console.log('本次建立的選單', richMenuId)
  await images.setRichMenuImage(richMenuId, new Blob([new Uint8Array(png)], { type: 'image/png' }))
  await client.setDefaultRichMenu(richMenuId)
  console.log('已設為預設選單', richMenuId)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN
  if (!channelAccessToken) throw new Error('缺少 production 的 LINE_CHANNEL_ACCESS_TOKEN')
  const config = { channelAccessToken }
  const menu = JSON.parse(await readFile('dist/rich-menu/menu.json', 'utf8'))
  const png = await readFile('dist/rich-menu/menu.png')
  await publishGrid(new messagingApi.MessagingApiClient(config), new messagingApi.MessagingApiBlobClient(config), menu, png)
}
