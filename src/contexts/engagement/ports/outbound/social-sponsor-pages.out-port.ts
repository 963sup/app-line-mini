import type { OwnershipFacts } from '../../../governance/contracts/organization-public.api.ts'
import type {
  SponsorAccount,
  SponsorProfile,
  changeSavedSponsors,
} from '../../domain/social-sponsors-sponsor-page.aggregate.ts'

type Missing = { status: 'not-found' }
type CanPublishOrganization = (facts: OwnershipFacts) => boolean

/** Mutations reread the actor and relevant source facts inside the transaction that applies the decision. */
export interface SponsorPages {
  list: (
    subject: string,
    canPublish: CanPublishOrganization,
  ) => Promise<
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
  /** The transaction may retry the decision. Keep it side-effect free; removal also works after unpublication. */
  save: (
    subject: string,
    accountId: string,
    requirePublished: boolean,
    decide: (ids: Array<string>, published: boolean) => ReturnType<typeof changeSavedSponsors>,
  ) => Promise<Missing | { status: 'ok' } | { status: 'conflict'; message: string }>
  publish: (
    subject: string,
    organizationId: string | undefined,
    profile: SponsorProfile | null,
    canPublish: CanPublishOrganization,
  ) => Promise<Missing | { status: 'forbidden' } | { status: 'ok' }>
}
