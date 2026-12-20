import { PublicAccountSummary } from '../../../features/account/public-summary/account-public-summary.entry'
import { NotFoundPage } from '../../pages-not-found.page'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { useSlugAddress } from '../../../features/account/slug/account-slug.entry'
import { failureText } from '../../../feedback/feedback-failure-text.model'

type Params = { username: string; slug: string }
type Props = Params & {
  publicTitle?: string | null
  collection: 'Team' | 'Repository' | 'Enterprise' | 'EnterpriseTeam'
  render: (address: Params & { ownerId: string; id: string }) => ReactNode
}
export function SlugAddress(props: Props) {
  const session = useMiniAppContext()
  return session ? (
    <Address {...props} subject={session.account.id} />
  ) : props.publicTitle ? (
    <PublicAccountSummary title={props.publicTitle} />
  ) : null
}
function Address({
  subject,
  collection,
  username,
  slug,
  render,
  publicTitle,
}: Props & { subject: string }) {
  const query = useSlugAddress(subject, collection, username, slug)
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.data.status !== 'ok' || !query.data.slug)
    return publicTitle ? <PublicAccountSummary title={publicTitle} /> : <NotFoundPage announce />
  return render({ ...query.data, slug: query.data.slug })
}
