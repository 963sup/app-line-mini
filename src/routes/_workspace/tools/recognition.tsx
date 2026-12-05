import { createFileRoute } from '@tanstack/react-router'
import { RecognitionTool } from '../../../integrations/openai/ui'

export const Route = createFileRoute('/_workspace/tools/recognition')({ component: RecognitionTool })
