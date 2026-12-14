import { workspaceFixture } from './native-chat-composer-workspace.test-fixture'

export const shortBranch = workspaceFixture()
export const branchNamedWorktree = workspaceFixture({
  branch: 'worktree-branch-name',
  checkout: 'worktree-branch-name',
  isMainWorktree: false
})
export const branchNamedMainCheckout = workspaceFixture({
  branch: 'main',
  checkout: 'main',
  isMainWorktree: true
})
export const branchNamedWorktreePicker = workspaceFixture({
  branch: 'worktree-branch-name',
  checkout: 'worktree-branch-name',
  isMainWorktree: false,
  openBranchPicker: true
})
export const longBranch = workspaceFixture({
  branch: 'feature/keep-the-composer-branch-button-within-a-narrow-pane'
})
export const narrowBranch = workspaceFixture({
  branch: 'feature/keep-the-composer-branch-button-within-a-narrow-pane',
  width: 260
})
export const constrainedLongBranch = workspaceFixture({
  branch:
    'feature/keep-the-composer-branch-button-within-a-narrow-pane-and-preserve-the-workspace-label',
  width: 440
})
export const largeTextContext = workspaceFixture({
  width: 584,
  fontSize: 20,
  checkout: 'workspace-with-a-long-checkout-name',
  machineName: 'Brennans-development-machine-with-a-long-name'
})
export const longCheckout = workspaceFixture({
  checkout: 'feature-keep-the-composer-branch-button-within-a-narrow-pane'
})
export const largeTextLongBranch = workspaceFixture({
  width: 584,
  fontSize: 20,
  branch: 'feature/keep-the-composer-branch-button-within-a-narrow-pane',
  checkout: 'workspace-with-a-long-checkout-name',
  machineName: 'Brennans-development-machine-with-a-long-name'
})
export const remoteBranch = workspaceFixture({ hostId: 'runtime:preview-server' })
export const sshBranch = workspaceFixture({ hostId: 'ssh:preview-server' })
export const detachedCommit = workspaceFixture({ branch: '' })
export const folderWorkspace = workspaceFixture({ folder: true, width: 320 })
export const narrowLongFolder = workspaceFixture({
  folder: true,
  width: 260,
  folderName: 'quarterly-planning-notes-and-research-for-the-design-team'
})

export const editedLinkedWorktree = workspaceFixture({ editedWorktree: true })
export const editedRemoteWorktree = workspaceFixture({
  editedWorktree: true,
  hostId: 'runtime:preview-server'
})

export const pinnedLinkedWorktree = workspaceFixture({ pinnedWorktree: true })
export const pinnedRemoteWorktree = workspaceFixture({
  pinnedWorktree: true,
  hostId: 'runtime:preview-server'
})

export const branchFromDevelop = workspaceFixture({
  branch: 'workspace/local-edits',
  baseRef: 'refs/heads/develop'
})
export const worktreeFromDevelop = workspaceFixture({
  isMainWorktree: false,
  checkout: 'orca-feature',
  baseRef: 'refs/heads/develop'
})
