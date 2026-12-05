import { readFile } from 'node:fs/promises'
import { messagingApi } from '@line/bot-sdk'
import { required } from '../../config.server.ts'

async function loadImage(file: string, height?: number) {
  const bytes = await readFile(file)
  if (
    bytes.length < 24 ||
    bytes.length > 1024 * 1024 ||
    !bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
    bytes.readUInt32BE(16) !== 2500 ||
    !(height ? [height] : [843, 1686]).includes(bytes.readUInt32BE(20))
  ) {
    throw new Error('選單圖片需要 符合版型的 2500×843 或 2500×1686 PNG，大小上限 1 MB')
  }
  return new Blob([new Uint8Array(bytes)], { type: 'image/png' })
}

export async function manageRichMenu(
  [command = 'preview', arg, file]: string[],
  menu: (preview: boolean) => messagingApi.RichMenuRequest | null,
) {
  if (command === 'preview') console.log(JSON.stringify(menu(true), null, 2))
  else {
    const config = { channelAccessToken: required('LINE_CHANNEL_ACCESS_TOKEN') }
    const client = new messagingApi.MessagingApiClient(config)
    const images = new messagingApi.MessagingApiBlobClient(config)
    if ((command === 'create' || command === 'create-grid') && arg) {
      const definition =
        command === 'create-grid' && file ? JSON.parse(await readFile(file, 'utf8')) : menu(false)
      if (
        command === 'create-grid' &&
        (!file || definition?.size?.width !== 2500 || definition?.size?.height !== 1686)
      )
        throw new Error('需要六格編輯器匯出的 JSON')
      if (!definition) throw new Error('尚未選用 Rich Menu 入口')
      const image = await loadImage(arg, definition.size.height)
      if (command === 'create-grid') await client.validateRichMenuObject(definition)
      const { richMenuId } = await client.createRichMenu(definition)
      console.log(richMenuId)
      await images.setRichMenuImage(richMenuId, image)
    } else if (command === 'upload' && arg && file) {
      await images.setRichMenuImage(arg, await loadImage(file))
    } else if (command === 'activate' && arg) {
      await client.setDefaultRichMenu(arg)
    } else
      throw new Error(
        '使用 preview、create <png>、create-grid <png> <json>、upload <richMenuId> <png> 或 activate <richMenuId>',
      )
  }
}
