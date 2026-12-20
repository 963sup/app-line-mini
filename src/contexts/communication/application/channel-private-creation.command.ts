import { canConfirmCreation } from '../domain/channel-conversation-creation.policy.ts'
import type {
  CreationIdentity,
  CreationInput,
  CreationKind,
  CreationOwner,
  CreationSession,
} from '../domain/channel-conversation-creation.policy.ts'

type CreationRequest = CreationIdentity & { event: string; time: number; input: CreationInput }
type Outcome = CreationSession | string | undefined
type Decision = { save?: CreationSession; reply?: Outcome; submit?: CreationSession }
type Ports = {
  now: () => number
  uuid: () => string
  read: () => Promise<CreationSession | undefined>
  change: (decide: (current?: CreationSession) => Decision) => Promise<Decision>
  owners: (kind: CreationKind) => Promise<Array<CreationOwner>>
  linked: () => Promise<boolean>
  create: (kind: CreationKind, owner: CreationOwner, name: string, id: string) => Promise<string>
}
const expired = '這張建立卡已失效，請重新輸入「建立」。'
const busy = '建立結果確認中，請稍後再按同一張確認卡。'
const lifetime = 600000
const stepFor = (s: CreationSession) => (s.index < 0 ? 'owner' : s.name ? 'confirm' : 'name')
function validName(value: string) {
  return !!value.trim() && value.length <= 120 && !/[\r\n]/u.test(value)
}
function advance(
  current: CreationSession | undefined,
  r: CreationRequest,
  now: number,
  id: string,
  owners: Array<CreationOwner>,
): Decision {
  const { input, event, time, bot, user, subject } = r
  const card = 'card' in input ? input.card : undefined
  const active = current && current.expires > now
  if (time > now + 30000 || now - time >= lifetime) return { reply: expired }
  if (current && (current.bot !== bot || current.user !== user || current.subject !== subject))
    return { reply: expired }
  if (card && (!active || current.id !== card.id || current.revision !== card.revision))
    return { reply: expired }
  if (active && current.step === 'done' && input.action === 'confirm' && card)
    return { reply: current.result }
  const selected = current && current.index >= 0 ? current.owners.at(current.index) : undefined
  const eligible =
    selected && owners.find((row) => row.id === selected.id && row.label === selected.label)
  const denied = '確認失效或帳戶資格已變更，請重新建立。'
  if (active && current.step === 'executing') {
    if (input.action !== 'confirm' || !card || now - current.attempt < 30000) return { reply: busy }
    if (!eligible || (current.kind !== 'team' && eligible.version !== selected.version))
      return { reply: denied }
    // Retry a lost result with the original source request, never a new identifier.
    const retry = { ...current, attempt: now }
    return { save: retry, submit: retry }
  }
  if (current && (time < current.last || current.events.includes(event))) return { reply: expired }
  if (input.action === 'start' || input.action === 'restart') {
    if (
      input.action === 'restart' &&
      (!active || current.step === 'done' || current.step === 'cancelled')
    )
      return { reply: expired }
    const kind = input.action === 'start' ? input.kind : current?.kind
    if (!kind || !owners.length)
      return {
        save: current
          ? {
              ...current,
              step: 'cancelled',
              owners: [],
              name: '',
              result: '',
              last: time,
              events: [event],
            }
          : undefined,
        reply: '目前沒有符合建立資格的帳戶。',
      }
    const name = input.action === 'start' && validName(input.name) ? input.name : ''
    const next: CreationSession = {
      bot,
      user,
      subject,
      id: event,
      requestId: id,
      kind,
      step: 'name',
      owners,
      index: owners.length === 1 ? 0 : -1,
      page: 0,
      name,
      revision: 1,
      expires: now + lifetime,
      last: time,
      events: [...(current?.events.slice(-100) ?? []), event],
      attempt: 0,
      result: '',
    }
    next.step = stepFor(next)
    return { save: next, reply: next }
  }
  if (!active || current.step === 'done' || current.step === 'cancelled')
    return { reply: card || current?.step === 'name' ? expired : undefined }

  const next = {
    ...current,
    revision: current.revision + 1,
    last: time,
    events: [...current.events, event],
  }
  if (input.action === 'confirm') {
    if (!card || current.step !== 'confirm') return { reply: expired }
    const allowed = !!eligible && eligible.version === selected.version
    if (
      !canConfirmCreation(current, { bot, user, subject, ...card, now, allowed }) ||
      !validName(current.name)
    )
      return { save: { ...next, step: 'cancelled', owners: [], name: '' }, reply: denied }
    const submit: CreationSession = {
      ...next,
      revision: current.revision,
      step: 'executing',
      attempt: now,
    }
    return { save: submit, submit }
  }
  if (input.action === 'cancel') {
    return { save: { ...next, step: 'cancelled', owners: [], name: '' }, reply: '已取消建立。' }
  }
  if (input.action === 'name') {
    if (current.step !== 'name') return {}
    if (!validName(input.name)) return { reply: '請輸入 1 至 120 字的單行名稱。' }
    next.name = input.name.trim()
  } else if (input.action === 'back' || input.action === 'edit') {
    if (current.step === 'confirm') next.name = ''
    else if (current.step === 'name' && current.owners.length > 1) next.index = -1
    else return { reply: expired }
  } else if (current.step === 'owner') {
    if (
      input.action === 'choose' &&
      input.index !== undefined &&
      current.owners[input.index] &&
      Math.floor(input.index / 6) === current.page
    )
      next.index = input.index
    else if (input.action === 'next' && current.owners[(current.page + 1) * 6]) next.page++
    else if (input.action === 'previous' && current.page > 0) next.page--
    else return { reply: expired }
  } else return { reply: expired }
  next.step = stepFor(next)
  return { save: next, reply: next }
}

