import { createFileRoute } from '@tanstack/react-router'
import { GeolocationToolPage } from '../../../../app/pages/tools/geolocation-page'

export const Route = createFileRoute('/_mini-app/tools/geolocation')({
  component: GeolocationToolPage,
})
