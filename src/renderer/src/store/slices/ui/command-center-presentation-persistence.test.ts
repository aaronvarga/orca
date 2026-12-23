import { expect, it } from 'vitest'
import { createUIStore, makePersistedUI } from './ui-slice-test-harness'
import {
  commandCenterPresentation,
  commandCenterProjectScopeKey
} from '../../../../../shared/ui-chrome/command-center-presentation'

it('preserves independent host-qualified project layouts when the global layout changes and UI state reloads', () => {
  const store = createUIStore()
  const local = { repoId: 'repo', hostId: 'local' as const }
  const remote = { repoId: 'repo', hostId: 'ssh:other' as const }
  const actions = store.getState()
  actions.setCommandCenterPresentation(commandCenterPresentation({ layout: 'auto-grid' }))
  actions.setCommandCenterPresentation(
    commandCenterPresentation({
      layout: 'triage-inbox',
      triageInboxWidth: 620,
      showHidden: true
    }),
    local
  )
  actions.setCommandCenterPresentation(commandCenterPresentation({ layout: 'manual' }), remote)
  actions.setCommandCenterPresentation(commandCenterPresentation({ layout: 'auto-columns' }))
  const saved = JSON.parse(JSON.stringify(store.getState().commandCenterPresentation))
  const next = createUIStore()
  next.getState().hydratePersistedUI(makePersistedUI({ commandCenterPresentation: saved }))
  expect(next.getState().commandCenterPresentation).toMatchObject({
    layout: 'auto-columns',
    showHidden: false,
    byProject: {
      [commandCenterProjectScopeKey(local)]: {
        layout: 'triage-inbox',
        triageInboxWidth: 620,
        showHidden: true
      },
      [commandCenterProjectScopeKey(remote)]: { layout: 'manual', showHidden: false }
    }
  })
})
