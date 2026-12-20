import { createFileRoute } from '@tanstack/react-router'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { GeolocationTool } from '../../features/geolocation/geolocation-public.entry'

function GeolocationToolPage() {
  return (
    <>
      <h1>{m.location()}</h1>
      <GeolocationTool />
    </>
  )
}

export const Route = createFileRoute('/_mini-app/geolocation')({
  component: GeolocationToolPage,
})
