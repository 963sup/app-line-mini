import { createFileRoute } from '@tanstack/react-router'
import { GeolocationTool } from '../../features/geolocation/geolocation-public.entry'

export const Route = createFileRoute('/_mini-app/geolocation')({
  component: GeolocationTool,
})
