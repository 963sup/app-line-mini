import type { ChatLink, ChatLinkStore } from '../../../../../contracts/channel-persistence.api.ts'

import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

export function chatLinks(scope: TransactionScope): ChatLinkStore {
  const { db, transaction } = firestoreTransaction(scope)
  const links = db.collection('accountChatLinks')
  const ref = (subject: string) => links.doc(stableTupleKey(['uid', subject]))
  const reverse = (bot: string, chat: string) => links.doc(stableTupleKey(['chat', bot, chat]))
  const prior = new Map<string, ChatLink>()
  async function account(subject: string) {
    const value = (await transaction.get(ref(subject))).data()
    if (!value) return
    if (
      value.subject !== subject ||
      !Number.isSafeInteger(value.changed) ||
      typeof value.bot !== 'string' ||
      !['closed', 'issued', 'pending', 'linked'].includes(value.state) ||
      (['issued', 'pending'].includes(value.state) && !Number.isSafeInteger(value.expires)) ||
      (['linked', 'pending'].includes(value.state) &&
        !(typeof value.chat === 'string' && /^[1-9]\d*$/.test(value.chat))) ||
      (value.state === 'linked' && typeof value.generation !== 'string')
    )
      throw Error('Invalid chat binding')
    const record = value as ChatLink
    prior.set(subject, record)
    return record
  }
  return {
    account,
    async active(subject) {
      return (await transaction.get(db.collection('users').doc(subject))).exists
    },
    async challenge(digest) {
      const rows = await transaction.get(links.where('challenge', '==', digest).limit(2))
      if (rows.size !== 1) return
      const subject: unknown = rows.docs[0]?.get('subject')
      if (typeof subject === 'string') return account(subject)
    },
    async byChat(bot, chat) {
      const subject: unknown = (await transaction.get(reverse(bot, chat))).get('subject')
      if (typeof subject !== 'string') return
      const link = await account(subject)
      if (link && 'chat' in link && link.bot === bot && link.chat === chat) return link
    },
    async save(link) {
      const old = prior.get(link.subject)
      if (old && 'chat' in old && !('chat' in link)) {
        const previous = reverse(old.bot, old.chat)
        if ((await transaction.get(previous)).get('subject') === link.subject)
          transaction.delete(previous)
      }
      if ('chat' in link) transaction.set(reverse(link.bot, link.chat), { subject: link.subject })
      transaction.set(ref(link.subject), link)
    },
  }
}

export async function prepareChatRemoval(scope: TransactionScope, subject: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const links = db.collection('accountChatLinks')
  const account = links.doc(stableTupleKey(['uid', subject]))
  const record = await chatLinks(scope).account(subject)
  const reverse =
    record && 'chat' in record
      ? links.doc(stableTupleKey(['chat', record.bot, record.chat]))
      : undefined
  const owned = reverse && (await transaction.get(reverse)).get('subject') === subject
  return () => {
    if (record) transaction.delete(account)
    if (owned) transaction.delete(reverse)
  }
}
