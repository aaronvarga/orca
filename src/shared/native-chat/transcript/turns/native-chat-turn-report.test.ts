import { expect, it } from 'vitest'
import { nativeChatTurnReport, streamingReportBody } from './native-chat-turn-report'
it('only replaces complete trailing reports and preserves the preceding answer', () => {
  const message = {}
  const read = (s: string) => nativeChatTurnReport(message, s)
  const body = 'Prose about Outcome: yes\n~~~\nOutcome: example\n~~~'
  for (const text of [
    body,
    'Outcome:',
    'Outcome: ok\nOutcome: no',
    'Outcome: a\nNext: a;b;c;d',
    '~~~\nOutcome: bad',
    'Changed: x',
    'Outcome: ok\nChanged:',
    'Outcome: ok\nmore prose'
  ]) {
    expect(read(text)).toBeNull()
  }
  expect(
    read(`${body}\n\n- **Outcome:** Done\n**Changed**: x\nVerified: none\nNext: a; b`)
  ).toEqual({
    body,
    outcome: 'Done',
    summary: undefined,
    changed: 'x',
    verified: undefined,
    next: ['a', 'b']
  })
  const report = `${body}\nOutcome: Done\n**TL;DR:** Blank rows now import without errors.\nChanged: x`
  expect(read(report)?.summary).toBe('Blank rows now import without errors.')
  expect(read(report)?.body).toBe(body)
  expect(streamingReportBody(`${body}\nOutcome: Done\nTL;D`)).toBe(body)
  expect(read('outcome: ok\nNext:\n- one\n- two')?.next).toEqual(['one', 'two'])
  expect(streamingReportBody(`${body}\nOutc`)).toBe(body)
  expect(streamingReportBody(`${body}\nOutcome: ok\nVer`)).toBe(body)
  expect(streamingReportBody('~~~\nOutcome: example')).toBe('~~~\nOutcome: example')
})
