import { defineFixture } from '../../../component-fixtures/component-fixture'
import { BackupSettings } from './BackupSettings'
export const desktop = defineFixture({
  width: 660,
  setup: () => {
    window.api.settings.backup = async (request) => ({
      hours: 24,
      keep: 7,
      folder: '/home/demo/settings-backups',
      files: ['auto-2026-12-15T12-00-00-000Z.orca-backup'],
      preview:
        request.type === 'local' || request.type === 'preview'
          ? {
              token: 'demo',
              created: '2026-12-15T12:00:00Z',
              skipped: ['Archive'],
              changes: {
                appearance: ['theme', 'nativeChatReportView'],
                agents: ['agentLaunchChoices'],
                projects: ['Sample project'],
                attention: ['demo/api', 'Review'],
                automations: ['Weekly review']
              }
            }
          : undefined,
      saved: request.type === 'restore' ? 'recovery-demo.orca-backup' : undefined,
      restored: request.type === 'restore'
    })
  },
  render: () => (
    <div className="settings-view-shell p-4">
      <BackupSettings />
    </div>
  )
})
