import { readFile } from 'node:fs/promises'
import type { messagingApi } from '@line/bot-sdk'
import { botClient } from '../line-client.server.ts'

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

export async function manageRichMenu([command, arg, file]: Array<string>) {
  if ((command === 'create' || command === 'create-grid') && arg && file) {
    const definition: Partial<messagingApi.RichMenuRequest> | null = JSON.parse(
      await readFile(file, 'utf8'),
    )
    if (
      !definition ||
      !definition.size ||
      definition.size.width !== 2500 ||
      typeof definition.size.height !== 'number' ||
      !(command === 'create-grid' ? [1686] : [843, 1686]).includes(definition.size.height)
    )
      throw new Error('需要符合 LINE 規格的選單 JSON')
    const image = await loadImage(arg, definition.size.height)
    const client = await botClient()
    await client.validateRichMenuObject(definition)
    const { richMenuId } = await client.createRichMenu(definition)
    console.log(richMenuId)
    await client.setRichMenuImage(richMenuId, image)
  } else if (command === 'upload' && arg && file) {
    const image = await loadImage(file)
    await (await botClient()).setRichMenuImage(arg, image)
  } else if (command === 'activate' && arg) {
    await (await botClient()).setDefaultRichMenu(arg)
  } else {
    throw new Error(
      '使用 create <png> <json>、create-grid <png> <json>、upload <richMenuId> <png> 或 activate <richMenuId>',
    )
  }
}
