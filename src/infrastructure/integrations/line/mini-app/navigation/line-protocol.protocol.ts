import type { Liff } from '@line/liff'

/** Official LIFF navigation, subwindow and permanent link capabilities; respect environment and gesture restrictions. */
export type NavigationProtocol = Pick<
  Liff,
  'openWindow' | 'closeWindow' | 'permanentLink' | 'subWindow' | 'isSubWindow'
>
