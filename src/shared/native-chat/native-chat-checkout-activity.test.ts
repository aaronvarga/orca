import { expect, it } from 'vitest'
import { nativeChatCheckoutActivity } from './native-chat-checkout-activity'
import { nativeChatToolLocations } from './native-chat-tool-locations'
import type { NativeChatMessage } from './native-chat-types'

function tool(name: string, input: unknown, output = 'ok', failed = false): NativeChatMessage {
  return {
    id: name,
    role: 'assistant',
    source: 'transcript',
    timestamp: null,
    blocks: [
      { type: 'tool-call', name, input, callId: name, state: failed ? 'failed' : 'completed' },
      { type: 'tool-result', callId: name, output, isError: failed }
    ]
  }
}

it('reads literal command locations without treating quoted text, scripts or expansions as shell execution', () => {
  expect(
    nativeChatToolLocations('Bash', { command: 'rtk proxy git -C "/repo linked" status' })
  ).toEqual(['/repo linked'])
  expect(nativeChatToolLocations('Bash', { command: "cd '/repo linked' && pnpm check" })).toEqual([
    '/repo linked'
  ])
  expect(
    nativeChatToolLocations('exec_command', { cmd: 'git status', workdir: 'C:\\Work\\Feature' })
  ).toEqual(['C:\\Work\\Feature'])
  expect(
    nativeChatToolLocations('Bash', {
      command: 'git -C "C:\\Work\\Feature" status',
      shell: 'cmd.exe'
    })
  ).toEqual(['C:\\Work\\Feature'])
  expect(
    nativeChatToolLocations('Bash', {
      command: 'echo "cd /repo-linked && git -C /repo-linked status"'
    })
  ).toEqual([])
  expect(nativeChatToolLocations('Bash', { command: 'git -C "$OTHER_CHECKOUT" status' })).toEqual(
    []
  )
  expect(nativeChatToolLocations('Bash', { command: 'cat <<EOF\ncd /repo-linked\nEOF' })).toEqual(
    []
  )
  expect(
    nativeChatToolLocations('Bash', { cwd: '/repo', command: 'git -C .worktrees/task status' })
  ).toEqual(['/repo/.worktrees/task'])
  expect(nativeChatToolLocations('Bash', { command: 'git -C/repo-linked status' })).toEqual([
    '/repo-linked'
  ])
  expect(nativeChatToolLocations('Bash', { command: 'git diff -C /repo-linked' })).toEqual([])
})

it('attributes latest tool evidence to host-matched checkout boundaries and follows a return to the main checkout', () => {
  const main = { path: '/repo', hostId: 'local' as const }
  const linked = { path: '/repo-linked', hostId: 'local' as const }
  const foreign = { path: '/repo-linked', hostId: 'ssh:other' as const }
  const messages = [tool('Write', { file_path: '/repo-linked/app.ts', content: 'changed' })]
  expect(nativeChatCheckoutActivity(messages, [foreign, main, linked], 'local')?.checkout).toBe(
    linked
  )
  expect(
    nativeChatCheckoutActivity(
      [tool('Write', { file_path: 'app.ts', content: 'changed', cwd: '/repo-linked' })],
      [main, linked],
      'local'
    )?.checkout
  ).toBe(linked)
  messages.push(tool('Bash', { command: 'git -C /repo status' }))
  expect(nativeChatCheckoutActivity(messages, [main, linked], 'local')?.checkout).toBe(main)
  messages.push(tool('Bash', { command: 'git -C /repo-linked status' }, 'denied', true))
  expect(nativeChatCheckoutActivity(messages, [main, linked], 'local')?.checkout).toBe(main)
  expect(
    nativeChatCheckoutActivity(
      [tool('Bash', { command: 'git -C /repo-linked-other status' })],
      [main, linked],
      'local'
    )?.checkout
  ).toBeUndefined()
  expect(
    nativeChatCheckoutActivity(
      [tool('Bash', { command: 'git -C /repo-linked status' })],
      [foreign, main],
      'local'
    )?.checkout
  ).toBeUndefined()
})

it('retains provider-reported worktree identity before the catalog learns the checkout and refuses ambiguous locations', () => {
  const main = { path: '/repo', hostId: 'local' as const }
  const messages = [
    tool(
      'EnterWorktree',
      {},
      '{"worktreePath":"/repo/.claude/worktrees/task","worktreeBranch":"worktree/task"}'
    ),
    tool('Bash', { cwd: '/repo/.claude/worktrees/task', command: 'git status' })
  ]
  expect(nativeChatCheckoutActivity(messages, [main], 'local')).toMatchObject({
    path: '/repo/.claude/worktrees/task',
    checkout: undefined,
    reportedWorktree: true,
    worktreeBranch: 'worktree/task'
  })
  expect(
    nativeChatCheckoutActivity(
      [tool('Bash', { command: 'git -C /repo status && git -C /elsewhere status' })],
      [main],
      'local'
    )
  ).toEqual({ path: '/repo\n/elsewhere', multiple: true })
  messages.push(
    tool(
      'ExitWorktree',
      { action: 'keep' },
      '{"action":"keep","originalCwd":"/repo","worktreePath":"/repo/.claude/worktrees/task"}'
    )
  )
  expect(nativeChatCheckoutActivity(messages, [main], 'local')?.checkout).toBe(main)
  const isolated: NativeChatMessage = {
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
  }
  expect(
    nativeChatCheckoutActivity(
      [isolated, tool('Bash', { command: 'git -C /repo status' })],
      [main],
      'local'
    )
  ).toEqual({ path: '', reportedWorktree: true, isolatedAgent: true })
  expect(
    nativeChatCheckoutActivity(
      [
        tool(
          'Agent',
          {},
          '{"status":"completed","worktreePath":"/outside/agent-tree","worktreeBranch":"agent/task"}'
        )
      ],
      [main],
      'local'
    )
  ).toMatchObject({
    path: '/outside/agent-tree',
    reportedWorktree: true,
    worktreeBranch: 'agent/task'
  })
  const unreported: NativeChatMessage = {
    ...isolated,
    blocks: [
      {
        type: 'tool-call',
        name: 'Agent',
        state: 'running',
        input: { prompt: 'Implement the change' }
      }
    ]
  }
  expect(
    nativeChatCheckoutActivity(
      [unreported, tool('Bash', { command: 'git -C /repo status' })],
      [main],
      'local'
    )
  ).toEqual({ path: '' })
  expect(
    nativeChatCheckoutActivity(
      [
        tool('Bash', { cwd: '/repo' }),
        tool('Agent', { isolation: 'worktree' }, 'Agent completed without a location report')
      ],
      [main],
      'local'
    )
  ).toEqual({ path: '', reportedWorktree: true, isolatedAgent: true })
  expect(
    nativeChatCheckoutActivity(
      [
        tool('Bash', { cwd: '/repo' }),
        tool('functions.spawn_agent', { agent_type: 'worker' }, '{"agent_id":"worker"}')
      ],
      [main],
      'local'
    )
  ).toEqual({ path: '' })
})
