import { describe, expect, it, vi } from 'vitest'
import { collectLeafIds } from '#shared/workspace-layout/terminal-topology/terminal-pane-layout-tree'
import {
  LEAF_A,
  PTY_A,
  REPO,
  TAB_ID,
  WORKTREE_ID,
  setupMainOwnedWorkspace
} from '../layout/main-owned-workspace-runtime-fixture'

const NEW_LEAF = '33333333-3333-4333-8333-333333333333'

// Main writes the split into its parent's partition, then starts the terminal where the workspace launches.
describe('a window split main starts', () => {
  it.each([
    { newPaneFirst: false, leafOrder: [LEAF_A, NEW_LEAF] },
    { newPaneFirst: true, leafOrder: [NEW_LEAF, LEAF_A] }
  ])(
    'preserves pane order and starts on the workspace connection ($newPaneFirst)',
    async ({ newPaneFirst, leafOrder }) => {
      const fixture = await setupMainOwnedWorkspace()
      const { runtime } = fixture
      const spawn = vi.fn(async (_args: { connectionId?: string | null; cwd?: string }) => ({
        id: 'pty-new'
      }))
      runtime.parts.ptyHost.setPtyController({
        write: () => true,
        kill: () => true,
        spawn,
        getCwd: async (ptyId: string) => (ptyId === PTY_A ? '/workspace/src' : null),
        getForegroundProcess: async () => null
      })
      vi.spyOn(runtime.parts.catalog, 'resolveTerminalWorkspaceLaunchScope').mockResolvedValue({
        id: WORKTREE_ID,
        path: REPO.path,
        connectionId: 'ssh-target',
        repo: null,
        folderWorkspace: null
      })

      await runtime.parts.launches.splitTerminalPane(
        { worktreeId: WORKTREE_ID, tabId: TAB_ID, leafId: LEAF_A },
        {
          direction: 'vertical',
          newLeafId: NEW_LEAF,
          newPaneFirst,
          inheritCwd: { fallback: '/fallback' },
          keepPaneOnStartFailure: true
        }
      )

      expect(spawn).toHaveBeenCalledTimes(1)
      expect(spawn.mock.calls[0]?.[0]).toMatchObject({
        connectionId: 'ssh-target',
        cwd: '/workspace/src'
      })
      expect(collectLeafIds(fixture.session().terminalLayoutsByTabId[TAB_ID]?.root)).toEqual(
        leafOrder
      )
    }
  )
})
