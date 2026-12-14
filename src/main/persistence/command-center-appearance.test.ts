import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { closeTestStores, createStore, testState, writeDataFile } from './persistence-test-harness'

vi.mock('electron', () => ({
  app: { getPath: () => testState.dir },
  safeStorage: { isEncryptionAvailable: () => false }
}))

beforeEach(() => {
  testState.dir = mkdtempSync(join(tmpdir(), 'orca-command-center-appearance-'))
})

afterEach(async () => {
  await closeTestStores()
  rmSync(testState.dir, { recursive: true, force: true })
})

it('retains the chosen icon and normalized color across reopening', async () => {
  const store = createStore()
  store.updateSettings({
    commandCenterIcon: { type: 'lucide', name: 'Rocket' },
    commandCenterColor: '#F80',
    agentDashboardIcon: { type: 'lucide', name: 'Activity' },
    agentDashboardColor: '#8B5CF6'
  })
  await store.flushAsync()
  await closeTestStores()
  const settings = createStore().getSettings()
  expect(settings.commandCenterIcon).toEqual({ type: 'lucide', name: 'Rocket' })
  expect(settings.commandCenterColor).toBe('#ff8800')
  expect(settings.agentDashboardIcon).toEqual({ type: 'lucide', name: 'Activity' })
  expect(settings.agentDashboardColor).toBe('#8b5cf6')
})

it('rejects malformed saved images and CSS colors when loading a profile', () => {
  writeDataFile({
    schemaVersion: 1,
    repos: [],
    worktreeMeta: {},
    ui: {},
    workspaceSession: {},
    githubCache: { pr: {}, issue: {} },
    settings: {
      commandCenterIcon: {
        type: 'image',
        source: 'upload',
        src: 'data:image/svg+xml,<svg onload="alert(1)"/>'
      },
      commandCenterColor: 'url(https://example.com/tracker)',
      agentDashboardIcon: {
        type: 'image',
        source: 'upload',
        src: 'data:image/svg+xml,<svg onload="alert(1)"/>'
      },
      agentDashboardColor: 'url(https://example.com/tracker)'
    }
  })
  const settings = createStore().getSettings()
  expect(settings.commandCenterIcon).toBeNull()
  expect(settings.commandCenterColor).toBe('')
  expect(settings.agentDashboardIcon).toBeNull()
  expect(settings.agentDashboardColor).toBe('')
})
