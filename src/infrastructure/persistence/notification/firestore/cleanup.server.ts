import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** 先讀取通知與訂閱，再由來源交易於所有讀取結束後一併刪除。 */
export async function prepareThreadRemoval(
  db: Firestore,
  transaction: Transaction,
  recipientId: string,
) {
  const docs = await transaction.get(
    db.collection('notificationThreads').where('recipientId', '==', recipientId),
  )
  const watches = await transaction.get(
    db.collection('repositorySubscriptions').where('subject', '==', recipientId),
  )
  const reminders = await transaction.get(
    db.collection('sourceReminderSubscriptions').where('recipientId', '==', recipientId),
  )
  return () => {
    for (const doc of [...docs.docs, ...watches.docs, ...reminders.docs])
      transaction.delete(doc.ref)
  }
}

/** 將指定儲存庫的訂閱刪除加入同一筆來源交易。 */
export async function prepareRepositorySubscriptionRemoval(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  const records = await transaction.get(
    db.collection('repositorySubscriptions').where('repositoryId', '==', repositoryId),
  )
  const reminders = await transaction.get(
    db.collection('sourceReminderSubscriptions').where('target.repositoryId', '==', repositoryId),
  )
  return () => {
    for (const record of [...records.docs, ...reminders.docs]) transaction.delete(record.ref)
  }
}

/** 在來源交易的快照中依固定順序列出追蹤者。 */
export async function repositoryWatchers(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  const records = await transaction.get(
    db
      .collection('repositorySubscriptions')
      .where('repositoryId', '==', repositoryId)
      .select('subject'),
  )
  return records.docs.map((record) => String(record.get('subject'))).sort()
}
