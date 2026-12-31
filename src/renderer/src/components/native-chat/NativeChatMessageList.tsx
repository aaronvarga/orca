import { NativeChatNeedsYouIsland } from './bot-items/NativeChatNeedsYouIsland'
import { NativeChatLatestLoadingLine } from './viewport/history/NativeChatLatestLoadingLine'
import { useNativeChatKeptPage } from './viewport/history/use-native-chat-kept-page'
import { useNativeChatSelectionHoldsPlace } from './viewport/history/use-native-chat-selection-holds-place'
import { useNativeChatEndStanding } from './viewport/history/use-native-chat-end-standing'
import { NativeChatLoadedMessagesContext } from './tools/tasks/native-chat-launch-call-context'
import { NativeChatLiveStepScope } from './conversation/turns/NativeChatLiveClock'
import { nativeChatCatchUp } from './viewport/history/native-chat-catch-up'
import { reportLayout } from './NativeChatSessionLedger'
import type { NativeChatMessageListProps } from './native-chat-message-list-props'
import { NativeChatMilestoneLayout } from './tools/tasks/NativeChatMilestoneLayout'
import { NativeChatTranscriptViewport } from './NativeChatTranscriptViewport'
import { useNativeChatToolRunScroll as useToolRunScroll } from './viewport/scroll/native-chat-transcript-scroll-context'
import { NativeChatTranscriptColumn } from './NativeChatTranscriptColumn'
import { NativeChatNewRowsAnnouncement } from './viewport/new-rows/NativeChatNewRowsMarker'
import { useNativeChatNewRowsMarker } from './viewport/new-rows/native-chat-new-rows-marker'
import { useNativeChatRowTypography } from './viewport/virtualization/use-native-chat-row-typography'
import { useNativeChatShownRows } from './conversation/slots/use-native-chat-shown-rows'
import { useCallback, useMemo, useRef } from 'react'
import { useReportMode, transcriptInset, visibleTurnActivity } from './report-view'
import { useNativeChatTranscriptProjection } from './conversation/projection/use-native-chat-transcript-projection'
import { useNativeChatQuestionReceipts } from './conversation/projection/use-native-chat-question-receipts'
import { useNativeChatTaskListPredecessors } from './tools/use-native-chat-task-list-predecessors'
import { useNativeChatTurnStatus } from './conversation/turns/use-native-chat-turn-status'
import { useNativeChatTranscriptThinking } from './conversation/turns/use-native-chat-transcript-thinking'
import { NativeChatAwaitingInputRow } from './prompts/NativeChatAwaitingInputRow'
import { NativeChatTurnActivityLine as TurnActivityLine } from './messages/reasoning/NativeChatTurnActivityLine'
import * as Accounts from './messages/reasoning/NativeChatSwitchingAccountsLine'
import * as Items from './viewport/virtualization/NativeChatTranscriptItems'
import { useNativeChatTranscriptRowContext } from './conversation/slots/use-native-chat-transcript-row-context'
import {
  splitNativeChatSlotsWaitingBehindLiveTurn,
  nativeChatLiveBarHoldsLine
} from './conversation/slots/native-chat-transcript-slot-selection'
import { parentQueueSendsNext } from './conversation/slots/native-chat-transcript-input'
import { useNativeChatTranscriptSlots } from './conversation/slots/use-native-chat-transcript-slots'
import { useNativeChatTranscriptWindow } from './viewport/virtualization/use-native-chat-transcript-window'
import { useNativeChatHistoryRetention } from './viewport/history/use-native-chat-history-retention'
import { useNativeChatSubagentScope } from './subagents/use-native-chat-subagent-scope'
import {
  useNativeChatTurnFoldMotion,
  useNativeChatSettledTurnFold
} from './conversation/turns/use-native-chat-turn-fold-motion'
import * as SideChat from './messages/actions/use-native-chat-side-chat'
import { useNativeChatTranscriptScroll } from './viewport/scroll/use-native-chat-transcript-scroll'
import { useNativeChatOlderHistoryAutoload } from './viewport/history/use-native-chat-older-history-autoload'
import { NativeChatOlderHistoryRow } from './viewport/history/NativeChatOlderHistoryRow'
import { useNativeChatMessageRail } from './viewport/rail/use-native-chat-message-rail'
import { NativeChatMessageRail } from './viewport/rail/NativeChatMessageRail'
import * as Navigation from './viewport/navigation/use-native-chat-transcript-navigation'
import { useNativeChatReaderScrollInput } from './viewport/scroll/native-chat-reader-scroll-input'
import { useNativeChatMessageListHandle } from './messages/actions/use-native-chat-reveal-latest'
import { NativeChatBotFindUnfoldedContext } from './viewport/find/native-chat-find-query'

