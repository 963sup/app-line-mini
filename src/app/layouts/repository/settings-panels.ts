const panels = ['general', 'access', 'address', 'geofence', 'integrations', 'advanced'] as const
type SettingsPanel = (typeof panels)[number]

/** UI discovery and deep links share this list. Each write still requires server authorization. */
export function settingsPanels(owner: boolean, role?: string): ReadonlyArray<SettingsPanel> {
  if (owner) return panels
  if (role === 'admin') return ['general', 'access', 'address', 'geofence']
  if (role === 'maintain') return ['general', 'address', 'geofence']
  return []
}

/** Keep the default URL free of a panel parameter, including for legacy and unknown values. */
export function settingsSearch(raw: Record<string, unknown>): { panel?: SettingsPanel } {
  const panel = panels.find((item) => item === raw.panel)
  return panel && panel !== 'general' ? { panel } : {}
}
