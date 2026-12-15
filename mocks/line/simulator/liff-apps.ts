import type { IncomingMessage, ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'
import type { liff } from '@line/bot-sdk'

export function liffAppSimulator() {
  const apps = new Map<string, liff.LiffApp>()
  let sequence = 0
  return async (request: IncomingMessage, response: ServerResponse) => {
    function send(status: number, body: object = {}) {
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    }
    const id = request.url?.split('/')[4] ?? ''
    if (request.method === 'GET' && !id) return send(200, { apps: Array.from(apps.values()) })
    if (request.method === 'POST' && !id) {
      const body = (await json(request)) as Partial<liff.AddLiffAppRequest>
      if (
        !Object.hasOwn(body, 'view') ||
        body.view == null ||
        typeof body.view.url !== 'string' ||
        !body.view.url.startsWith('https://')
      )
        return send(400)
      const liffId = 'fixture-' + ++sequence
      apps.set(liffId, { ...body, view: body.view, liffId })
      return send(200, { liffId })
    }
    const app = apps.get(id)
    if (!app) return send(404)
    if (request.method === 'PUT') {
      const body = (await json(request)) as liff.UpdateLiffAppRequest
      apps.set(id, { ...app, ...body, view: { ...app.view!, ...body.view }, liffId: id })
      return send(200)
    }
    if (request.method === 'DELETE') {
      apps.delete(id)
      return send(200)
    }
    return send(404)
  }
}
