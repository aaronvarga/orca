import { ReviewSettings } from './ReviewSettings'
import { useTranslate } from '@/i18n/use-translate'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Switch } from '../ui/switch'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '../ui/select'
import {
  actions,
  reasons,
  operations,
  type AttentionApi,
  type Source,
  type Recipe,
  type Command
} from '../../../../shared/attention/model'
import { desktopAttention, configure, useAttention, send, failed, type Target } from './state'
import { Picker } from './Picker'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'

const actionAgents = (agent: Recipe['agent']) => [
  ...new Set([agent, 'codex', 'claude', 'gemini'] as const)
]

export function Settings({ target }: { target: Target }) {
  const t = useTranslate()
  const data = useAttention((s) => s.data)
  const [accounts, setAccounts] = useState<Awaited<ReturnType<AttentionApi['accounts']>>>([])
  const [scope, setScope] = useState(target.project)
  const [source, setSource] = useState<Source>()
  const [recipe, setRecipe] = useState<Recipe>()
  const [error, setError] = useState('')
  useEffect(() => {
    void desktopAttention()!.accounts().then(setAccounts).catch(failed)
  }, [])
  const sources = data.sources.filter((s) => s.project === target.project)
  function submit(cmd: Command) {
    setError('')
    void send(cmd)
      .then(() => {
        setSource(undefined)
        setRecipe(undefined)
      })
      .catch(() => setError('Check the required fields, account, scope and duplicate sources.'))
  }
  const saveAction = (action: Recipe, reset = false) =>
    submit({ type: 'action', action, project: scope, reset })
  const add = () =>
    setSource({
      ...target,
      id: createNonSecureContextUuid(),
      provider: 'GitHub',
      account: accounts.find((a) => a.provider === 'GitHub')?.id ?? '',
      scope: '',
      prs: true,
      approvals: true,
      enabled: true,
      pipeline: '',
      stage: '',
      result: 'failure'
    })
  return (
    <Dialog open onOpenChange={() => configure()}>
      <DialogContent size="form" showCloseButton>
        <DialogTitle>
          {t('providerActivity.attentionLabel', 'Attention ·')} {target.label}
        </DialogTitle>
        <DialogDescription>
          {t(
            'providerActivity.sourcesUseAccountsConnectedOnThisDesktop',
            'Sources use accounts connected on this desktop. Actions run in the selected workspace.'
          )}
        </DialogDescription>
        <div className="flex max-h-[65vh] flex-col gap-3 scrollbar-sleek overflow-y-auto px-1 text-sm">
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          {source ? (
            <>
              <Picker
                label={t('providerActivity.provider', 'Provider')}
                items={['GitHub', 'Azure DevOps'] as const}
                value={source.provider}
                onChange={(provider) =>
                  setSource({
                    ...source,
                    provider,
                    account: accounts.find((a) => a.provider === provider)?.id ?? '',
                    scope: '',
                    pipeline: ''
                  })
                }
              />
              <Select
                value={source.account}
                onValueChange={(account) => setSource({ ...source, account })}
              >
                <SelectTrigger aria-label={t('providerActivity.account', 'Account')}>
                  <SelectValue
                    placeholder={t('providerActivity.selectAccount', 'Select account')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {accounts
                    .filter((a) => a.provider === source.provider)
                    .map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {!accounts.some((a) => a.provider === source.provider) && (
                <p className="text-xs text-muted-foreground">
                  {source.provider === 'GitHub'
                    ? t(
                        'providerActivity.signInToGithubComWithGithub',
                        'Sign in to github.com with GitHub CLI.'
                      )
                    : t(
                        'providerActivity.connectAzureDevopsInTasksSettings',
                        'Connect Azure DevOps in Tasks settings.'
                      )}{' '}
                  {t('providerActivity.reopenThisDialogToReload', 'Reopen this dialog to reload.')}
                </p>
              )}
              <label>
                {source.provider === 'GitHub'
                  ? t('providerActivity.repositoryOwnerRepo', 'Repository · owner/repo')
                  : t(
                      'providerActivity.projectOrProjectRepository',
                      'Project or Project/Repository'
                    )}
                <Input
                  value={source.scope}
                  onChange={(e) => setSource({ ...source, scope: e.target.value })}
                />
              </label>
              {(['prs', 'approvals', 'enabled'] as const).map((k) => (
                <label key={k} className="flex items-center justify-between">
                  {
                    {
                      prs: 'Review requests and my PRs',
                      approvals: 'Deployment and pipeline approvals',
                      enabled: 'Enabled'
                    }[k]
                  }
                  <Switch
                    checked={source[k]}
                    onCheckedChange={(v) => setSource({ ...source, [k]: v })}
                  />
                </label>
              ))}
              <label>
                {t('providerActivity.watchAPipelineOptional', 'Watch a pipeline (optional)')}
                <Input
                  placeholder={
                    source.provider === 'GitHub'
                      ? t('providerActivity.workflowFilenameOrId', 'Workflow filename or ID')
                      : t('providerActivity.buildDefinitionId', 'Build definition ID')
                  }
                  value={source.pipeline}
                  onChange={(e) => setSource({ ...source, pipeline: e.target.value })}
                />
              </label>
              {source.pipeline && (
                <>
                  <Input
                    aria-label={t('providerActivity.stageOrJob', 'Stage or job')}
                    placeholder={t(
                      'providerActivity.exactStageOrJobNameOptional',
                      'Exact stage or job name (optional)'
                    )}
                    value={source.stage}
                    onChange={(e) => setSource({ ...source, stage: e.target.value })}
                  />
                  <Picker
                    label={t('providerActivity.result', 'Result')}
                    items={['failure', 'success', 'any'] as const}
                    value={source.result}
                    onChange={(result) => setSource({ ...source, result })}
                  />
                </>
              )}
              <div className="flex gap-2">
                <Button
                  disabled={!source.scope || !source.account}
                  onClick={() => submit({ type: 'save', source })}
                >
                  {t('providerActivity.saveAndCheckAccess', 'Save and check access')}
                </Button>
                <Button variant="ghost" onClick={() => setSource(undefined)}>
                  {t('providerActivity.cancel', 'Cancel')}
                </Button>
              </div>
            </>
          ) : recipe ? (
            <>
              <label>
                {t('providerActivity.actionName', 'Action name')}
                <Input
                  value={recipe.label}
                  onChange={(e) => setRecipe({ ...recipe, label: e.target.value })}
                />
              </label>
              <Picker
                label={t('providerActivity.reason', 'Reason')}
                items={['All', ...reasons] as const}
                value={recipe.reason}
                onChange={(reason) => setRecipe({ ...recipe, reason })}
              />
              <Picker
                label={t('providerActivity.actionType', 'Action type')}
                items={operations}
                value={recipe.operation ?? 'Start session'}
                onChange={(operation) => setRecipe({ ...recipe, operation })}
              />
              {(!recipe.operation || recipe.operation === 'Start session') && (
                <>
                  <Picker
                    label={t('providerActivity.agent', 'Agent')}
                    items={actionAgents(recipe.agent)}
                    itemLabel={structuredAgentLabel}
                    value={recipe.agent}
                    onChange={(agent) => setRecipe({ ...recipe, agent })}
                  />
                  <label>
                    {t('providerActivity.promptOrSkillInvocation', 'Prompt or skill invocation')}
                    <Textarea
                      rows={5}
                      value={recipe.prompt}
                      onChange={(e) => setRecipe({ ...recipe, prompt: e.target.value })}
                    />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      'providerActivity.contextIsAttachedAutomaticallyUse',
                      'Context is attached automatically. Use'
                    )}{' '}
                    {t(
                      'providerActivity.urlRepoTitleHeadBase',
                      '{url}, {repo}, {title}, {head}, {base}'
                    )}{' '}
                    {t(
                      'providerActivity.inThePromptNormalAgentPermissionsApply',
                      'in the prompt. Normal agent permissions apply.'
                    )}
                  </p>
                </>
              )}
              <label className="flex items-center justify-between">
                {t('providerActivity.enabled', 'Enabled')}
                <Switch
                  checked={!recipe.disabled}
                  onCheckedChange={(v) => setRecipe({ ...recipe, disabled: !v })}
                />
              </label>
              <div className="flex gap-2">
                <Button onClick={() => saveAction(recipe)}>
                  {t('providerActivity.saveAction', 'Save action')}
                </Button>
                <Button variant="ghost" onClick={() => setRecipe(undefined)}>
                  {t('providerActivity.cancel', 'Cancel')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <strong>{t('providerActivity.projectSources', 'Project sources')}</strong>
                <Button variant="outline" size="sm" onClick={add}>
                  {t('providerActivity.addSource', 'Add source')}
                </Button>
              </div>
              {sources.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{s.scope}</div>
                    <div className="text-xs text-muted-foreground">
                      {s.provider} ·{' '}
                      {s.enabled
                        ? (data.health[s.id]?.error ??
                          (data.health[s.id]?.last
                            ? t('providerActivity.connected', 'Connected')
                            : t('providerActivity.checking', 'Checking…')))
                        : t('providerActivity.paused', 'Paused')}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSource(s)}>
                    {t('providerActivity.edit', 'Edit')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (
                        window.confirm(
                          t(
                            'providerActivity.removeThisSourceAndItsCachedActivity',
                            'Remove this source and its cached activity?'
                          )
                        )
                      ) {
                        submit({ type: 'remove', id: s.id })
                      }
                    }}
                  >
                    {t('providerActivity.remove', 'Remove')}
                  </Button>
                </div>
              ))}
              <div className="flex items-center justify-between border-t pt-3">
                <strong>{t('providerActivity.quickActions', 'Quick actions')}</strong>
                <Picker
                  label={t('providerActivity.actionScope', 'Action scope')}
                  value={scope ? 'This project' : 'Global'}
                  items={['This project', 'Global']}
                  onChange={(v) => setScope(v === 'Global' ? '' : target.project)}
                />
              </div>
              <ReviewSettings key={scope} scope={scope} data={data} />
              {actions(data, scope).map((a) => {
                const own = data.recipes.some((r) => r.project === scope && r.action.id === a.id)
                const startsSession = !a.operation || a.operation === 'Start session'
                return (
                  <div className="flex items-center gap-2" key={a.id}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{a.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {a.reason}
                        {!startsSession && ` · ${a.operation}`}
                        {!own && scope ? ` ${t('providerActivity.inherited', '· Inherited')}` : ''}
                        {a.disabled ? ` ${t('providerActivity.off', '· Off')}` : ''}
                      </div>
                    </div>
                    {startsSession && (
                      <Picker
                        compact
                        label={`${a.label} · ${t('providerActivity.agent', 'Agent')}`}
                        value={a.agent}
                        items={actionAgents(a.agent)}
                        itemLabel={structuredAgentLabel}
                        onChange={(agent) => saveAction({ ...a, agent })}
                      />
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setRecipe(a)}>
                      {!own && scope
                        ? t('providerActivity.override', 'Override')
                        : t('providerActivity.edit', 'Edit')}
                    </Button>
                    {own && (
                      <Button size="sm" variant="ghost" onClick={() => saveAction(a, true)}>
                        {actions(
                          { ...data, recipes: data.recipes.filter((r) => r.project !== scope) },
                          scope
                        ).some((x) => x.id === a.id)
                          ? t('providerActivity.reset', 'Reset')
                          : t('providerActivity.delete', 'Delete')}
                      </Button>
                    )}
                  </div>
                )
              })}
              <Button
                variant="outline"
                onClick={() =>
                  setRecipe({
                    id: createNonSecureContextUuid(),
                    label: '',
                    reason: 'All',
                    agent: 'codex',
                    prompt: '',
                    disabled: false
                  })
                }
              >
                {t('providerActivity.addAction', 'Add action')}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
