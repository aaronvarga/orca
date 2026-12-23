import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import {
  collectNativeChatWidgets,
  isProjectChatWidget
} from '../../../../../shared/native-chat/native-chat-widgets'
import { NativeChatWidgetCard } from './NativeChatWidgetCard'
import { NativeChatWidgetShell } from './NativeChatWidgetShell'
import { rememberProjectWidgets } from './project-chat-widget-cache'
import {
  NativeChatDisclosureContext,
  useNativeChatDisclosures
} from '../messages/disclosure/native-chat-disclosure-store'

export function NativeChatWidgetDock({
  messages,
  sessionId,
  projectId,
  workspaceId
}: {
  messages: readonly NativeChatMessage[]
  sessionId: string
  projectId?: string
  workspaceId?: string
}) {
  const t = useTranslate()
  const disclosures = useNativeChatDisclosures(`session-activity:${sessionId}`)
  const [checklistOnly, setChecklistOnly] = useState(false)
  const observedWidgets = useMemo(() => collectNativeChatWidgets(messages), [messages])
  const newest = messages.reduce((max, row) => Math.max(max, row.timestamp ?? 0), 0)
  const [latest, setLatest] = useState({ newest, widgets: observedWidgets })
  useEffect(() => {
    if (newest >= latest.newest) {
      setLatest((current) => {
        const merged = new Map(
          current.widgets.map((widget) => [`${widget.kind}:${widget.id}`, widget])
        )
        for (const widget of observedWidgets) {
          const key = `${widget.kind}:${widget.id}`
          merged.delete(key)
          merged.set(key, widget)
        }
        return { newest, widgets: [...merged.values()].slice(-30) }
      })
    }
  }, [newest, observedWidgets, latest.newest])
  const widgets = latest.widgets
  useEffect(() => {
    if (projectId) {
      rememberProjectWidgets(projectId, sessionId, widgets.filter(isProjectChatWidget), workspaceId)
    }
  }, [projectId, sessionId, widgets, workspaceId])
  if (!widgets.length) {
    return null
  }
  const checklist = widgets.find((widget) => widget.kind === 'verification')
  const actionable = widgets.filter(
    (widget) => widget.status === 'needs-you' || widget.status === 'failed'
  )
  const status = widgets.some((widget) => widget.status === 'failed')
    ? 'failed'
    : actionable.length
      ? 'needs-you'
      : widgets.some((widget) => widget.status === 'running')
        ? 'running'
        : widgets.every((widget) => widget.status === 'done')
          ? 'done'
          : 'waiting'
  return (
    <NativeChatDisclosureContext.Provider value={disclosures}>
      <div
        data-native-chat-widget-dock=""
        className="native-chat-composer-gutter shrink-0 py-1 [--composer-atomic-width:calc(var(--spacing)*10)]"
      >
        <div className="mx-auto w-full max-w-(--chat-content-max-width)">
          <NativeChatWidgetShell
            id={`session-activity:${sessionId}`}
            disclosureKey={`session-activity:${sessionId}`}
            defaultOpen={false}
            title={t('chat.widgets.activity', 'Session activity')}
            summary={
              actionable.length
                ? t('chat.widgets.needAttention', '{{count}} need your attention', {
                    count: actionable.length
                  })
                : t('chat.widgets.widgetCount', '{{count}} updates', { count: widgets.length })
            }
            status={status}
          >
            <div className="flex max-h-72 min-w-0 flex-col gap-2 overflow-auto scrollbar-sleek">
              {checklistOnly && checklist ? (
                <>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="self-start"
                    onClick={() => setChecklistOnly(false)}
                  >
                    {t('chat.widgets.backToActivity', 'Back to activity')}
                  </Button>
                  <NativeChatWidgetCard
                    widget={checklist}
                    scope={`${sessionId}:checklist`}
                    defaultOpen
                  />
                </>
              ) : (
                [...actionable, ...widgets.filter((widget) => !actionable.includes(widget))].map(
                  (widget) => (
                    <NativeChatWidgetCard
                      key={`${widget.kind}:${widget.id}`}
                      widget={widget}
                      scope={sessionId}
                      onOpenVerification={checklist ? () => setChecklistOnly(true) : undefined}
                    />
                  )
                )
              )}
            </div>
          </NativeChatWidgetShell>
        </div>
      </div>
    </NativeChatDisclosureContext.Provider>
  )
}
