import { useRef } from 'react'
import { NativeChatPromptEditor } from '../../composer/editor/NativeChatPromptEditor'
import type { NativeChatComposerInput } from '../../composer/editor/native-chat-composer-input'
import { useReportDraft } from '../../composer/editor/native-chat-prompt-suggestion-accept'
import { NativeChatMessageList } from '../../NativeChatMessageList'
import { useNativeChatSessionLedger } from '../../native-chat-session-ledger-state'
import { responseReport } from '../../conversation/slots/report-summary'
import { getDefaultSettings } from '#shared/orca-profiles/constants'
import type { NativeChatMessage } from '#shared/native-chat/native-chat-types'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { MessageRow } from './NativeChatMessageRow'
import { ReportView, ReportDraftContext, type ReportDraft } from '../../report-view'
import { NativeChatViewTabContext } from '../../pane/ownership/native-chat-view-memory'
import { useNativeChatImageRoute } from '../../media/images/native-chat-image-runtime-context'
import { nativeChatTurnReport } from '#shared/native-chat/transcript/turns/native-chat-turn-report'
import { NativeChatToolLine } from '../../tools/lines/NativeChatToolLine'
import { NativeChatReasoningRow } from '../reasoning/NativeChatReasoningRow'

const footer =
  'Outcome: The importer now handles blank records.\nTL;DR: Blank lines in a CSV are skipped, so the rest of the file still imports.\nChanged: Skipped empty rows before validating names.\nVerified: All 12 parser checks passed.\nNext: Review the patch; Try a larger file; Add a sample CSV'
const sample =
  'The sample has a blank line after its header. I moved the check ahead of validation.'
const owner = { tabId: 'fixture-chat', worktreeId: 'global-floating-terminal' }
function Example({ text, enabled = true }: { text: string; enabled?: boolean }) {
  const workspace = useNativeChatImageRoute(owner.tabId)
  return (
    <NativeChatViewTabContext value={owner}>
      <ReportView value={enabled}>
        <div className="native-chat-appearance p-4">
          <MessageRow
            message={{
              id: 'example',
              source: 'transcript',
              role: 'assistant',
              timestamp,
              blocks: [{ type: 'text', text }]
            }}
            agentName="codex"
            runtimeContext={workspace === 'unreachable' ? undefined : (workspace ?? undefined)}
            report={
              enabled
                ? responseReport(
                    nativeChatTurnReport({}, text) ?? { outcome: '', body: text, next: [] }
                  )
                : undefined
            }
            expandSignal={false}
            onScrollMessageToTop={() => {}}
          />
        </div>
      </ReportView>
    </NativeChatViewTabContext>
  )
}
export const full = defineFixture({
  width: 640,
  render: () => <Example text={`${sample}\n\n${footer}`} />
})
export const minimal = defineFixture({
  width: 420,
  render: () => <Example text="Outcome: The preview is ready." />
})
export const long = defineFixture({
  width: 420,
  render: () => <Example text={`${sample.repeat(32)}\n\n${footer}`} />
})
export const off = defineFixture({
  width: 640,
  render: () => <Example enabled={false} text={`${sample}\n\n${footer}`} />
})
export const shell = defineFixture({
  width: 660,
  render: () => (
    <Example
      enabled={false}
      text={
        "Try this interactive example.\n\n```bash\nprintf 'Name? '; read -r name; printf 'hello %s\\n' \"$name\"\n```"
      }
    />
  )
})
export const steps = defineFixture({
  width: 640,
  render: () => (
    <ReportView value>
      <div className="native-chat-appearance space-y-2 p-4">
        <NativeChatReasoningRow
          message={{
            id: 'r',
            role: 'reasoning',
            timestamp: 0,
            completedAt: 2000,
            state: 'completed'
          }}
          markdown="Check the sample first. Then run a full validation."
        />
        <NativeChatToolLine
          hasDiffRow={false}
          block={{
            type: 'tool-call',
            name: 'Bash',
            input: { command: 'node validate.js', description: 'Validate the sample' },
            exitCode: 1
          }}
          result={{ type: 'tool-result', output: '{"valid":false,"row":3}' }}
        />
      </div>
    </ReportView>
  ),
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('button[class*="tool-line"]')?.click()
  }
})