/** Claim a revision atomically. Source use cases and LINE calls never run in a retried session transaction. */
export async function privateCreation(request: CreationRequest, ports: Ports): Promise<Outcome> {
  const input = request.input
  const prior = input.action === 'start' ? undefined : await ports.read()
  if (input.action !== 'start' && !prior) return 'card' in input && input.card ? expired : undefined
  if (input.action === 'name' && prior?.step !== 'name') return
  const kind = input.action === 'start' ? input.kind : prior?.kind
  const owners =
    kind && (input.action === 'start' || input.action === 'restart' || input.action === 'confirm')
      ? await ports.owners(kind)
      : []
  const id = ports.uuid()
  const { reply, submit } = await ports.change((current) => {
    if (
      input.action !== 'start' &&
      (current?.id !== prior?.id || current?.revision !== prior?.revision)
    )
      return { reply: expired }
    return advance(current, request, ports.now(), id, owners)
  })
  if (!submit) return reply
  const owner = submit.owners[submit.index]
  let result: string
  try {
    result =
      (await ports.linked()) && ports.now() < submit.expires
        ? await ports.create(submit.kind, owner, submit.name, submit.requestId)
        : expired
  } catch {
    return busy
  }
  const completed = await ports.change((current) => {
    if (
      current?.id !== submit.id ||
      current.step !== 'executing' ||
      current.attempt !== submit.attempt
    )
      return { reply: busy }
    return { save: { ...current, step: 'done', owners: [], name: '', result }, reply: result }
  })
  return completed.reply
}

type Result = Promise<{ status: string }>
type Sources = {
  organization: (input: { action: 'create'; accountId: string; name: string }) => Result
  team: (input: {
    action: 'create'
    accountId: string
    teamId: string
    expectedVersion: number
    name: string
  }) => Result
  teamExists: (owner: string, teamId: string, name: string) => Promise<boolean>
  project: (input: { title: string; organizationId?: string; requestId: string }) => Result
  repository: (input: { name: string; ownerId: string; requestId: string }) => Result
}

/** Each source receives its own durable identity and performs its normal authorization. */
export function creationSubmitter(subject: string, sources: Sources): Ports['create'] {
  return async (kind, owner, name, requestId) => {
    const accountId = owner.id
    const success = '已建立「' + name + '」\n所屬帳戶｜' + owner.label
    let result
    switch (kind) {
      case 'organization':
        if (accountId !== subject) return '無法以此帳戶建立組織。'
        result = await sources.organization({
          action: 'create',
          accountId: 'organization:' + requestId,
          name,
        })
        break
      case 'team': {
        const teamId = accountId + '/' + requestId
        result = await sources.team({
          action: 'create',
          accountId,
          teamId,
          expectedVersion: owner.version,
          name,
        })
        if (result.status === 'conflict' && (await sources.teamExists(accountId, teamId, name)))
          return success
        break
      }
      case 'project':
        result = await sources.project({
          title: name,
          requestId,
          ...(accountId !== subject && { organizationId: accountId }),
        })
        break
      case 'repository':
        result = await sources.repository({ ownerId: accountId, name, requestId })
        break
    }
    if (result.status === 'ok') return success
    if (result.status === 'invalid') return '名稱或資料不符合規則，請重新建立。'
    if (result.status === 'conflict') return '帳戶或資源已變更，請先查詢結果再重新建立。'
    return '目前沒有建立權限，請重新選擇帳戶。'
  }
}
