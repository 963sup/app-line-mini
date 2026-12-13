import * as m from '@/app/i18n/generated/messages.js'
import { ClimateTool } from '../../features/tools/cwa'

export function ClimateToolPage() {
  return (
    <>
      <h1>{m.weather()}</h1>
      <ClimateTool />
    </>
  )
}
