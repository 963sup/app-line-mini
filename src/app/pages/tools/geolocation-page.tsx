import * as m from '@/app/i18n/generated/messages.js'
import { GeolocationTool } from '../../features/tools/geolocation'

export function GeolocationToolPage() {
  return (
    <>
      <h1>{m.location()}</h1>
      <GeolocationTool />
    </>
  )
}
