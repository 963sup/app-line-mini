import type { DirectoryCapabilities } from './repository-context.model'

const panels = ['general', 'access', 'geofence', 'address', 'integrations', 'advanced'] as const
type SettingsPanel = (typeof panels)[number]

/** UI discovery and deep links share this list. Each write still requires server authorization. */
export function settingsPanels(access: DirectoryCapabilities): ReadonlyArray<SettingsPanel> {
  if (access.ownerSettings) return panels
  if (access.canManageAccess) return ['general', 'access', 'geofence', 'address']
  if (access.canMaintainSettings) return ['general', 'geofence', 'address']
  return []
}

/** Keep the default URL free of a panel parameter, including for unknown values. */
export function settingsSearch(raw: Record<string, unknown>): { panel?: SettingsPanel } {
  const panel = panels.find((item) => item === raw.panel)
  return panel && panel !== 'general' ? { panel } : {}
}
