import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { openExistingStructuredSession } from '@/lib/agent-session/open/open-existing-structured-session'
import { toast } from 'sonner'
import { appendNativeChatDraftCache } from '../../../store/native-chat/drafts/native-chat-draft-views'
import { structuredAgentSessionDraftScopeKey } from '../../../store/native-chat/drafts/native-chat-draft-scope'
import { requestNativeChatComposerFocus } from '@/lib/text-input/focus/native-chat-composer-focus-intent'
import { structuredAgentSessionTabId } from '#shared/agent-session/view/structured-agent-session-projection'
import { ProjectAuditRunControls } from './ProjectAuditRunControls'
import { NativeChatWidgetCard } from './NativeChatWidgetCard'
import { readProjectWidgets, subscribeProjectWidgets } from './project-chat-widget-cache'

export default function ProjectAuditsPanel() {
  const projectId = useAppStoreKey('activeRepoId')
  return <ProjectAuditsContent key={projectId ?? ''} projectId={projectId} />
}

function ProjectAuditsContent({ projectId }: { projectId: string | null }) {
  const t = useTranslate()
  const [view, setView] = useState<'audits' | 'findings'>('audits')
  const [rows, setRows] = useState(() => (projectId ? readProjectWidgets(projectId) : []))
  useEffect(() => {
    const read = () => setRows(projectId ? readProjectWidgets(projectId) : [])
    read()
    return subscribeProjectWidgets(read)
  }, [projectId])
  const visible = rows.filter((row) =>
    view === 'audits' ? row.widget.kind === 'project-audits' : row.widget.kind !== 'project-audits'
  )
  const openSource = async (row: (typeof rows)[number], prompt?: string): Promise<boolean> => {
    if (!row.workspaceId) {
      return false
    }
    try {
      if (
        (await openExistingStructuredSession(
          { workspaceId: row.workspaceId, sessionId: row.sessionId },
          { present: () => {} }
        )) === 'activated'
      ) {
        if (prompt) {
          if (
            !appendNativeChatDraftCache(structuredAgentSessionDraftScopeKey(row.sessionId), prompt)
          ) {
            return false
          }
          requestNativeChatComposerFocus(structuredAgentSessionTabId(row.sessionId), {
            revealDraft: true
          })
        }
        return true
      }
    } catch {
      // A source session may no longer be available on its host.
    }
    toast.error(t('chat.widgets.sourceUnavailable', 'Could not open the source session.'))
    return false
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="text-sm font-semibold">
          {t('chat.widgets.projectAudits', 'Project audits')}
        </h2>
      </div>
      <div className="flex gap-1 border-b border-border p-2">
        <Button
          size="sm"
          variant={view === 'audits' ? 'secondary' : 'ghost'}
          onClick={() => setView('audits')}
        >
          {t('chat.widgets.auditsTab', 'Audits')}
        </Button>
        <Button
          size="sm"
          variant={view === 'findings' ? 'secondary' : 'ghost'}
          onClick={() => setView('findings')}
        >
          {t('chat.widgets.findingsTab', 'Findings')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-auto p-2 scrollbar-sleek">
        {view === 'audits' && projectId ? (
          <ProjectAuditRunControls key={projectId} projectId={projectId} />
        ) : null}
        {!visible.length ? (
          <p className="p-3 text-sm text-muted-foreground">
            {view === 'audits'
              ? t(
                  'chat.widgets.noAudits',
                  'No audit runs have been reported for this project. Ask a session to run an audit skill and publish its results.'
                )
              : t(
                  'chat.widgets.noFindings',
                  'No audit findings have been reported for this project.'
                )}
          </p>
        ) : null}
        {visible.map((row) => (
          <div key={`${row.sessionId}:${row.widget.id}`} className="space-y-1">
            <NativeChatWidgetCard
              scope={row.sessionId}
              widget={row.widget}
              onDraft={(prompt) => openSource(row, prompt)}
            />
            {row.workspaceId ? (
              <Button size="sm" variant="ghost" onClick={() => void openSource(row)}>
                {t('chat.widgets.openSource', 'Open source session')}
              </Button>
            ) : null}
          </div>
        ))}
        <p className="p-2 text-xs text-muted-foreground">
          {t(
            'chat.widgets.auditScheduleUnavailable',
            'Scheduled audits are not connected yet. Manual audit sessions and recorded findings are available here.'
          )}
        </p>
      </div>
    </div>
  )
}
