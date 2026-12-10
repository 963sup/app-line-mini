import { createFileRoute } from '@tanstack/react-router'
import { DistanceToolPage } from '../../../../app/pages/tools/distance-page'

export const Route = createFileRoute('/_mini-app/tools/distance')({ component: DistanceToolPage })
