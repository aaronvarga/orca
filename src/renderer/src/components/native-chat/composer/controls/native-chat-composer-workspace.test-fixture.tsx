import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'
import { nativeChatAppearanceStyle } from '../../appearance/native-chat-appearance-style'
import { useAppStore } from '@/store'

export function workspaceFixture({
  branch = 'master',
  width = 640,
  hostId = 'local',
  folder = false,
  checkout = 'orca',
  isMainWorktree = true,
  openBranchPicker = false,
  folderName = 'notes',
  machineName = '',
  fontSize,
  editedWorktree = false,
  commandWorktree = false,
  mainActivity = false,
  unknownActivity = false,
  working = false,
  isolatedWorktree = false,
  exitedWorktree = false,
  pinnedWorktree = false,
  baseRef
}: {
  branch?: string
  width?: number
  hostId?: 'local' | `runtime:${string}` | `ssh:${string}`
  folder?: boolean
  checkout?: string
  isMainWorktree?: boolean
  openBranchPicker?: boolean
  folderName?: string
  machineName?: string
  fontSize?: number
  editedWorktree?: boolean
  commandWorktree?: boolean
  mainActivity?: boolean
  unknownActivity?: boolean
  working?: boolean
  isolatedWorktree?: boolean
  exitedWorktree?: boolean
  pinnedWorktree?: boolean
  baseRef?: string
} = {}) {
  const repo: Repo = {
    id: 'composer-preview',
    path: '/preview/orca',
    displayName: 'orca',
    badgeColor: '',
    addedAt: 1,
    kind: folder ? 'folder' : 'git',
    executionHostId: hostId
  }
  const workspace: Worktree = {
    id: `${repo.id}::${repo.path}`,
    repoId: repo.id,
    hostId,
    instanceId: 'composer-preview-instance',
    path: repo.path,
    displayName: folder ? folderName : checkout,
    branch: folder ? '' : branch,
    baseRef,
    head: folder ? '' : 'a1b2c3d4e5f6',
    isBare: false,
    isMainWorktree,
    comment: '',
    linkedIssue: null,
    linkedPR: null,
    linkedLinearIssue: null,
    isArchived: false,
    isUnread: false,
    isPinned: false,
    sortOrder: 0,
    lastActivityAt: 1
  }
  const linked: Worktree = {
    ...workspace,
    id: `${repo.id}::/preview/orca-feature`,
    path: '/preview/orca-feature',
    displayName: 'feature/5370-run-as-me',
    branch: 'feature/5370-run-as-me',
    isMainWorktree: false
  }
  const messages: NativeChatMessage[] = editedWorktree
    ? [
        {
          id: 'edit',
          role: 'assistant',
          source: 'transcript',
          timestamp: null,
          blocks: [
            {
              type: 'tool-call',
              name: 'Write',
              callId: 'write',
              state: 'completed',
              input: { file_path: '/preview/orca-feature/app.ts', content: 'updated' }
            },
            { type: 'tool-result', callId: 'write', output: 'File written.' }
          ]
        }
      ]
    : []
  if (commandWorktree || mainActivity || unknownActivity) {
    messages.push({
      id: 'command',
      role: 'assistant',
      source: 'transcript',
      timestamp: null,
      blocks: [
        {
          type: 'tool-call',
          name: 'Bash',
          callId: 'command',
          state: 'running',
          input: {
            command: `git -C "${unknownActivity ? '/outside/unlisted' : mainActivity ? repo.path : linked.path}" status`
          }
        }
      ]
    })
  }
  if (isolatedWorktree) {
    messages.push({
      id: 'agent',
      role: 'assistant',
      source: 'transcript',
      timestamp: null,
      blocks: [
        {
          type: 'tool-call',
          name: 'Agent',
          state: 'running',
          input: { isolation: 'worktree', prompt: 'Implement the change' }
        }
      ]
    })
  }
  if (exitedWorktree) {
    messages.push({
      id: 'exit',
      role: 'assistant',
      source: 'transcript',
      timestamp: null,
      blocks: [
        {
          type: 'tool-call',
          name: 'ExitWorktree',
          callId: 'exit',
          state: 'completed',
          input: { action: 'keep' }
        },
        {
          type: 'tool-result',
          callId: 'exit',
          output: JSON.stringify({
            action: 'keep',
            originalCwd: repo.path,
            worktreePath: linked.path
          })
        }
      ]
    })
  }
  return defineFixture({
    width,
    store: {
      repos: [repo],
      worktreesByRepo: { [repo.id]: [workspace] },
      detectedWorktreesByRepo:
        editedWorktree || pinnedWorktree || commandWorktree
          ? {
              [repo.id]: {
                repoId: repo.id,
                authoritative: true,
                source: 'git',
                worktrees: [
                  { ...linked, ownership: 'external', selectedCheckout: false, visible: false }
                ]
              }
            }
          : {},
      structuredSessionLaunchDirectoryByTabId: pinnedWorktree
        ? {
            'composer-preview-tab': {
              sessionId: 'composer-preview-session',
              launchDirectory: linked.path
            }
          }
        : {},
      unifiedTabsByWorktree: {
        [workspace.id]: [
          {
            id: 'composer-preview-tab',
            entityId: 'composer-preview-session',
            contentType: 'agent-session',
            agentSessionAgent: 'codex',
            worktreeId: workspace.id,
            groupId: 'preview',
            executionHostId: hostId,
            label: 'Chat',
            customLabel: null,
            color: null,
            sortOrder: 0,
            createdAt: 1
          }
        ]
      }
    },
    setup: () => {
      useAppStore.setState((state) => ({
        settings: { ...getDefaultSettings('/home/fixture'), ...state.settings, machineName }
      }))
    },
    render: () => (
      <div
        className="native-chat-appearance bg-background py-3"
        style={
          fontSize ? nativeChatAppearanceStyle({ nativeChatAppearance: { fontSize } }) : undefined
        }
      >
        <NativeChatComposerWorkspace
          terminalTabId="composer-preview-tab"
          messages={messages}
          isWorking={working}
        />
      </div>
    ),
    interact: async (frame) => {
      const host = frame.querySelector<HTMLElement>('[role="img"][tabindex="0"]')
      const footer = host?.closest<HTMLElement>('[class~="@container"]')
      if (
        !host ||
        !footer ||
        host.textContent ||
        !host.getAttribute('aria-label') ||
        Math.abs(
          footer.getBoundingClientRect().right -
            host.getBoundingClientRect().right -
            Number.parseFloat(getComputedStyle(footer).paddingRight)
        ) > 1
      ) {
        throw new Error('The host must be icon-only at the right edge of the footer')
      }
      if (editedWorktree && !exitedWorktree) {
        const edited = frame.querySelector<HTMLButtonElement>(
          'button[aria-label="Worktree activity"]'
        )
        if (
          !edited ||
          !edited.textContent?.includes('Worktree activity') ||
          !frame.textContent?.includes(`Session · Main checkout: ${branch}`) ||
          !frame.querySelector(`[aria-label="Switch branch: ${branch}"]`)
        ) {
          throw new Error('Edits elsewhere must not replace the session checkout or branch')
        }
        return
      }
      if (pinnedWorktree) {
        if (
          !frame.textContent?.includes('Session · Worktree: feature/5370-run-as-me') ||
          frame.textContent.includes('Session · Main checkout:') ||
          !frame.querySelector('[aria-label="Switch branch: feature/5370-run-as-me"]')
        ) {
          throw new Error('The host-pinned session path must identify its linked checkout')
        }
        return
      }
      if (machineName) {
        const machine = frame.querySelector<HTMLElement>(
          `[role="img"][aria-label="${machineName}"]`
        )
        if (!machine || machine.getBoundingClientRect().width === 0) {
          throw new Error('The host icon must retain an accessible location label')
        }
      }
      if (folder) {
        const folderButton = frame.querySelector<HTMLButtonElement>(
          `[aria-label="Copy ${folderName}"]`
        )
        if (!folderButton) {
          throw new Error('The folder chip must be present')
        }
        if (folderButton.textContent !== `${folderName}· Folder`) {
          throw new Error('The session folder must be identified explicitly')
        }
        const name = folderButton.querySelector('span')
        const row = folderButton.closest<HTMLElement>('[class~="@container"]')
        if (
          !name ||
          !row ||
          folderButton.getBoundingClientRect().right > row.getBoundingClientRect().right + 1
        ) {
          throw new Error('The folder chip must fit inside the composer footer')
        }
        if (name.scrollWidth > name.clientWidth + 1) {
          throw new Error('The full folder name must wrap inside the composer')
        }
        return
      }
      const button =
        frame.querySelector<HTMLButtonElement>('[aria-label^="Switch branch:"]') ??
        Array.from(frame.querySelectorAll<HTMLButtonElement>('button')).at(-1)
      if (!button) {
        throw new Error('The workspace identity control must be present')
      }
      if (button) {
        const expectedAction = !branch
          ? 'Copy Commit a1b2c3d (not a branch)'
          : hostId.startsWith('ssh:')
            ? `Copy ${branch}`
            : `Switch branch: ${branch}`
        if (button.getAttribute('aria-label') !== expectedAction) {
          throw new Error('The identity control must retain its switch or copy action')
        }
        const label = button.querySelector('span')
        const icon = button.querySelector('svg')
        const row = button.closest<HTMLElement>('[class~="@container"]')
        if (
          !label ||
          !row ||
          button.getBoundingClientRect().right > row.getBoundingClientRect().right + 1
        ) {
          throw new Error('The branch control must fit inside the composer footer')
        }
        if (
          (branch === 'master' || !branch) &&
          button.getBoundingClientRect().right - label.getBoundingClientRect().right > 16
        ) {
          throw new Error('The branch hover target must end beside its short label')
        }
        if (label.scrollWidth > label.clientWidth + 1) {
          throw new Error('The full branch name must wrap in a narrow composer')
        }
        if (
          !icon ||
          icon.getBoundingClientRect().width === 0 ||
          icon.getBoundingClientRect().left < button.getBoundingClientRect().left ||
          icon.getBoundingClientRect().right > button.getBoundingClientRect().right
        ) {
          throw new Error('The branch control must have room for its icon')
        }
        if (
          branch &&
          !label.textContent?.startsWith(
            isMainWorktree ? 'Session · Main checkout: ' : 'Session · Worktree: '
          )
        ) {
          throw new Error('The session branch must be identified explicitly')
        }
        if (
          baseRef &&
          !label.textContent?.includes(`(from ${baseRef.replace(/^refs\/(heads|remotes)\//, '')})`)
        ) {
          throw new Error('The recorded creation base must stay visible')
        }
        // Freeze the primitive's hover colours for a deterministic hover preview.
        button.style.backgroundColor = frame.closest('.dark')
          ? 'color-mix(in srgb, var(--accent) 50%, transparent)'
          : 'var(--accent)'
        button.style.color = 'var(--accent-foreground)'
        if (openBranchPicker) {
          button.click()
          let copyBranchButton: HTMLButtonElement | null = null
          for (let attempt = 0; attempt < 20; attempt += 1) {
            copyBranchButton = document.querySelector<HTMLButtonElement>(
              'button[aria-label="Copy branch name"]'
            )
            if (copyBranchButton) {
              break
            }
            await new Promise((resolve) => setTimeout(resolve, 25))
          }
          if (!copyBranchButton) {
            throw new Error(
              'The branch picker must still offer Copy branch name when localBranches has not loaded'
            )
          }
        }
      }
    }
  })
}
