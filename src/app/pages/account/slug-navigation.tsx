import { NotFoundPage } from '../not-found-page'
import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'
import { useSlugAddress } from '../../features/account/slug'
import { failureText } from '../../feedback/failure-text'

type Params = { username: string; slug: string }
type Props = Params & {
  collection: 'Team' | 'Repository'
  render: (address: Params & { ownerId: string; id: string }) => ReactNode
}
export function SlugAddress(props: Props) {
  const session = useMiniAppContext()
  return session ? <Address {...props} subject={session.account.id} /> : null
}
function Address({ subject, collection, username, slug, render }: Props & { subject: string }) {
  const query = useSlugAddress(subject, collection, username, slug)
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.data.status !== 'ok' || !query.data.slug) return <NotFoundPage announce />
  return render({ ...query.data, slug: query.data.slug })
}
