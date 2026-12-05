import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/tools/')({
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/tools/geolocation', search, replace: true })
  },
})
