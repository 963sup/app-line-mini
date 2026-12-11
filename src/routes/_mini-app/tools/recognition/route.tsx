import { createFileRoute } from '@tanstack/react-router'
import { RecognitionToolPage } from '../../../../app/pages/tools/recognition-page'

export const Route = createFileRoute('/_mini-app/tools/recognition')({
  component: RecognitionToolPage,
})
