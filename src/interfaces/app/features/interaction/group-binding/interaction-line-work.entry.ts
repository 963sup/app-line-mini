import { lazy } from 'react'

/** Actions available through the scoped group links on the home route. */
export const workActions = [
  'bindings',
  'unbind',
  'progress',
  'report',
  'deliver',
  'check',
  'accept',
] as const

/** Load group work controls only on the selected LINE journey. */
export const LineWork = lazy(() => import('./interaction-line-work.view'))
