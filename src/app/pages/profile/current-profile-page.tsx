import * as navMsg from '@/app/i18n/generated/messages.js'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import MiniAppProfile from './personal-profile-page'

export function CurrentProfilePage({
  tab,
  setting,
  links,
  editStatus,
  dismissStatus,
}: Pick<
  import('react').ComponentProps<typeof MiniAppProfile>,
  'tab' | 'setting' | 'links' | 'editStatus' | 'dismissStatus'
>) {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <h1>{navMsg.profile()}</h1>
      <MiniAppProfile
        {...session}
        tab={tab}
        setting={setting}
        links={links}
        editStatus={editStatus}
        dismissStatus={dismissStatus}
      />
    </>
  )
}
