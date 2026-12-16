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
