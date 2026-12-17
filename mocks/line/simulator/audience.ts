import type { IncomingMessage, ServerResponse } from 'node:http'
import { buffer, json } from 'node:stream/consumers'
import type { manageAudience } from '@line/bot-sdk'

export function audienceSimulator() {
  let nextId = 1
  const groups = new Map<number, { group: manageAudience.AudienceGroup; ids: Set<string> }>()
  return async (request: IncomingMessage, response: ServerResponse) => {
    function send(status: number, body: object = {}) {
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    }
    const url = new URL(request.url!, 'http://localhost')
    const [, id, action] = url.pathname.split('/audienceGroup')[1].split('/')
    if (id === 'shared') {
      // No external ad account is linked to the local channel.
      return action === 'list'
        ? send(200, { audienceGroups: [], hasNextPage: false, totalCount: 0, page: 1, size: 20 })
        : send(404)
    }
    if (['upload', 'click', 'imp'].includes(id)) {
      let body: manageAudience.CreateAudienceGroupRequest & {
        audienceGroupId?: number
        requestId?: string
      }
      if (action === 'byFile') {
        const headers = { 'content-type': request.headers['content-type'] ?? '' }
        const form = await new Response(new Uint8Array(await buffer(request)), {
          headers,
        }).formData()
        const file = form.get('file')
        const description = form.get('description')
        if (!(file instanceof Blob)) return send(400)
        body = {
          description: typeof description === 'string' ? description : '',
          audienceGroupId: Number(form.get('audienceGroupId')),
          audiences: (await file.text())
            .trim()
            .split(/\r?\n/)
            .map((itemId) => ({ id: itemId })),
        }
      } else body = (await json(request)) as typeof body
      if (id !== 'upload' && !body.requestId) return send(400)
      const members = body.audiences?.map((item) => item.id) ?? []
      if (!members.every((value): value is string => typeof value === 'string' && !!value))
        return send(400)
      if (request.method === 'POST' && body.description) {
        const ids = new Set(members)
        const group = {
          audienceGroupId: nextId++,
          description: body.description,
          created: Math.floor(Date.now() / 1000),
          status: 'READY',
          type: id === 'upload' ? 'UPLOAD' : id === 'click' ? 'CLICK' : 'IMP',
          audienceCount: ids.size,
          permission: 'READ_WRITE',
          createRoute: 'MESSAGING_API',
        } as const
        groups.set(group.audienceGroupId, { group, ids })
        return send(202, group)
      }
      const entry = groups.get(Number(body.audienceGroupId))
      if (!entry || request.method !== 'PUT') return send(400)
      for (const value of members) entry.ids.add(value)
      entry.group.audienceCount = entry.ids.size
      return send(202)
    }
    if (id === 'list' && request.method === 'GET') {
      const page = Number(url.searchParams.get('page'))
      const size = Number(url.searchParams.get('size') ?? 20)
      if (page < 1 || size < 1) return send(400)
      const description = (url.searchParams.get('description') ?? '').toLowerCase()
      const status = url.searchParams.get('status')
      const all = Array.from(groups.values(), (entry) => entry.group).filter(
        (group) =>
          group.description?.toLowerCase().includes(description) &&
          (!status || group.status === status),
      )
      return send(200, {
        audienceGroups: all.slice((page - 1) * size, page * size),
        page,
        size,
        totalCount: all.length,
        hasNextPage: page * size < all.length,
        readWriteAudienceGroupTotalCount: groups.size,
      })
    }
    const entry = groups.get(Number(id))
    if (!entry) return send(404)
    if (request.method === 'GET') return send(200, { audienceGroup: entry.group, jobs: [] })
    if (request.method === 'DELETE') {
      groups.delete(Number(id))
      return send(200)
    }
    if (request.method === 'PUT' && action === 'updateDescription') {
      const body = (await json(request)) as manageAudience.UpdateAudienceGroupDescriptionRequest
      if (!body.description) return send(400)
      entry.group.description = body.description
      return send(200)
    }
    return send(404)
  }
}
