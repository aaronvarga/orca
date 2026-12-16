export const sections = [
  'appearance',
  'preferences',
  'agents',
  'notifications',
  'shortcuts',
  'projects',
  'attention',
  'automations'
] as const
export type Section = (typeof sections)[number]
export type BackupRequest =
  | { type: 'status' }
  | { type: 'schedule'; hours: number; keep: number }
  | { type: 'export' | 'preview'; password: string }
  | { type: 'local'; file: string }
  | { type: 'restore'; token: string; selected: Section[] }
export type BackupResult = {
  hours: number
  keep: number
  files: string[]
  folder: string
  error?: boolean
  saved?: string
  skipped?: string[]
  restored?: boolean
  preview?: {
    token: string
    created: string
    changes: Partial<Record<Section, string[]>>
    skipped: string[]
  }
}
