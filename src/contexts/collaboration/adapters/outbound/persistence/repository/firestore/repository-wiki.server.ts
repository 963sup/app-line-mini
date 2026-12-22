import {
  mayWriteWiki,
  sameWikiRename,
  sameWikiRevision,
} from '../../../../../contracts/repository-persistence.api.ts'
import { canAdvanceVersion } from '../../../../../../../core/resource/resource-version.core.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  RenameWiki,
  SaveWikiRevision,
  WikiReader,
} from '../../../../../contracts/repository-persistence.api.ts'

type Page = { repositoryId: string; slug: string; version: number; pathVersion: number }

/** 讀寫 Wiki 版本及路徑收據，在同一交易重驗當前儲存庫的權限。 */
export function wikiStore(
  db: Firestore,
  repositoryId: string,
  subject: string,
  access: {
    mayRead: (attempt: TransactionScope) => Promise<boolean>
    writeSource: (
      attempt: TransactionScope,
    ) => Promise<{ archived?: boolean; features?: { wiki?: boolean } } | undefined>
  },
) {
  const paths = db.collection('wikiSlugs')
  const pages = db.collection('wikiPages')
  const pathRef = (slug: string) => paths.doc(stableTupleKey([repositoryId, slug]))
  async function resolve(transaction: Transaction, slug: string) {
    const id = (await transaction.get(pathRef(slug))).get('pageId')
    const ref = pages.doc(typeof id === 'string' ? id : stableTupleKey([repositoryId, slug]))
    const page = (await transaction.get(ref)).data() as Page | undefined
    return { ref, page: page?.repositoryId === repositoryId ? page : undefined }
  }

  const reader: WikiReader = {
    list: () =>
      runFirestoreTransaction(
        db,
        async (transaction, attempt) => {
          if (!(await access.mayRead(attempt))) return []
          const result = await transaction.get(pages.where('repositoryId', '==', repositoryId))
          return result.docs
            .map((doc) => ({ slug: String(doc.get('slug')), version: Number(doc.get('version')) }))
            .sort((a, b) => a.slug.localeCompare(b.slug))
        },
        { readOnly: true },
      ),
    revision: (slug, version) =>
      runFirestoreTransaction(
        db,
        async (transaction, attempt) => {
          if (!(await access.mayRead(attempt))) return undefined
          const { ref, page } = await resolve(transaction, slug)
          if (!page) return undefined
          const number = version ?? page.version
          const content = (
            await transaction.get(ref.collection('revisions').doc(String(number)))
          ).get('content')
          return typeof content === 'string'
            ? { content, slug: page.slug, version: number, pathVersion: page.pathVersion }
            : undefined
        },
        { readOnly: true },
      ),
  }

  const save: SaveWikiRevision = ({ slug, expectedVersion, content }) =>
    runFirestoreTransaction(db, async (transaction, attempt) => {
      if (!mayWriteWiki(await access.writeSource(attempt))) return false
      const { ref, page } = await resolve(transaction, slug)
      if (!canAdvanceVersion(expectedVersion)) return false
      const nextVersion = expectedVersion + 1
      const revision = ref.collection('revisions').doc(String(nextVersion))
      if ((page?.version ?? 0) !== expectedVersion) {
        const recorded = await transaction.get(revision)
        return sameWikiRevision(recorded.data(), subject, content, slug, expectedVersion)
      }
      if (!page) transaction.create(pathRef(slug), { pageId: ref.id })
      transaction.create(revision, {
        content,
        author: subject,
        ...(!page && { initialSlug: slug }),
      })
      transaction.set(ref, {
        repositoryId,
        slug: page?.slug ?? slug,
        version: nextVersion,
        pathVersion: page?.pathVersion ?? 0,
      } satisfies Page)
      return true
    })

  const rename: RenameWiki = ({ slug, newSlug, expectedPathVersion }) =>
    runFirestoreTransaction(db, async (transaction, attempt) => {
      if (!mayWriteWiki(await access.writeSource(attempt)) || slug === newSlug) return false
      const { ref, page } = await resolve(transaction, slug)
      if (!page) return false
      if (!canAdvanceVersion(expectedPathVersion)) return false
      const version = expectedPathVersion + 1
      const receipt = ref.collection('pathChanges').doc(String(version))
      if (page.slug !== slug || page.pathVersion !== expectedPathVersion) {
        const recorded = await transaction.get(receipt)
        return sameWikiRename(recorded.data(), subject, slug, newSlug)
      }
      const target = pathRef(newSlug)
      const existing = await transaction.get(target)
      if (existing.exists && existing.get('pageId') !== ref.id) return false
      if (!existing.exists) transaction.create(target, { pageId: ref.id })
      transaction.create(receipt, { author: subject, from: slug, to: newSlug })
      transaction.update(ref, { slug: newSlug, pathVersion: version })
      return true
    })

  return { reader, save, rename }
}
