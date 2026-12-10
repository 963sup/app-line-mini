import { createFileRoute } from '@tanstack/react-router'
import { IssueTemplatesPage } from '../../../../app/pages/tools/templates-page'

export const Route = createFileRoute('/_mini-app/tools/templates')({
  component: IssueTemplatesPage,
})
