import type {
  SponsorAccount,
  SponsorProfile,
} from '../../domain/social-sponsors-sponsor-page.aggregate.ts'

type Missing = { status: 'not-found' }

/** List the actor’s eligible pages; publication rechecks source direct ownership and bookmarks recheck publication in their transactions. */
export interface SponsorPages {
  list: (subject: string) => Promise<
    | Missing
    | {
        status: 'ok'
        owned: Array<SponsorAccount>
        published: Array<SponsorAccount>
        saved: Array<SponsorAccount>
      }
  >
  listBookmarks: (
    subject: string,
  ) => Promise<Missing | { status: 'ok'; bookmarks: Array<SponsorAccount> }>
  /** Re-read publication and apply the Social bookmark invariant in the transaction; removal survives withdrawal. */
  save: (
    subject: string,
    accountId: string,
    saved: boolean,
  ) => Promise<Missing | { status: 'ok' } | { status: 'conflict'; message: string }>
  publish: (
    subject: string,
    organizationId: string | undefined,
    profile: SponsorProfile | null,
  ) => Promise<Missing | { status: 'forbidden' } | { status: 'ok' }>
}
