import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/tools/')({
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/tools/geolocation', search, replace: true })
  },
})
