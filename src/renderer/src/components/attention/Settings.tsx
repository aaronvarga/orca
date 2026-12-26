import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { useEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import {
  actions,
  defaults,
  policyFor,
  type AttentionApi,
  type Source,
  type Recipe,
  type Command,
  type ReviewPolicy
} from '../../../../shared/attention/model'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import {
  ReviewSetup,
  DiscardSettingsDialog,
  SettingsScope,
  SettingBadge,
  InlineEditor,
  sectionClass,
  headingClass,
  startsSession
} from './ReviewSetup'
import { ActionSettings, actionAgents } from './ActionSettings'
import { ReviewSettings } from './ReviewSettings'
import { SourceSettings, SourceSettingsSection } from './SourceSettings'
import { desktopAttention, configure, useAttention, send, failed, type Target } from './state'
import { Picker } from './Picker'

type Editor =
  | { kind: 'review' | 'action'; draft: Recipe; initial: Recipe }
  | { kind: 'policy'; draft: ReviewPolicy; initial: ReviewPolicy }
  | { kind: 'source'; draft: Source; initial: Source }

export function Settings({ target }: { target: Target }) {
  const t = useTranslate()
  const confirmRemoval = useConfirmationDialog()
  const data = useAttention((s) => s.data)
  const [accounts, setAccounts] = useState<Awaited<ReturnType<AttentionApi['accounts']>>>([])
  const [scope, setScope] = useState(target.project)
  const [editor, setEditor] = useState<Editor>()
  const [discard, setDiscard] = useState<() => void>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const editorTrigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    void desktopAttention()!.accounts().then(setAccounts).catch(failed)
  }, [])

  const sources = data.sources.filter((s) => s.project === target.project)
  const recipes = actions(data, scope)
  const review = recipes.find((a) => a.id === 'review')
  const inherited = scope ? actions(data, '') : defaults
  const policy = policyFor(data, scope)
  const ownPolicy = data.policies?.some((p) => p.project === scope)
  const dirty = editor && JSON.stringify(editor.draft) !== JSON.stringify(editor.initial)
  const owns = (action: Recipe) =>
    data.recipes.some((r) => r.project === scope && r.action.id === action.id)

  function navigate(next: () => void) {
    if (pending) {
      return
    }
    if (dirty) {
      setDiscard(() => next)
      return
    }
    next()
  }

  function closeEditor() {
    setEditor(undefined)
    setError('')
    const trigger = editorTrigger.current
    editorTrigger.current = null
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))
  }

  function openEditor(next: Editor, trigger: HTMLElement) {
    navigate(() => {
      editorTrigger.current = trigger
      setError('')
      setEditor(next)
    })
  }

  function submit(cmd: Command) {
    if (pending) {
      return
    }
    setPending(true)
    setError('')
    void send(cmd)
      .then(closeEditor)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : t(
                'providerActivity.attentionSettingsSaveError',
                'Check the required fields, account, scope and duplicate sources.'
              )
        )
      )
      .finally(() => setPending(false))
  }

  const saveAction = (action: Recipe, reset = false) =>
    submit({ type: 'action', action, project: scope, reset })

  function editAction(kind: 'review' | 'action', action: Recipe, trigger: HTMLElement) {
    openEditor({ kind, draft: action, initial: action }, trigger)
  }

  function editSource(source: Source, trigger: HTMLElement) {
    openEditor({ kind: 'source', draft: source, initial: source }, trigger)
  }

  function renderActionEditor(current: Extract<Editor, { draft: Recipe }>) {
    const globalAction = inherited.find((action) => action.id === current.draft.id)
    return (
      <InlineEditor key={current.draft.id}>
        <ActionSettings
          recipe={current.draft}
          reviewStep={current.kind === 'review'}
          projectReview={!!scope && current.draft.id === 'review'}
          pending={pending}
          globalAction={scope ? globalAction : undefined}
          onChange={(draft) => setEditor({ ...current, draft })}
          onSave={() => saveAction(current.draft)}
          onCancel={() => navigate(closeEditor)}
          reset={
            owns(current.initial)
              ? {
                  label: globalAction
                    ? scope
                      ? t('providerActivity.resetToGlobal', 'Reset to global')
                      : t('providerActivity.restoreDefault', 'Restore default')
                    : t('providerActivity.delete', 'Delete'),
                  run: () => navigate(() => saveAction(current.initial, true))
                }
              : undefined
          }
        />
      </InlineEditor>
    )
  }

  const globalLabel = t('providerActivity.global', 'Global')
  const editLabel = t('providerActivity.edit', 'Edit')

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          navigate(() => configure())
        }
      }}
    >
      <DialogContent
        surface="panel"
        busy={pending}
        showCloseButton
        size="wide-panel"
        onEscapeKeyDown={(event) => {
          if (editor) {
            event.preventDefault()
            navigate(closeEditor)
          }
        }}
      >
        <header className="shrink-0 space-y-1 border-b border-border px-6 py-4 pr-12">
          <DialogTitle size="panel">
            {t('providerActivity.attentionLabel', 'Attention ·')} {target.label}
          </DialogTitle>
          <DialogDescription size="compact">
            {t(
              'providerActivity.sourcesUseAccountsConnectedOnThisDesktop',
              'Sources use accounts connected on this desktop. Actions run in the selected workspace.'
            )}
          </DialogDescription>
        </header>
        {error && (
          <p role="alert" className="shrink-0 border-b px-6 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="@container/attention flex min-h-0 flex-col gap-4 scrollbar-sleek overflow-y-auto px-6 py-4 text-settings-detail">
          <SettingsScope
            scope={scope}
            pending={pending}
            onChange={(value) =>
              navigate(() => {
                editorTrigger.current = null
                closeEditor()
                setScope(value === 'global' ? '' : target.project)
              })
            }
          />

          <ReviewSetup
            scope={scope}
            review={review}
            ownReview={review && owns(review)}
            policy={policy}
            ownPolicy={ownPolicy}
            pending={pending}
            onEditReview={(action, trigger) => {
              if (editor?.kind === 'review') {
                navigate(closeEditor)
              } else {
                editAction('review', action, trigger)
              }
            }}
            onEditPolicy={(trigger) => {
              if (editor?.kind === 'policy') {
                navigate(closeEditor)
              } else {
                const initial = { ...policy, autoInitial: policy.autoInitial ?? false }
                openEditor({ kind: 'policy', draft: initial, initial }, trigger)
              }
            }}
            actionEditor={editor?.kind === 'review' ? renderActionEditor(editor) : undefined}
            policyEditor={
              editor?.kind === 'policy' ? (
                <InlineEditor>
                  <ReviewSettings
                    project={!!scope}
                    policy={editor.draft}
                    initial={editor.initial}
                    pending={pending}
                    onChange={(draft) => setEditor({ ...editor, draft })}
                    onSave={() => submit({ type: 'policy', project: scope, policy: editor.draft })}
                    onReset={
                      scope && ownPolicy
                        ? () => navigate(() => submit({ type: 'policy', project: scope }))
                        : undefined
                    }
                  />
                </InlineEditor>
              ) : undefined
            }
          />

          <SourceSettingsSection
            target={target}
            sources={sources}
            accounts={accounts}
            health={data.health}
            pending={pending}
            editSource={editSource}
            onRemove={(source) =>
              navigate(() => {
                void confirmRemoval({
                  title: t(
                    'providerActivity.removeThisSourceAndItsCachedActivity',
                    'Remove this source and its cached activity?'
                  ),
                  confirmLabel: t('providerActivity.remove', 'Remove'),
                  confirmVariant: 'destructive'
                }).then((confirmed) => {
                  if (confirmed) {
                    submit({ type: 'remove', id: source.id })
                  }
                })
              })
            }
            sourceEditor={
              editor?.kind === 'source' ? (
                <div className="px-3.5 pb-2.5">
                  <InlineEditor key={editor.draft.id}>
                    <fieldset disabled={pending} className="grid min-w-0 gap-2">
                      <SourceSettings
                        source={editor.draft}
                        accounts={accounts}
                        setSource={(draft) => setEditor({ ...editor, draft })}
                        onSave={(source) => submit({ type: 'save', source })}
                        onCancel={() => navigate(closeEditor)}
                      />
                    </fieldset>
                  </InlineEditor>
                </div>
              ) : undefined
            }
          />

          <section className={sectionClass}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
              <h2 className={headingClass}>
                {t('providerActivity.quickActions', 'Quick actions')}
                {!scope && ` · ${globalLabel}`}
              </h2>
              <Button
                variant="outline"
                size="toolbar"
                disabled={pending}
                onClick={(event) =>
                  editAction(
                    'action',
                    {
                      id: createNonSecureContextUuid(),
                      label: '',
                      reason: 'All',
                      agent: 'codex',
                      prompt: '',
                      disabled: false
                    },
                    event.currentTarget
                  )
                }
              >
                {t('providerActivity.addAction', 'Add action')}
              </Button>
            </div>
            {recipes.map((action) => {
              const own = owns(action)
              const expanded = editor?.kind === 'action' && editor.draft.id === action.id
              return (
                <div key={action.id} className="border-t border-border px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-[1_1_8rem]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="min-w-0 truncate">{action.label}</span>
                        {scope && <SettingBadge own={own} />}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {action.reason}
                        {!startsSession(action) && ` · ${action.operation}`}
                        {action.disabled && ` ${t('providerActivity.off', '· Off')}`}
                      </div>
                    </div>
                    {startsSession(action) && (
                      <fieldset disabled={pending} className="min-w-0">
                        <Picker
                          compact
                          label={`${action.label} · ${t('providerActivity.agent', 'Agent')}`}
                          value={action.agent}
                          items={actionAgents(action.agent)}
                          itemLabel={structuredAgentLabel}
                          onChange={(agent) => navigate(() => saveAction({ ...action, agent }))}
                        />
                      </fieldset>
                    )}
                    <Button
                      size="toolbar"
                      variant="ghost"
                      disabled={pending}
                      aria-expanded={expanded}
                      onClick={(event) => editAction('action', action, event.currentTarget)}
                    >
                      {!own && scope ? t('providerActivity.override', 'Override') : editLabel}
                    </Button>
                    {scope && own && (
                      <Button
                        size="toolbar"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => navigate(() => saveAction(action, true))}
                      >
                        {inherited.some((item) => item.id === action.id)
                          ? t('providerActivity.reset', 'Reset')
                          : t('providerActivity.delete', 'Delete')}
                      </Button>
                    )}
                  </div>
                  {expanded && renderActionEditor(editor)}
                </div>
              )
            })}
            {editor?.kind === 'action' && !recipes.some((item) => item.id === editor.draft.id) && (
              <div className="px-3.5 pb-2.5">{renderActionEditor(editor)}</div>
            )}
          </section>
        </div>
      </DialogContent>

      <DiscardSettingsDialog
        open={discard !== undefined}
        onKeep={() => setDiscard(undefined)}
        onDiscard={() => discard?.()}
      />
    </Dialog>
  )
}
