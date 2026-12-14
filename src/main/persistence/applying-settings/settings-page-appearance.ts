import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { sanitizeRepoIcon } from '../../../shared/repository/appearance/repo-icon'
import { normalizeRepoBadgeColor } from '../../../shared/repository/appearance/repo-badge-color'

export function normalizePageAppearanceUpdates(
  updates: Partial<GlobalSettings>
): Partial<GlobalSettings> {
  const normalized = { ...updates }
  for (const key of ['commandCenterIcon', 'agentDashboardIcon'] as const) {
    if (key in updates) {
      normalized[key] = sanitizeRepoIcon(updates[key]) ?? null
    }
  }
  for (const key of ['commandCenterColor', 'agentDashboardColor'] as const) {
    if (key in updates) {
      normalized[key] = normalizeRepoBadgeColor(updates[key]) ?? ''
    }
  }
  return normalized
}
