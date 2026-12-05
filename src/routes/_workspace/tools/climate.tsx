import { createFileRoute } from '@tanstack/react-router'
import { ClimateTool } from '../../../integrations/cwa/ui'

export const Route = createFileRoute('/_workspace/tools/climate')({ component: ClimateTool })
