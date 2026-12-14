import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { DashboardQuestionForms } from './DashboardQuestionForms'
import { nativeChatStructuredAsyncQuestion } from '../../native-chat/prompts/NativeChatStructuredAsyncQuestion'
import { stubAwaitedQuestion } from '../../../component-fixtures/awaited-question-stubs'
import { newestOpenStructuredAgentSessionAsyncQuestion } from '../../../../../shared/agent-session/view/structured-agent-session-async-questions'
import {
  projectStructuredAgentSessionMessages,
  type StructuredPromptItem
} from '../../../../../shared/agent-session/view/structured-agent-session-message-projection'
import type { AgentJournalRenderItem } from '../../../../../shared/agent-session/journal/agent-session-journal-types'

const prompt: StructuredPromptItem = {
  itemId: 'dashboard-question',
  revision: 4,
  sequence: 1,
  observedAt: 0,
  body: {
    kind: 'question',
    question: 'How should I record the passing checks?',
    options: [],
    questions: [
      {
        id: 'recording',
        question: 'How should I record the passing checks?',
        multiSelect: false,
        options: [
          { id: 'resolve', label: 'Add evidence and mark resolved' },
          { id: 'comment', label: 'Add evidence only' }
        ]
      },
      {
        id: 'details',
        question: 'What evidence should I include?',
        multiSelect: false,
        options: [],
        freeTextQuestionId: 'details',
        freeTextInput: { multiline: true }
      }
    ],
    resolution: { state: 'pending', selectedOptionId: null, resolvedBy: null, resolvedAt: null }
  }
}
const asyncRow: AgentJournalRenderItem = {
  itemId: 'async-row',
  revision: 1,
  sequence: 1,
  observedAt: 0,
  body: {
    kind: 'message',
    role: 'assistant',
    blocks: [
      {
        type: 'tool-call',
        name: 'request_user_input_async',
        callId: 'ask',
        input: {
          questions: [
            {
              title: 'How should I record the passing checks?',
              options: ['Add evidence only', 'Keep results in chat']
            }
          ]
        }
      }
    ]
  }
}
function Forms({
  asynchronous = false,
  pending = false
}: {
  asynchronous?: boolean
  pending?: boolean
}) {
  const [answer, setAnswer] = useState('')
  return (
    <div className="native-chat-appearance rounded-lg border border-border bg-popover p-2.5 text-popover-foreground">
      {answer ? (
        <output data-dashboard-answer="" className="block whitespace-pre-wrap text-xs">
          {answer}
        </output>
      ) : (
        <DashboardQuestionForms
          prompt={asynchronous ? null : prompt}
          pending={pending}
          respond={async (item, response) => {
            setAnswer(JSON.stringify({ itemId: item.itemId, revision: item.revision, response }))
            return null
          }}
          onCancel={() => setAnswer('cancelled')}
          asyncQuestion={
            asynchronous
              ? nativeChatStructuredAsyncQuestion(
                  {
                    target: { kind: 'local' },
                    sessionId: 'dashboard-async',
                    agent: 'codex',
                    tabId: 'dashboard-tab'
                  },
                  { epoch: 'epoch', prompts: [], submissions: [], isWorking: false },
                  {
                    messages: projectStructuredAgentSessionMessages([asyncRow], [], []),
                    readPhase: 'ready'
                  },
                  {
                    send: (text) => {
                      setAnswer(text)
                      return true
                    }
                  },
                  { queuedMessages: { cards: [] } }
                )
              : null
          }
        />
      )}
    </div>
  )
}
export const blocking = defineFixture({ width: 512, render: () => <Forms /> })
export const pendingAuthority = defineFixture({ width: 512, render: () => <Forms pending /> })
export const asynchronous = defineFixture({
  width: 512,
  setup: () => {
    const question = newestOpenStructuredAgentSessionAsyncQuestion([asyncRow], [])
    stubAwaitedQuestion('dashboard-async', 'async-row', question?.text ?? '')
  },
  render: () => <Forms asynchronous />
})
export const narrow = defineFixture({ ...blocking, width: 300 })
