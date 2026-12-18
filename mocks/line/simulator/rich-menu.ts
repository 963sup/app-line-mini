import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { buffer, json } from 'node:stream/consumers'
import type { messagingApi } from '@line/bot-sdk'

export function richMenuSimulator() {
  const menus = new Map<string, messagingApi.RichMenuResponse>()
  const images = new Map<string, Buffer>()
  const aliases = new Map<string, string>()
  const batches = new Map<string, string>()
  const links = new Map<string, string>()
  return async (req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? ''
    const send = (status: number, data: object = {}) =>
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data))
    const parsed = new URL(url, 'http://localhost')
    const [, area, id, action] = parsed.pathname.slice('/v2/bot'.length).split('/')
    if (id === 'bulk' && req.method === 'POST') {
      const body = (await json(req)) as messagingApi.RichMenuBulkLinkRequest
      if (
        !Array.isArray(body.userIds) ||
        !body.userIds.length ||
        (action === 'link' && !images.has(body.richMenuId))
      )
        return send(400)
      for (const user of body.userIds) {
        if (action === 'link') links.set(user, body.richMenuId)
        else if (action === 'unlink') links.delete(user)
      }
      return send(202)
    }
    if (id === 'progress' && action === 'batch' && req.method === 'GET') {
      const acceptedTime = batches.get(parsed.searchParams.get('requestId') ?? '')
      return acceptedTime
        ? send(200, { acceptedTime, completedTime: acceptedTime, phase: 'succeeded' })
        : send(404)
    }
    if ((id === 'batch' || (id === 'validate' && action === 'batch')) && req.method === 'POST') {
      const { operations } = (await json(req)) as messagingApi.RichMenuBatchRequest
      if (
        !Array.isArray(operations) ||
        !operations.length ||
        operations.some(
          (op) =>
            (op.type === 'link' && (!menus.has(op.from) || !images.has(op.to))) ||
            (op.type === 'unlink' && !menus.has(op.from)),
        )
      )
        return send(400)
      if (id === 'validate') return send(200)
      for (const op of operations) {
        for (const [user, menu] of links) {
          if (user === 'all') continue
          if (op.type === 'unlinkAll' || (op.type === 'unlink' && op.from === menu))
            links.delete(user)
          if (op.type === 'link' && op.from === menu) links.set(user, op.to)
        }
      }
      const requestId = randomUUID()
      batches.set(requestId, new Date().toISOString())
      res.setHeader('x-line-request-id', requestId)
      return send(202)
    }
    if (area === 'user') {
      const menu = url.split('/')[6]
      if (req.method === 'POST' && images.has(menu)) {
        links.set(id, menu)
        return send(200)
      }
      if (req.method === 'DELETE') {
        links.delete(id)
        return send(200)
      }
      const richMenuId = links.get(id)
      return req.method === 'GET' && richMenuId ? send(200, { richMenuId }) : send(404)
    }
    if (id === 'alias') {
      if (req.method === 'GET' && action === 'list')
        return send(200, {
          aliases: Array.from(aliases, ([richMenuAliasId, richMenuId]) => ({
            richMenuAliasId,
            richMenuId,
          })),
        })
      if (req.method === 'GET')
        return aliases.has(action)
          ? send(200, { richMenuAliasId: action, richMenuId: aliases.get(action) })
          : send(404)
      if (req.method === 'DELETE') return send(aliases.delete(action) ? 200 : 404)
      if (req.method === 'POST') {
        const body = (await json(req)) as messagingApi.CreateRichMenuAliasRequest
        const alias = action || body.richMenuAliasId
        if (
          !alias ||
          !menus.has(body.richMenuId) ||
          (action ? !aliases.has(alias) : aliases.has(alias))
        )
          return send(400)
        aliases.set(alias, body.richMenuId)
        return send(200)
      }
    }
    if (id === 'list' && req.method === 'GET')
      return send(200, { richmenus: Array.from(menus.values()) })
    if ((!id || id === 'validate') && req.method === 'POST') {
      const body = (await json(req)) as messagingApi.RichMenuRequest
      if (!body.name || !body.size || !body.chatBarText || !body.areas?.length) return send(400)
      if (id === 'validate') return send(200)
      const richMenuId = 'richmenu-' + randomUUID().replaceAll('-', '')
      menus.set(richMenuId, {
        size: body.size,
        name: body.name,
        chatBarText: body.chatBarText,
        areas: body.areas,
        selected: body.selected ?? false,
        richMenuId,
      })
      return send(200, { richMenuId })
    }
    if (!menus.has(id)) return send(404)
    if (action === 'content') {
      if (req.method === 'POST') {
        images.set(id, await buffer(req))
        return send(200)
      }
      const image = images.get(id)
      return image ? res.writeHead(200, { 'content-type': 'image/png' }).end(image) : send(404)
    }
    if (req.method === 'GET') return send(200, menus.get(id))
    if (req.method === 'DELETE') {
      menus.delete(id)
      images.delete(id)
      return send(200)
    }
    return send(404)
  }
}
