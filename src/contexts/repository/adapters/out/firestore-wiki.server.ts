import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { firestoreRepositories, type RepositoryScope } from './firestore-repository.server.ts'
import type { WikiReader } from '../../application/ports/out/read-wiki.ts'
import type { RenameWiki } from '../../application/ports/out/rename-wiki.ts'
import type { SaveWikiRevision } from '../../application/ports/out/revise-wiki.ts'

type Page = { repositoryId: string; slug: string; version: number; pathVersion: number }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreWiki(db: Firestore, scope: RepositoryScope) {
  const { repositoryId, subject } = scope
  const paths = db.collection('wikiSlugs')
  const pages = db.collection('wikiPages')
  const repositories = firestoreRepositories(db)
  const pathRef = (slug: string) => paths.doc(key(repositoryId, slug))
  async function resolve(transaction: Transaction, slug: string) {
    const id = (await transaction.get(pathRef(slug))).get('pageId')
    const ref = pages.doc(typeof id === 'string' ? id : key(repositoryId, slug))
    const page = (await transaction.get(ref)).data() as Page | undefined
    return { ref, page: page?.repositoryId === repositoryId ? page : undefined }
  }

  const reader: WikiReader = {
    list: () =>
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return []
          const result = await transaction.get(pages.where('repositoryId', '==', repositoryId))
          return result.docs
            .map((doc) => ({ slug: String(doc.get('slug')), version: Number(doc.get('version')) }))
            .sort((a, b) => a.slug.localeCompare(b.slug))
        },
        { readOnly: true },
      ),
    revision: (slug, version) =>
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return undefined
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
    db.runTransaction(async (transaction) => {
      const repository = await repositories.scope(transaction, scope)
      if (!repository || repository.archived) return false
      const { ref, page } = await resolve(transaction, slug)
      const nextVersion = expectedVersion + 1
      const revision = ref.collection('revisions').doc(String(nextVersion))
      if ((page?.version ?? 0) !== expectedVersion) {
        const recorded = await transaction.get(revision)
        return (
          recorded.get('author') === subject &&
          recorded.get('content') === content &&
          (expectedVersion > 0 || recorded.get('initialSlug') === slug)
        )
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
    db.runTransaction(async (transaction) => {
      const repository = await repositories.scope(transaction, scope)
      if (!repository || repository.archived || slug === newSlug) return false
      const { ref, page } = await resolve(transaction, slug)
      if (!page) return false
      const version = expectedPathVersion + 1
      const receipt = ref.collection('pathChanges').doc(String(version))
      if (page.slug !== slug || page.pathVersion !== expectedPathVersion) {
        const recorded = await transaction.get(receipt)
        return (
          recorded.get('author') === subject &&
          recorded.get('from') === slug &&
          recorded.get('to') === newSlug
        )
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
