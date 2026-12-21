import { createFileRoute } from '@tanstack/react-router'
import { lazy } from 'react'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

const CurrentProfilePage = lazy(async () => ({
  default: (await import('./iam-current-profile.page')).CurrentProfilePage,
}))

export const Route = createFileRoute('/_mini-app/profile/')({ component: RoutePage })

function RoutePage() {
  const session = useMiniAppContext()
  return session ? <CurrentProfilePage {...session} /> : null
}
