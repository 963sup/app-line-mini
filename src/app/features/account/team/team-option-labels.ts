import type { TeamSummary } from '../../../../contexts/account/contracts/client.ts'

export function teamOptionLabels(teams: Array<TeamSummary>) {
  const byId = new Map(teams.map((team) => [team.id, team]))
  const names = new Map<string, number>()
  for (const team of teams) names.set(team.name, (names.get(team.name) ?? 0) + 1)

  const labels = new Map<string, string>()
  const used = new Map<string, number>()
  for (const team of teams) {
    const path = [team.name]
    if (names.get(team.name)! > 1) {
      let parent = team.parentTeamId && byId.get(team.parentTeamId)
      while (parent) {
        path.push(parent.name)
        parent = parent.parentTeamId && byId.get(parent.parentTeamId)
      }
    }
    const label = path.reverse().join(' › ')
    labels.set(team.id, label)
    used.set(label, (used.get(label) ?? 0) + 1)
  }
  for (const [id, label] of labels) {
    if (used.get(label)! > 1) labels.set(id, label + '（' + id + '）')
  }
  return labels
}
