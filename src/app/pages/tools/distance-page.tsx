import * as m from '@/app/i18n/generated/messages.js'
import { DistanceTool } from '../../features/tools/google-maps'

export function DistanceToolPage() {
  return (
    <>
      <h1>{m.measure_distance()}</h1>
      <DistanceTool />
    </>
  )
}
