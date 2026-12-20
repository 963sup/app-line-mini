import {
  hasLiffLaunchParameters,
  miniAppSdk,
  readyMiniAppSdk,
} from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'

export const signedOut = 'workspace.signed-out'

async function startLaunch() {
  if (
    hasLiffLaunchParameters(new URLSearchParams(window.location.search)) &&
    !sessionStorage.getItem(signedOut)
  )
    return miniAppSdk()
}

let initialLaunch: ReturnType<typeof startLaunch> | undefined

/** Start only SDK-owned launches after hydration. IAM consumes the original rejection for retry UI. */
export function prepareLineLaunch() {
  initialLaunch ??= startLaunch()
  void initialLaunch.catch(() => undefined)
}

/** The SDK may already have removed the callback parameters by the time IAM mounts. */
export function takeLineLaunch() {
  const launch = initialLaunch ?? startLaunch()
  initialLaunch = undefined
  return launch
}

/** A deliberate return gesture uses only the already initialized LINE client. */
export function returnToLine() {
  const sdk = readyMiniAppSdk()
  if (!sdk?.isInClient()) return false
  sdk.closeWindow()
  return true
}
