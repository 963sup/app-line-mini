import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { Sponsors } from '../../../features/account/account-public.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export const Route = createFileRoute('/_mini-app/sponsors')({ component: SponsorsRoute })

function SponsorsRoute() {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <h1>{navMsg.sponsors()}</h1>
      <Sponsors key={session.account.id} subject={session.account.id} />
    </>
  )
}
