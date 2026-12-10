import { describe, expect, it } from 'vitest'
import { selectLocalFolderWorkspace } from './open-local-folder'

describe('Finder folder ownership', () => {
  it('never lets an identical path on a different host own a local folder', () => {
    const remote = [
      { id: 'foreign-runtime', path: '/projects/app', hostId: 'runtime:server' as const },
      { id: 'foreign-ssh', path: '/projects/app', hostId: 'ssh:server' as const }
    ]
    expect(selectLocalFolderWorkspace(remote, '/projects/app')).toBeUndefined()
    expect(
      selectLocalFolderWorkspace(
        [...remote, { id: 'local-project', path: '/projects/app', hostId: 'local' }],
        '/projects/app'
      )
    ).toEqual({ selector: 'id:local-project', worktreeId: 'local-project' })
  })
})