import { useNativeChatTurnDiffs } from './tools/diffs/use-native-chat-turn-diffs'
import { useNativeChatTurnOpenedPullRequests } from './tools/pull-requests/use-native-chat-turn-opened-pull-requests'
import { useNativeChatTranscriptTail } from './conversation/slots/native-chat-transcript-tail-row'
import { useRereadWorkersOnNewRows } from './native-chat-workers-context'

const NO_SLOTS = [] as const
export function NativeChatMessageList({
  ref,
  session,
  journalItems,
  journalSubmissions,
  journalLatestTurn: latestTurn,
  journalHostWork: hostWork,
  subagentRoster,
  subagentView,
  railOutline = null,
  isVisible = true,
  isWorking,
  queueSendsNext,
  expandSignal,
  workingStartedAt,
  settledTurns: journalSettledTurns,
  deliveryNotices,
  timedRows,
  awaitingInput = null,
  turnActivity,
  stopping = false,
  runtimeContext,
  botHome,
  turnBot,
  structuredAttachments = false,
  workerChip
}: NativeChatMessageListProps): React.JSX.Element {
  const receipts = useNativeChatQuestionReceipts(journalItems)
  const settledTurns = Accounts.useNativeChatHeldSettledTurns(
    journalSettledTurns,
    journalItems,
    journalSubmissions,
    latestTurn
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const transcriptKey = `${session.agent}:${session.sessionId ?? ''}:${subagentView?.agentId ?? ''}:${session.conversationKey ?? ''}`

  const { hasMore, loadingEarlier: paging, loadEarlier } = session
  const catchUp = nativeChatCatchUp(session)
  const historyRetention = useNativeChatHistoryRetention({
    ...session,
    catchUp,
    isVisible,
    root: contentRef,
    sourceKey: `${session.agent}:${session.sessionId}`
  })

  const { messages: conversation, subagentRows } = useNativeChatTranscriptProjection(
    session,
    journalItems,
    journalSubmissions,
    latestTurn
  )
  const scope = useNativeChatSubagentScope({
    view: subagentView,
    conversation,
    subagentRows,
    roster: subagentRoster,
    journalItems,
    journalSubmissions,
    latestTurn,
    isWorking
  })
  const { agentId: subagentId, messages, turnRows, working, rowsInOrder } = scope
  useRereadWorkersOnNewRows(journalItems?.length ?? 0)
  // Pending/failed reads cannot page; recovery remounts the sentinel to recheck its range.
  const showOlderHistory =
    hasMore && (session.readPhase === 'ready' || catchUp === 'failed') && scope.pagesHistory
  const endStanding = useNativeChatEndStanding(hasMore, scope, transcriptKey)
  // Ids never change with a reply's text, so the set holds while one streams.
  const saved = turnRows.structureMessages ?? messages
  const loadedMessageIds = useMemo(() => new Set(saved.map(({ id }) => id)), [saved])
  const taskListPredecessors = useNativeChatTaskListPredecessors(messages)
  const { liveTurnKey } = turnRows
  const shown = useNativeChatShownRows(turnRows)
  const { messages: rows, turnKeys, structureMessages } = shown
  const latestTurnKey = turnKeys.findLast((key) => key !== undefined)
  const excluded = Boolean(turnBot || subagentId)
  const mode = useReportMode(session, excluded, scrollRef, saved, transcriptKey, isVisible)
  const { reportView, showTurnDiffs } = mode
  const turns = scope.conversationTurns
  const turnDiffs = useNativeChatTurnDiffs(showTurnDiffs && !turnBot ? turns : null, rowsInOrder)
  const openedPullRequests = useNativeChatTurnOpenedPullRequests(turns, rowsInOrder)
  // The clock starts once the host has the opening message.
  const turnWorking =
    working && (liveTurnKey === undefined || deliveryNotices?.get(liveTurnKey)?.sending !== true)
  const turnStatuses = useNativeChatTurnStatus({
    turnKeys,
    liveTurnKey,
    isWorking: turnWorking,
    workingStartedAt,
    settledTurns,
    thinking: useNativeChatTranscriptThinking(journalItems, latestTurn, subagentId !== null)
  })
  const {
    expandedTurnIds,
    onToggleExpandedTurn: toggleExpandedTurn,
    expandTurn,
    holdingWork,
    turnToggleRevision,
    turnChange
  } = useNativeChatTurnFoldMotion({
    scrollRef,
    transcriptKey,
    isVisible,
    isWorking: working,
    liveTurnKey,
    turnKeys,
    turnStatuses,
    reading: historyRetention.reading
  })
  const displayWorking = working || holdingWork
  const startedAt = turnStatuses.active?.startedAt ?? workingStartedAt ?? null
  // Only unshown prompts need a waiting tail row; prompt cards explain their own wait.
  const { tailRow, waitingFor, delivering } = useNativeChatTranscriptTail(
    displayWorking,
    awaitingInput,
    {
      shown,
      liveTurnKey,
      deliveryNotices,
      journalSubmissions,
      inSubagent: subagentId !== null,
      agent: session.agent,
      turnStatuses
    }
  )
  const { measureContent, typography } = useNativeChatRowTypography(contentRef, isVisible)
  const projection = useNativeChatTranscriptSlots({
    transcriptKey,
    reportView,
    timedRows,
    typography,
    agentName: session.agent,
    messages: rows,
    structureMessages,
    unresolvedRowIds: turnRows.unresolvedRowIds,
    turnKeys,
    liveTurnKey,
    receipts,
    turnStatuses,
    turnDiffs,
    openedPullRequests: openedPullRequests.byTurn,
    expandedTurnKeys: expandedTurnIds,
    isWorking: displayWorking,
    turnEnded: holdingWork && !working,
    queueSendsNext: parentQueueSendsNext(subagentId, queueSendsNext),
    lifecycleWorking: subagentId === null && session.transcriptLifecycle?.state === 'working',
    subagentHeads: scope.heads,
    forkOffer: SideChat.useNativeChatSideChatForkOffer(latestTurnKey),
    line: {
      tailRow,
      stopping,
      activityText: turnActivity?.text,
      retry: turnActivity?.retry ?? null,
      waitingFor,
      delivering
    }
  })
  const { slots: allSlots, foldedTurnOf, liveLine, botChat, unfoldedForFind } = projection
  useNativeChatSettledTurnFold(turnChange, projection.quietTurnKeys)
  SideChat.useNativeChatSideChatForkPointReport(projection.forkPoint)
  const visibleLiveLine = visibleTurnActivity(reportView, allSlots, liveTurnKey, liveLine)
  // A message waiting behind the live turn draws after that turn's live activity, not inside it.
  const { slots, waitingSlots } = useMemo(
    () =>
      splitNativeChatSlotsWaitingBehindLiveTurn(
        allSlots,
        journalItems,
        stopping,
        journalSubmissions,
        { latestTurn, ...hostWork }
      ),
    [allSlots, journalItems, stopping, journalSubmissions, latestTurn, hostWork]
  )
  const barLine = waitingFor !== null && nativeChatLiveBarHoldsLine(slots) ? liveLine : null
  const navigationRequest = Navigation.useNativeChatNavigationRequest(
    slots,
    transcriptKey,
    isVisible
  )
  const newRows = useNativeChatNewRowsMarker(
    slots,
    waitingSlots,
    expandedTurnIds,
    isVisible && session.readCurrent === true,
    transcriptKey
  )
  const transcriptWindow = useNativeChatTranscriptWindow({
    scrollRef,
    slots,
    unfoldedForFind,
    isVisible,
    // Rail jumps, diff reveals and subagent reveals share one mutually exclusive pin.
    revealIndex: navigationRequest.revealIndex,
    newRowsMarkerIndex: newRows.index,
    typography,
    transcriptKey
  })
  const transcriptScroll = useNativeChatTranscriptScroll({
    scrollRef,
    contentRef,
    // While streaming, the resize observer follows measured growth before paint. Pinning each estimate can block on the compositor.
    itemCount: working && typeof ResizeObserver !== 'undefined' ? undefined : slots.length,
    isWorking: displayWorking,
    turnToggleRevision,
    showsTailRow: visibleLiveLine !== null || tailRow === 'awaiting-input',
    isVisible,
    alignToViewportTop: transcriptWindow.alignToViewportTop,
    isAlignPending: transcriptWindow.isAlignPending,
    scrollToEnd: transcriptWindow.scrollToEnd,
    restoreScrollOffset: transcriptWindow.restoreScrollOffset,
    consumeProgrammaticScroll: transcriptWindow.consumeProgrammaticScroll,
    takePendingApplicationGeometry: transcriptWindow.takePendingApplicationGeometry,
    reconcileReaderScroll: transcriptWindow.reconcileReaderScroll,
    onLeaveEnd: historyRetention.leaveEnd,
    onReturnToEnd: historyRetention.returnToEnd,
    transcriptKey
  })
  const { showJump, onScroll, scrollToBottom, readerAtEnd, scrollMessageToTop, readerLeavesEnd } =
    transcriptScroll
  useNativeChatKeptPage(
    subagentId === null && !session.returnToLive ? session.keepPageFrom : undefined,
    isVisible,
    { slots, journalItems, committedRowSizes: transcriptWindow.committedRowSizes, readerAtEnd }
  )
  const toolRunScroll = useToolRunScroll(scrollRef, isVisible, transcriptWindow, transcriptScroll)
  const olderHistory = useNativeChatOlderHistoryAutoload({
    scrollRef,
    historyKey: `${transcriptKey}:${session.olderHistoryGeneration}`,
    isVisible,
    hasMore: showOlderHistory,
    autoLoad: historyRetention.autoLoadHistory,
    pausesFill: historyRetention.selecting,
    catchUp: historyRetention.autoLoadCatchUp,
    onManualLoad: readerLeavesEnd,
    loadingEarlier: paging,
    loadEarlier
  })
  useNativeChatSelectionHoldsPlace(historyRetention.selecting, catchUp, transcriptScroll.holdPlace)
  const rail = useNativeChatMessageRail({
    scrollRef,
    // The rail outlines the conversation's prompts; a subagent's view has none.
    slots: subagentId === null ? slots : NO_SLOTS,
    turnRows,
    virtualItems: transcriptWindow.virtualItems,
    outline: railOutline
  })
  const navigation = Navigation.useNativeChatNavigation({
    catchUp: nativeChatCatchUp(session),
    request: navigationRequest,
    rail,
    slots,
    waitingSlots,
    conversation,
    subagentRows,
    roster: subagentRoster,
    journalItems,
    subagentId,
    transcriptKey,
    session,
    isVisible,
    loadEarlier: olderHistory.loadEarlier,
    offerManualPaging: olderHistory.offerManualPaging,
    holdHistory: historyRetention.leaveEnd,
    releaseHistory: historyRetention.returnToEnd,
    scrollRef,
    scrollMessageToTop,
    readerLeavesEnd,
    readerAtEnd,
    scrollToBottom,
    expandFoldedItem: (itemId) => {
      const turnKey = foldedTurnOf(itemId)
      if (turnKey === undefined) {
        return false
      }
      expandTurn(turnKey)
      return true
    }
  })
  const onReaderScroll = useCallback(() => {
    navigation.beginNavigation()
    transcriptScroll.recordReaderScroll()
  }, [navigation, transcriptScroll])
  const readerInput = useNativeChatReaderScrollInput(scrollRef, {
    onReaderScroll,
    onTakeScroll: transcriptWindow.cancelAlign,
    onReaderAct: transcriptWindow.releaseEndPin,
    onLeaveEnd: readerLeavesEnd,
    onScrollGesture: transcriptScroll.forwardedGesture
  })
  useNativeChatMessageListHandle(ref, {
    readerAtEnd,
    navigation,
    scrollToBottom,
    onSent: newRows.dismiss,
    revealFindMatch: readerInput.revealFindMatch,
    slots: allSlots
  })

  const sharedContext = useNativeChatTranscriptRowContext({
    session,
    turnBot,
    hostWork,
    structuredAttachments,
    expandSignal,
    revealedDiff: navigationRequest.revealedDiff,
    taskListPredecessors,
    expandedTurnIds,
    latestTurnKey,
    deliveryNotices,
    runtimeContext,
    onToggleExpandedTurn: toggleExpandedTurn,
    onOpenSubagent: scope.open,
    onScrollMessageToTop: scrollMessageToTop,
    onRevealDiff: navigation.revealDiff
  })

  const context = useMemo(() => ({ ...sharedContext, barLine }), [sharedContext, barLine])
  const transcript = (
    <NativeChatMilestoneLayout
      lead={scope.header}
      sessionId={session.sessionId ?? ''}
      messages={turnRows.structureMessages ?? turnRows.messages}
      {...{ widgetMessages: turnRows.messages, turnKeys: turnRows.turnKeys }}
      {...{ receipts, loadingEarlier: paging, working: isWorking }}
      onLoadEarlier={() => void loadEarlier()}
      milestones={hostWork?.milestones}
      historyIncomplete={session.hasMore}
      waitingForInput={awaitingInput !== null || (turnRows.unresolvedRowIds?.size ?? 0) > 0}
      enabled={
        structuredAttachments &&
        subagentId === null &&
        (session.agent === 'claude' || session.agent === 'codex')
      }
    >
      <NativeChatTranscriptViewport
        {...{ scrollRef, toolRunScroll }}
        scrollerProps={{ onScroll, ...readerInput.scrollerProps }}
        forwardedGesture={readerInput.forwardedGesture}
        // An older window's end isn't the latest, so the jump stays offered there.
        showJump={showJump || session.returnToLive !== undefined}
        onJump={navigation.jumpToLatest}
        besideJump={
          isVisible && (
            <NativeChatNeedsYouIsland
              slots={slots}
              range={transcriptWindow.visibleRange}
              scrollRef={scrollRef}
            />
          )
        }
        label={scope.regionLabel}
        memoryKey={transcriptKey}
        overlays={
          <>
            <NativeChatMessageRail
              key={session.transcriptIdentity ?? session.sessionId}
              rail={rail}
              onSelect={navigation.selectRailItem}
              pendingId={navigation.pendingRailId}
              listEnabled={isVisible}
            />
            <NativeChatLatestLoadingLine
              key={transcriptKey}
              isVisible={isVisible}
              catchUp={catchUp}
              rowCount={slots.length}
              loadingEarlier={paging}
              reading={historyRetention.reading}
            />
            <NativeChatNewRowsAnnouncement marked={newRows.marker !== undefined} />
          </>
        }
      >
        {showOlderHistory && (
          <NativeChatOlderHistoryRow olderHistory={olderHistory} loadingEarlier={paging} />
        )}
        <div
          className={
            reportView ? transcriptInset(scope.inSheet, reportView) : endStanding.outerClass
          }
        >
          <NativeChatTranscriptColumn
            className={reportView ? 'px-0' : endStanding.columnClass}
            ref={measureContent}
            botFindUnfolded={botChat ? unfoldedForFind : undefined}
          >
            <NativeChatBotFindUnfoldedContext value={botChat ? unfoldedForFind : undefined}>
              {scope.lead}
              <Items.NativeChatTranscriptItems
                transcriptKey={transcriptKey}
                navigationRequest={navigationRequest}
                {...{ slots, timedRows, loadedMessageIds, context }}
                window={transcriptWindow}
                isFollowingEnd={transcriptScroll.isFollowingEnd}
                newRowsMarker={newRows.marker}
              />
              {barLine ? null : visibleLiveLine ? (
                <TurnActivityLine line={visibleLiveLine} {...{ context, startedAt }} />
              ) : liveLine ? null : tailRow === 'awaiting-input' ? (
                <NativeChatAwaitingInputRow subject={null} pending />
              ) : subagentId === null ? (
                <Accounts.NativeChatSwitchingAccountsLine agent={session.agent} />
              ) : null}
              <Items.NativeChatWaitingTranscriptItems slots={waitingSlots} context={context} />
            </NativeChatBotFindUnfoldedContext>
          </NativeChatTranscriptColumn>
        </div>
      </NativeChatTranscriptViewport>
      {workerChip}
    </NativeChatMilestoneLayout>
  )
  return reportLayout(
    <NativeChatLoadedMessagesContext value={saved}>
      <NativeChatLiveStepScope step={projection.liveStep}>{transcript}</NativeChatLiveStepScope>
    </NativeChatLoadedMessagesContext>,
    {
      reportView,
      botHome,
      isVisible,
      changeKey: openedPullRequests.latestChangeKey,
      slots,
      jump: navigation.jumpToMessage,
      incomplete: hasMore
    }
  )
}
