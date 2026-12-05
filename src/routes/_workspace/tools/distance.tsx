import { createFileRoute } from '@tanstack/react-router'
import { DistanceTool } from '../../../integrations/google-maps/ui'

export const Route = createFileRoute('/_workspace/tools/distance')({ component: DistanceTool })
