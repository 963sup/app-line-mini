const panels = ['general', 'access', 'geofence', 'address', 'integrations', 'advanced'] as const
type SettingsPanel = (typeof panels)[number]

/** UI discovery and deep links share this list. Each write still requires server authorization. */
export function settingsPanels(owner: boolean, role?: string): ReadonlyArray<SettingsPanel> {
  if (owner) return panels
  if (role === 'admin') return ['general', 'access', 'geofence', 'address']
  if (role === 'maintain') return ['general', 'geofence', 'address']
  return []
}

/** Keep the default URL free of a panel parameter, including for legacy and unknown values. */
export function settingsSearch(raw: Record<string, unknown>): { panel?: SettingsPanel } {
  const panel = panels.find((item) => item === raw.panel)
  return panel && panel !== 'general' ? { panel } : {}
}
