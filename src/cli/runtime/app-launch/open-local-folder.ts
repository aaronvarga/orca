import { realpath, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { FLOATING_TERMINAL_WORKTREE_ID } from '#shared/workspace/identity/floating-workspace-id'
import { readEnclosingWorkspaceCatalog } from '../../workspace-selection/enclosing-workspace-catalog'
import { selectEnclosingWorktreeSelectionOnHost } from '../../workspace-selection/caller-host-worktree-selection'
import type { CatalogRow } from '../../workspace-selection/workspace-catalog-row'
import type { RuntimeClient } from '../client'
import { RuntimeClientError } from '../connection/types'

export function selectLocalFolderWorkspace(catalog: readonly CatalogRow[], cwd: string) {
  return selectEnclosingWorktreeSelectionOnHost(
    catalog.filter((row) => row.hostUnresolved || (row.hostId ?? 'local') === 'local'),
    cwd,
    'local'
  )
}

export async function openLocalFolder(client: RuntimeClient, folder: string) {
  if (client.isRemote) {
    throw new RuntimeClientError(
      'invalid_argument',
      '--folder opens a folder on this computer; remote runtimes are not supported.'
    )
  }
  const cwd = await realpath(resolve(folder))
  if (!(await stat(cwd)).isDirectory()) {
    throw new RuntimeClientError('invalid_argument', `Not a folder: ${folder}`)
  }
  await client.openOrca()
  const selection = selectLocalFolderWorkspace(
    await readEnclosingWorkspaceCatalog(client, cwd),
    cwd
  )
  const result = await client.call('terminal.create', {
    worktree: selection?.selector ?? `id:${FLOATING_TERMINAL_WORKTREE_ID}`,
    cwd,
    focus: true,
    presentation: 'focused'
  })
  if ('terminal' in result.result) {
    return { ...result, result: result.result }
  }
  throw new RuntimeClientError(
    'terminal_create_failed',
    'refused' in result.result ? result.result.refused : result.result.startFailure
  )
}
