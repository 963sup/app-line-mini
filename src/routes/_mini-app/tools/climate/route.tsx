import { createFileRoute } from '@tanstack/react-router'
import { ClimateToolPage } from '../../../../app/pages/tools/climate-page'

export const Route = createFileRoute('/_mini-app/tools/climate')({ component: ClimateToolPage })
