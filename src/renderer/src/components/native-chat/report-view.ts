import { describeNativeChatActiveTurnLabel } from '../../../../shared/native-chat/transcript/turns/native-chat-turn-status'
import type { useNativeChatTranscriptSlots } from './conversation/slots/use-native-chat-transcript-slots'
import { nativeChatTranscriptOuterClass } from './appearance/native-chat-appearance-style'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import {
  nativeChatShowsReportView,
  nativeChatShowsTurnDiffSummary
} from '../../../../shared/native-chat/settings/native-chat-appearance-settings'
import { useReportArrivals } from './motion/native-chat-motion'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import { createContext } from 'react'
export const ReportView = createContext(false)
export type ReportDraft = { current: ((text: string) => boolean) | null }
export const ReportDraftContext = createContext<ReportDraft | null>(null)

export function useReportMode(
  session: { agent: string; readPhase?: string },
  excluded: boolean,
  scroll: React.RefObject<HTMLDivElement | null>,
  messages: readonly NativeChatMessage[],
  key: string,
  visible: boolean
) {
  const reportView =
    useAppStoreKey('settings', nativeChatShowsReportView) &&
    !excluded &&
    (session.agent === 'claude' || session.agent === 'codex')
  const showTurnDiffs = useAppStoreKey('settings', nativeChatShowsTurnDiffSummary)
  useReportArrivals(scroll, messages, key, reportView, visible && session.readPhase === 'ready')
  return { reportView, showTurnDiffs }
}

export function transcriptInset(inSheet: boolean, reportView: boolean) {
  return reportView
    ? 'native-chat-report-inset native-chat-composer-gutter overflow-x-clip pt-6 pb-[calc(var(--spacing)*8+var(--native-chat-worker-chip-room,0px))]'
    : nativeChatTranscriptOuterClass(inSheet)
}

type Projection = ReturnType<typeof useNativeChatTranscriptSlots>
export function visibleTurnActivity(
  reportView: boolean,
  allSlots: Projection['slots'],
  liveTurnKey: string | undefined,
  liveLine: Projection['liveLine']
) {
  if (!reportView || !liveLine) {
    return liveLine
  }
  const hasLiveTurnStatus = allSlots.some(
    (slot) =>
      slot.kind === 'message' && slot.turnKey === liveTurnKey && slot.status?.workedSeconds === null
  )
  const liveLineLabel = describeNativeChatActiveTurnLabel(liveLine)
  const workingLabel = liveLineLabel?.source === 'status' && liveLineLabel.key === 'working'
  return hasLiveTurnStatus && workingLabel ? null : liveLine
}
