// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { agentSessionFailureFact } from '../../../../shared/agent-session/failures/agent-session-failure'
import { agentSessionFailureWords } from '../../../../shared/agent-session/failures/agent-session-failure-words'
import type { AgentJournalRenderItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import {
  EMPTY_STRUCTURED_AGENT_SESSION,
  reduceStructuredAgentSession
} from '../../../../shared/agent-session/view/live-read/structured-agent-session-reducer'
import { createStructuredAgentSessionMessageProjection } from '../../../../shared/agent-session/view/structured-agent-session-message-stream'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import type { selectStructuredAgentTurnActivity } from '../../../../shared/native-chat/transcript/turns/native-chat-turn-activity'
import { NativeChatMessageList } from './NativeChatMessageList'
import type { NativeChatLiveSession } from './session/terminal/read/native-chat-live-session-contract'

// The window is active: these checks cover retry lines, not the New divider's away state.
vi.mock('@/lib/window-activity/use-window-active', () => ({
  useWindowActive: (enabled: boolean) => enabled
}))

const BASE_TIME = 1_700_000_000_000
const TURN_ID = 'turn-1'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function renderList(
  agent: AgentType,
  messages: NativeChatMessage[],
  turnActivity: ReturnType<typeof selectStructuredAgentTurnActivity>
): React.JSX.Element {
  const session: NativeChatLiveSession = {
    messages,
    agent,
    sessionId: 's1',
    status: 'ready',
    readPhase: 'ready',
    hasMore: false,
    loadingEarlier: false,
    olderHistoryGeneration: 0,
    loadEarlier: async () => 'applied'
  }
  return (
    <TooltipProvider delayDuration={0}>
      <NativeChatMessageList
        session={session}
        isWorking
        expandSignal={false}
        turnActivity={turnActivity}
      />
    </TooltipProvider>
  )
}

describe('NativeChatMessageList provider retry activity line', () => {
  it('hides root retry rows stamped with liveRetryShown even after reopen, keeping older-host retry rows and terminal failure notices', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 800, 600)
    )
    const project = createStructuredAgentSessionMessageProjection()
    const makeItems = (liveRetryShown: boolean): AgentJournalRenderItem[] => [
      {
        itemId: 'user-1',
        sequence: 1,
        revision: 1,
        observedAt: BASE_TIME,
        body: {
          kind: 'message',
          role: 'user',
          blocks: [{ type: 'text', text: 'Update retry jitter.' }]
        }
      },
      {
        itemId: 'turn-item-1',
        sequence: 2,
        revision: 1,
        observedAt: BASE_TIME + 100,
        body: {
          kind: 'status',
          text: '',
          turnLifecycle: { turnId: TURN_ID, state: 'completed', startedAt: BASE_TIME + 100 }
        }
      },
      {
        itemId: 'retry-root',
        sequence: 3,
        revision: 1,
        observedAt: BASE_TIME + 500,
        turnScope: { kind: 'turn', turnItemId: 'turn-item-1' },
        body: {
          kind: 'status',
          tone: 'warning',
          ...(liveRetryShown ? { liveRetryShown: true as const } : {}),
          ...agentSessionFailureWords(
            agentSessionFailureFact('providerRetrying', {
              retry: { error: 'rate_limit', status: 429, attempt: 1, maxRetries: 10 }
            }),
            { agentName: 'Claude', surface: 'row' }
          )
        }
      },
      {
        itemId: 'terminal-failure',
        sequence: 4,
        revision: 1,
        observedAt: BASE_TIME + 2_000,
        turnScope: { kind: 'turn', turnItemId: 'turn-item-1' },
        body: {
          kind: 'status',
          tone: 'error',
          ...agentSessionFailureWords(agentSessionFailureFact('providerUnavailable'), {
            provider: 'codex',
            agentName: 'Codex',
            surface: 'row'
          })
        }
      }
    ]

    // Older host / old saved chat (no liveRetryShown): keeps the warning retry notice row rendered.
    const olderHostState = reduceStructuredAgentSession(
      EMPTY_STRUCTURED_AGENT_SESSION,
      {
        type: 'event',
        event: {
          type: 'snapshot',
          sessionId: 's-older',
          fence: 1,
          activity: null,
          page: {
            sessionId: 's-older',
            epoch: 'e1',
            direction: 'tail',
            items: makeItems(false),
            removedItemIds: [],
            submissions: [],
            window: { oldest: null, newest: null, nextCursor: { epoch: 'e1', sequence: 4 } },
            liveCursor: { epoch: 'e1', sequence: 4 },
            hasOlder: false,
            hasNewer: false
          }
        }
      },
      BASE_TIME + 5_000
    )
    const view = render(renderList('codex', project(olderHostState.items, [], []), null))
    expect(screen.getByText(/Claude is rate-limited and retrying/i)).toBeTruthy()
    expect(screen.getByText(/Codex couldn't respond because the service is busy/i)).toBeTruthy()

    // Current host reopened after recovery (fresh state, activity: null): hides stamped root retry row, keeps terminal failure.
    const reopenedState = reduceStructuredAgentSession(
      EMPTY_STRUCTURED_AGENT_SESSION,
      {
        type: 'event',
        event: {
          type: 'snapshot',
          sessionId: 's-reopen',
          fence: 2,
          activity: null,
          page: {
            sessionId: 's-reopen',
            epoch: 'e2',
            direction: 'tail',
            items: makeItems(true),
            removedItemIds: [],
            submissions: [],
            window: { oldest: null, newest: null, nextCursor: { epoch: 'e2', sequence: 4 } },
            liveCursor: { epoch: 'e2', sequence: 4 },
            hasOlder: false,
            hasNewer: false
          }
        }
      },
      BASE_TIME + 10_000
    )
    view.rerender(renderList('codex', project(reopenedState.items, [], []), null))
    expect(screen.queryByText(/Claude is rate-limited and retrying/i)).toBeNull()
    expect(screen.getByText(/Codex couldn't respond because the service is busy/i)).toBeTruthy()
  })
})
