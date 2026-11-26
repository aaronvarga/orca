import { expect, it } from 'vitest'
import { nativeChatEditedCheckout } from './native-chat-edited-checkout'
import type { NativeChatMessage } from './native-chat-types'

function write(path: string, failed = false): NativeChatMessage {
  return {
    id: path,
    role: 'assistant',
    source: 'transcript',
    timestamp: null,
    blocks: [
      {
        type: 'tool-call',
        name: 'Write',
        callId: path,
        state: failed ? 'failed' : 'completed',
        input: { file_path: path, content: 'changed' }
      },
      {
        type: 'tool-result',
        callId: path,
        output: failed ? 'Denied' : 'File written.',
        isError: failed
      }
    ]
  }
}

it('attributes only confirmed edits to a host-matched checkout with path boundaries', () => {
  const main = { path: '/repo', hostId: 'local' as const }
  const linked = { path: '/repo-linked', hostId: 'local' as const }
  const foreign = { path: '/repo-linked', hostId: 'ssh:other' as const }
  const rows = [foreign, main, linked]
  const messages = [write('/repo-linked/app.ts'), write('/repo/app.ts', true)]
  expect(nativeChatEditedCheckout(messages, rows, 'local')).toBe(linked)
  expect(nativeChatEditedCheckout([...messages, write('/repo/app.ts')], rows, 'local')).toBe(main)
  expect(
    nativeChatEditedCheckout([write('/repo-linked-other/app.ts')], rows, 'local')
  ).toBeUndefined()
  expect(nativeChatEditedCheckout([write('app.ts')], rows, 'local')).toBeUndefined()
  expect(nativeChatEditedCheckout([write('/repo-linked/../repo/app.ts')], rows, 'local')).toBe(main)
  const windows = { path: 'C:\\Work\\Feature', hostId: 'runtime:windows' as const }
  expect(
    nativeChatEditedCheckout([write('c:/work/feature/app.ts')], [windows], 'runtime:windows')
  ).toBe(windows)
})
