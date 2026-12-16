import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { Button } from '@/components/ui/button'
import { ReportView } from '../report-view'
import { NativeChatToolRun } from '../tools/runs/NativeChatToolRun'
import { NativeChatReasoningRow } from '../messages/reasoning/NativeChatReasoningRow'
import { NativeChatSubagentRun } from '../subagents/NativeChatSubagentRun'
import { NativeChatMessageList } from '../NativeChatMessageList'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'

const messages: NativeChatMessage[] = [
  {
    id: 'request',
    role: 'user',
    source: 'transcript',
    timestamp: 1,
    blocks: [{ type: 'text', text: 'Check the parser.' }]
  },
  {
    id: 'reply',
    role: 'assistant',
    source: 'transcript',
    timestamp: 2,
    blocks: [{ type: 'text', text: 'The parser handles empty rows. All checks passed.' }]
  }
]

function Motion() {
  const [step, setStep] = useState(0)
  const done = step === 2
  return (
    <ReportView value>
      <div className="native-chat-appearance flex h-[480px] flex-col gap-4 p-4">
        <Button onClick={() => setStep((step + 1) % 3)}>Next phase</Button>
        <NativeChatReasoningRow
          message={{
            id: 'thinking',
            role: 'reasoning',
            timestamp: 1,
            ...(done ? { completedAt: 3001, state: 'completed' } : {})
          }}
          markdown={['Inspect the parser.', 'Check the edge cases.', 'All checks passed.'][step]!}
          turnIsWorking={!done}
        />
        <NativeChatToolRun
          expandSignal={false}
          activeTurnIsWorking={!done}
          blocks={Array.from({ length: step + 1 }, (_, i) => ({
            type: 'tool-call',
            name: 'Bash',
            input: { command: `node test.js ${i}` },
            state: done ? 'completed' : 'running'
          }))}
        />
        <NativeChatSubagentRun
          block={{
            type: 'subagent-group',
            groupId: 'review',
            agents: [
              {
                id: 'a1',
                label: 'Review parser',
                state: 'working',
                operation: { toolName: 'Read', input: 'parser.ts' }
              }
            ]
          }}
        />
        <NativeChatMessageList
          session={{
            agent: 'codex',
            sessionId: 'motion',
            status: 'ready',
            readPhase: 'ready',
            messages: messages.slice(0, done ? 2 : 1),
            hasMore: false,
            loadingEarlier: false,
            olderHistoryGeneration: 0,
            loadEarlier: async () => 'applied'
          }}
          isWorking={!done}
          expandSignal={false}
        />
      </div>
    </ReportView>
  )
}

export const conversation = defineFixture({
  width: 620,
  store: { settings: { ...getDefaultSettings('/home/fixture'), nativeChatReportView: true } },
  render: () => <Motion />
})
