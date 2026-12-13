import * as navMsg from '@/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { Sponsors } from '../../../app/features/account'
import { useMiniAppContext } from '../../../app/layouts/workspace/workspace-context'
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
