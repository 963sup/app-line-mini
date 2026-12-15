import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/tools')({
  beforeLoad: ({ location, search: { workspace, team } }) => {
    // Retired bookmarks keep account selection without intercepting child routes.
    if (location.pathname === '/tools' || location.pathname === '/tools/') {
      throw redirect({ to: '/home', search: { workspace, team }, replace: true })
    }
  },
})
