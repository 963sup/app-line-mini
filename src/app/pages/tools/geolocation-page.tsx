import { createFileRoute } from '@tanstack/react-router'
import * as m from '@/app/i18n/generated/messages.js'
import { GeolocationTool } from '../../features/tools/geolocation'

function GeolocationToolPage() {
  return (
    <>
      <h1>{m.location()}</h1>
      <GeolocationTool />
    </>
  )
}

export const Route = createFileRoute('/_mini-app/tools/geolocation')({
  component: GeolocationToolPage,
})