const answers = [
  [
    'Does `parseRow` handle quoted commas, or do we need a library for that?',
    'No. `parseRow` splits on every comma, so a value like `"Acme, Inc."` comes through as two cells. The split happens in `src/import/parse.ts:42`.\n\nYou already depend on `csv-parse` for the export path, so reusing it here is the simplest fix, and it handles escaped quotes as well.'
  ],
  [
    'Switch the importer to csv-parse and make sure the existing fixtures still pass.',
    'Done. `parseRow` now delegates to `csv-parse/sync` with `relax_column_count` off, so malformed rows still throw the same `ImportError` as before.\n\nI added `test/fixtures/quoted.csv` to cover embedded commas, escaped quotes and an empty quoted field.\n\nOutcome: Importer switched to csv-parse\nVerified: 48 tests passed · typecheck clean\nNext: Add a CRLF line-ending fixture; Remove the unused splitLine helper'
  ],
  [
    'Apply the whole-file parse and run the full suite.',
    'Import is now a single `parse()` call per file, and the 10k-row benchmark is down to 98 ms.\n\nTwo tests in `export/roundtrip.test.ts` now fail. Both re-import an exported file and compare it byte for byte.\n\nOutcome: Whole-file parse applied. Two tests need a decision\nVerified: 211 passed, 2 failing: roundtrip › preserves a trailing newline; roundtrip › re-imports large-10k.csv byte for byte\nNext: Keep trailing empty records; Update the roundtrip tests; Show the failing assertions'
  ]
] as const
const timestamp = new Date().setHours(9, 12, 0, 0)
const messages = answers.flatMap(([question, answer], index): NativeChatMessage[] => [
  {
    id: `user${index}`,
    role: 'user',
    source: 'transcript',
    timestamp: timestamp + index * 120000,
    blocks: [{ type: 'text', text: question }]
  },
  ...(index
    ? [
        {
          id: `edit${index}`,
          role: 'assistant',
          source: 'transcript',
          timestamp: timestamp + index * 120000 + 500,
          blocks: [
            {
              type: 'tool-call',
              name: 'Edit',
              state: 'completed',
              input: { file_path: 'src/import/parse.ts', old_string: 'a\nb', new_string: 'c' }
            },
            { type: 'tool-result', output: 'The file was updated successfully.' }
          ]
        } satisfies NativeChatMessage
      ]
    : []),
  {
    id: `reply${index}`,
    role: 'assistant',
    source: 'transcript',
    timestamp: timestamp + index * 120000 + 2000,
    blocks: [{ type: 'text', text: answer }]
  }
])
function conversation(width: number, open?: boolean) {
  return defineFixture({
    width,
    store: { settings: { ...getDefaultSettings('/home/fixture'), nativeChatReportView: true } },
    render: () => (
      <div
        data-native-chat-root=""
        className="native-chat-appearance flex h-[1100px] flex-col [--chat-font-size:13px] [--chat-ui-font-size:14px]"
      >
        <NativeChatMessageList
          session={{
            messages,
            agent: 'codex',
            sessionId: 'fixture',
            status: 'ready',
            readPhase: 'ready',
            hasMore: false,
            loadingEarlier: false,
            olderHistoryGeneration: 0,
            loadEarlier: async () => 'applied'
          }}
          isWorking={false}
          expandSignal={false}
          settledTurns={
            new Map(
              answers.map((_, index) => [
                `user${index}`,
                { startedAt: timestamp + index * 120000, workedSeconds: 2 }
              ])
            )
          }
        />
      </div>
    ),
    setup: () => {
      useNativeChatSessionLedger.setState({ open: open ?? false })
    }
  })
}
export const wide = conversation(1080, false)
export const ledger = conversation(1080, true)
export const narrow = conversation(380)

function Editor() {
  const inputRef = useRef<NativeChatComposerInput>(null)
  useReportDraft(inputRef, () => false)
  return (
    <NativeChatPromptEditor
      inputRef={inputRef}
      initialValue=""
      disabled={false}
      placeholder="Ask anything"
      onChange={() => {}}
      onSelect={() => {}}
      className="mx-4 min-h-16 rounded-xl border bg-chat-composer-surface p-3 text-sm"
    />
  )
}
function Draft() {
  const draft = useRef<ReportDraft['current']>(null)
  return (
    <ReportDraftContext value={draft}>
      <Example text={`${sample}\n\n${footer}`} />
      <Editor />
    </ReportDraftContext>
  )
}
export const nextStep = defineFixture({
  width: 640,
  render: () => <Draft />,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('footer button')?.click()
    await new Promise(requestAnimationFrame)
    const editor = frame.ownerDocument.activeElement
    if (!editor || !frame.contains(editor) || editor.textContent !== 'Review the patch') {
      throw new Error('Expected an editable, focused draft with the full next step')
    }
  }
})
export const markdown = defineFixture({
  width: 380,
  render: () => (
    <Example
      text={
        'The slowdown comes from how we call the parser.\n\n### Measured\n\n| Approach | 10k rows | Multiline fields |\n|---|---|---|\n| Per-row parse |340 ms|No|\n|Whole-file parse|96 ms|Yes|\n\n### Suggested fix\n\n```ts\nconst records = parse(buffer, { columns: true, skip_empty_lines: true })\n```\n\nOutcome: Slowdown traced to per-row parser setup\nVerified: Benchmarked three approaches'
      }
    />
  )
})
