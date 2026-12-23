// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store'
import { makeWorktree } from '@/store/slices/worktrees/worktree.test-fixture'
import { makeTab } from '@/store/terminals/testing/terminal-tab.test-fixture'
import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import { getDefaultNotificationSettings } from '../../../../shared/notifications/notification-settings-defaults'
import { UnreadDockBadgeSync } from './UnreadDockBadgeSync'
import type { AgentStatusState } from '../../../../shared/agent-status/contracts/agent-status-types'

const originalApi = window.api

afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'api', {
    value: originalApi,
    configurable: true,
    writable: true
  })
  useAppStore.setState(useAppStore.getInitialState(), true)
})

it('counts only sessions requiring attention, clearing when they resume even if the workspace is unread', () => {
  expect(getDefaultNotificationSettings().dockUnreadBadge).toBe(false)
  const setUnreadDockBadgeCount = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(window, 'api', {
    value: { ...originalApi, app: { ...originalApi?.app, setUnreadDockBadgeCount } },
    configurable: true,
    writable: true
  })
  const settings = createGlobalSettingsFixture()
  const worktreeId = 'repo::/workspace'
  useAppStore.setState({
    settings,
    repos: [{ id: 'repo', path: '/workspace', displayName: 'Repo', badgeColor: '', addedAt: 0 }],
    worktreesByRepo: {
      repo: [makeWorktree({ id: worktreeId, repoId: 'repo', isUnread: true })]
    },
    tabsByWorktree: {
      [worktreeId]: [makeTab({ id: 'agent', worktreeId, ptyId: 'agent-pty', title: 'Shell' })]
    },
    ptyIdsByTabId: { agent: ['agent-pty'] }
  })
  const report = (state: AgentStatusState) =>
    useAppStore
      .getState()
      .setAgentStatus(
        'agent:1',
        { state, prompt: 'Review changes', agentType: 'claude' },
        undefined,
        undefined,
        { tabId: 'agent', worktreeId }
      )
  report('done')
  render(<UnreadDockBadgeSync />)
  expect(setUnreadDockBadgeCount).not.toHaveBeenCalled()
  act(() => {
    useAppStore.setState({
      settings: { ...settings, notifications: { ...settings.notifications, dockUnreadBadge: true } }
    })
  })
  expect(setUnreadDockBadgeCount).toHaveBeenLastCalledWith(0)
  act(() => report('blocked'))
  expect(setUnreadDockBadgeCount).toHaveBeenLastCalledWith(1)
  act(() => report('working'))
  expect(setUnreadDockBadgeCount).toHaveBeenLastCalledWith(0)
})
