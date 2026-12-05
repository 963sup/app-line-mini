import { createFileRoute } from '@tanstack/react-router'
import { GeolocationTool } from '../../../integrations/geolocation/ui'

export const Route = createFileRoute('/_workspace/tools/geolocation')({ component: GeolocationTool })
