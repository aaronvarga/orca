import { expect, it } from 'vitest'
import { seal, unseal } from './archive'
import { agents } from './preferences'

it('round-trips portable agent choices without credentials and rejects altered backups', async () => {
  const payload = agents.parse({
    defaultTuiAgent: 'codex',
    nativeChatPromptEnhancement: { instructions: 'Check formatting' },
    agentDefaultEnv: { codex: { API_KEY: 'private' } },
    opencodeSessionCookie: 'private',
    activeClaudeManagedAccountId: 'personal'
  })
  const file = await seal(payload, 'example password')
  expect(file).not.toContain('Check formatting')
  expect(await unseal(file, 'example password')).toEqual({
    defaultTuiAgent: 'codex',
    nativeChatPromptEnhancement: { instructions: 'Check formatting' }
  })
  await expect(unseal(file, 'other password')).rejects.toThrow()
  const damaged = file.replace(/"data":"(.)/, (_, c: string) =>
    c === 'A' ? '"data":"B' : '"data":"A'
  )
  await expect(unseal(damaged, 'example password')).rejects.toThrow()
})
