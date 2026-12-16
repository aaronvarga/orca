import { expect, it } from 'vitest'
import { nativeChatTurnReport } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-report'
import { nativeChatTurnDiffs } from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'
import { responseReport, sessionLedger } from './report-summary'

it('retains the whole answer when optional report fields are empty', () => {
  const report = nativeChatTurnReport(
    {},
    'Full answer.\nOutcome: Read the files\nChanged: none\nVerified: none\nNext: none'
  )!
  expect(responseReport(report)).toMatchObject({
    body: 'Full answer.',
    changed: undefined,
    verified: undefined,
    next: [],
    status: 'investigated'
  })
})

it('accumulates recorded edits and clears only checks that passed on a later turn', () => {
  const diffs = nativeChatTurnDiffs(
    ['a', 'b'].map((id) => ({
      id,
      blocks: [
        {
          type: 'tool-call',
          name: 'Edit',
          state: 'completed',
          input: { file_path: 'src/parse.ts', old_string: 'x', new_string: 'y\nz' }
        },
        { type: 'tool-result', output: 'Updated.' }
      ]
    })),
    ['a', 'b']
  )
  const turn = (id: string, verified: string) => ({
    id,
    timestamp: null,
    report: responseReport({ outcome: 'Result', body: 'Text', next: [], verified }, diffs.get(id))
  })
  const history = [
    turn('a', 'Roundtrip failed: trailing newline; quoted field'),
    turn('b', 'Typecheck passed'),
    turn('c', '0 failures')
  ]
  expect(sessionLedger(history).issues.map((t) => t.report.failures)).toEqual([
    ['trailing newline', 'quoted field']
  ])
  const ledger = sessionLedger([...history, turn('d', 'Roundtrip passed')])
  expect(ledger.issues).toEqual([])
  expect(ledger.files.map((f) => [f.path, f.added, f.removed])).toEqual([['src/parse.ts', 4, 2]])
})
