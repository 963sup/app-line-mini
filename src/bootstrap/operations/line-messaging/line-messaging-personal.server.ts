import { personal } from '../../../contexts/communication/contracts/channel-application.api.ts'
import { personalEvent } from '../../../contexts/communication/adapters/inbound/line/line-personal.adapter.ts'
import type { WebhookBatch } from '../../../contexts/communication/adapters/inbound/line/line-payload.adapter.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  conversationLocations,
  personalSession,
  scopedConversation,
} from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { conversationPermitted } from './line-messaging-line-conversation.server.ts'

export async function handlePersonal(
  batch: WebhookBatch,
  reply: (token: string, text: string, operation: string) => Promise<void>,
) {
  const { destination } = batch
  const events = []
  for (const event of batch.events) {
    const entry = personalEvent(event)
    if (!entry) {
      events.push(event)
      continue
    }
    const { user, id, at, command, token } = entry
    await verifyRuntimeBotDestination(destination)
    const subject = (await principalForLineAccount(user))?.subject
    if (!subject) {
      await reply(token, '請先完成帳戶綁定', 'personal')
      continue
    }
    const db = adminFirestore()
    const locations: Array<string> = []
    if (command.action === 'list') {
      for await (const page of conversationLocations(db, subject, 'managed')) {
        locations.push(
          ...page.filter((row) => row.destination === destination).map((row) => row.groupId),
        )
        break
      }
    }
    const response = await firestoreUnitOfWork(db).run(async (scope) => {
      const state = personalSession(scope, destination, user, subject)
      return personal(
        command,
        { subject, id, at, destination },
        {
          locations,
          session: await state.read(),
          save: state.save,
          now: Date.now(),
          open: async (groupId) => {
            const store = scopedConversation(scope, destination, groupId)
            const record = await store.read()
            if (record && record.policy.subject === subject)
              return {
                record,
                save: store.save,
                evidence: store.evidence,
                permitted: await conversationPermitted(scope, groupId, record),
              }
          },
        },
      )
    })
    if (!response) continue
    const valid = await readFirestoreSnapshot(db, async (scope) => {
      for (const item of response.used) {
        const record = await scopedConversation(scope, destination, item.groupId).read()
        if (
          !record ||
          record.policy.id !== item.policyId ||
          (item.revision !== undefined &&
            (record.revision !== item.revision ||
              (record.noteRevision ?? 0) !== item.noteRevision)) ||
          record.policy.subject !== subject ||
          !(await conversationPermitted(scope, item.groupId, record))
        )
          return false
      }
      return true
    })
    if ((await principalForLineAccount(user))?.subject === subject)
      await reply(token, valid ? response.text : '授權已失效', 'personal')
  }
  return { destination, events }
}
