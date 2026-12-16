import { getIntlLocale } from '../../../i18n/i18n'
import { useEffect, useState } from 'react'
import { ArchiveRestore, Download, History, Upload } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import {
  sections,
  type BackupRequest,
  type BackupResult,
  type Section
} from '../../../../../shared/settings/backup'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Checkbox } from '../../ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '../../ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { getBackupSearchEntry } from './general-support-search'

export function BackupSettings() {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const api = window.api?.settings?.backup
  if (!api) {
    return null
  }
  const entry = getBackupSearchEntry()
  return (
    <SearchableSetting {...entry}>
      <SettingsGroup title={entry.title} description={entry.description}>
        <Button variant="outline" onClick={() => setOpen(true)}>
          <ArchiveRestore />
          {t('backup.manage', 'Manage backups')}
        </Button>
      </SettingsGroup>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <BackupDialog api={api} />}
      </Dialog>
    </SearchableSetting>
  )
}

function BackupDialog({ api }: { api: (req: BackupRequest) => Promise<BackupResult> }) {
  const t = useTranslate()
  const [data, setData] = useState<BackupResult>()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mode, setMode] = useState<'export' | 'preview' | 'history'>('export')
  const [hours, setHours] = useState(0)
  const [keep, setKeep] = useState(7)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<Section[]>([])
  const preview = data?.preview
  const labels = {
    appearance: t('backup.appearance', 'Appearance, fonts and Report View'),
    preferences: t('backup.preferences', 'Workspace, editor and terminal preferences'),
    agents: t('backup.agents', 'Agents, models, custom prompts and quick commands'),
    notifications: t('backup.notifications', 'Notifications'),
    shortcuts: t('backup.shortcuts', 'Keyboard shortcuts for all profiles'),
    projects: t('backup.projects', 'Registered projects and folders'),
    attention: t('backup.attention', 'Replace Attention sources, actions and review settings'),
    automations: t('backup.automations', 'Scheduled automations · restored paused')
  }
  const loadError = t('backup.loadError', 'Could not load backup settings.')
  useEffect(() => {
    void api({ type: 'status' })
      .then((result) => {
        setData(result)
        setHours(result.hours)
        setKeep(result.keep)
      })
      .catch(() => setMessage(loadError))
  }, [api, loadError])
  function clear() {
    setSelected([])
    setPassword('')
    setConfirm('')
    setMessage('')
    setData((d) => d && { ...d, preview: undefined, saved: undefined, skipped: undefined })
  }
  async function run(req: BackupRequest) {
    setBusy(true)
    setMessage('')
    try {
      const result = await api(req)
      clear()
      setData(result)
      if (result.restored) {
        setMessage(
          t(
            'backup.restored',
            'Restored. Reopen affected projects to refresh them. Recovery copy saved as {{file}}.',
            { file: result.saved }
          )
        )
      } else if (result.saved) {
        setMessage(t('backup.exported', 'Exported {{file}}.', { file: result.saved }))
      } else if (req.type === 'schedule') {
        setMessage(t('backup.scheduled', 'Automatic backup settings saved.'))
      }
    } catch (error) {
      if (req.type === 'restore') {
        const recovery =
          error instanceof Error && error.message.match(/recovery-[\dTZ-]+\.orca-backup/)?.[0]
        setMessage(
          recovery
            ? t(
                'backup.partial',
                'Restore stopped. Some changes may have applied. Check local recovery copy {{file}}.',
                { file: recovery }
              )
            : t(
                'backup.stale',
                'Restore stopped. Preview again and check that secure storage is available.'
              )
        )
        setData(await api({ type: 'status' }).catch(() => undefined))
      } else {
        setMessage(
          req.type === 'preview'
            ? t('backup.invalid', 'Could not open this backup. Check the password and file format.')
            : t(
                'backup.failed',
                'Backup unavailable. Check file access, available space and system secure storage.'
              )
        )
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <DialogContent scrollable className="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{t('backup.title', 'Backup & Restore')}</DialogTitle>
        <DialogDescription>
          {t(
            'backup.help',
            'Settings for this desktop profile. Includes prompts and project paths. Excludes sign-in credentials, chats, running sessions and repository files.'
          )}
        </DialogDescription>
      </DialogHeader>
      {message && (
        <p role="status" className="break-words text-sm">
          {message}
        </p>
      )}
      {data?.error && (
        <p className="text-sm text-destructive">
          {t(
            'backup.autoError',
            'The last automatic backup failed. Check secure storage and disk space.'
          )}
        </p>
      )}
      {data && (
        <fieldset disabled={busy} className="min-w-0 space-y-4 text-sm">
          {preview ? (
            <div className="space-y-3">
              <p className="font-medium">
                {t('backup.choose', 'Select changes from {{date}}', {
                  date: new Date(preview.created).toLocaleString(getIntlLocale())
                })}
              </p>
              {sections.map((part) => {
                const changes = preview.changes[part]
                return (
                  changes && (
                    <label
                      key={part}
                      className="flex cursor-pointer items-start gap-3 rounded-md border p-3"
                    >
                      <Checkbox
                        checked={selected.includes(part)}
                        onCheckedChange={(on) =>
                          setSelected((items) =>
                            on ? [...items, part] : items.filter((x) => x !== part)
                          )
                        }
                      />
                      <span className="min-w-0">
                        <span className="font-medium">{labels[part]}</span>
                        <span className="mt-1 block max-h-24 scrollbar-sleek overflow-auto break-words text-xs text-muted-foreground">
                          {changes.join(' · ')}
                        </span>
                      </span>
                    </label>
                  )
                )
              })}
              {!Object.keys(preview.changes).length && (
                <p>{t('backup.same', 'No matching settings differ.')}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {t(
                  'backup.warning',
                  'Only restore files you trust. Commands and review actions may run later. A local recovery copy is saved before changes. New automations are added paused and must be removed manually to undo.'
                )}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={clear}>
                  {t('backup.cancel', 'Cancel')}
                </Button>
                <Button
                  disabled={!selected.length || busy}
                  onClick={() => void run({ type: 'restore', token: preview.token, selected })}
                >
                  {t('backup.apply', 'Restore selected')}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {(['export', 'preview', 'history'] as const).map((key) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={key === mode ? 'default' : 'outline'}
                    aria-pressed={key === mode}
                    onClick={() => {
                      clear()
                      setMode(key)
                    }}
                  >
                    {key === 'export' ? (
                      <>
                        <Download />
                        {t('backup.export', 'Export')}
                      </>
                    ) : key === 'preview' ? (
                      <>
                        <Upload />
                        {t('backup.import', 'Import')}
                      </>
                    ) : (
                      <>
                        <History />
                        {t('backup.local', 'Local backups')}
                      </>
                    )}
                  </Button>
                ))}
              </div>
              {mode === 'history' ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      'backup.localHelp',
                      'Encrypted for this profile on this device. Use Export for a portable copy. The five latest recovery copies are kept separately.'
                    )}
                  </p>
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="grid gap-1">
                      {t('backup.frequency', 'Frequency')}
                      <Select
                        value={String(hours)}
                        onValueChange={(v) => setHours(Number(v))}
                        disabled={busy}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            [0, t('backup.off', 'Off')],
                            [1, t('backup.hourly', 'Hourly')],
                            [24, t('backup.daily', 'Daily')],
                            [168, t('backup.weekly', 'Weekly')]
                          ].map(([n, title]) => (
                            <SelectItem key={n} value={String(n)}>
                              {title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="grid gap-1">
                      {t('backup.keep', 'Keep (1–50)')}
                      <Input
                        className="w-24"
                        type="number"
                        value={keep || ''}
                        min={1}
                        max={50}
                        onChange={(e) => setKeep(Number(e.target.value))}
                      />
                    </label>
                    <Button
                      disabled={
                        !Number.isInteger(keep) ||
                        keep < 1 ||
                        keep > 50 ||
                        busy ||
                        (hours === data.hours && keep === data.keep)
                      }
                      onClick={() => void run({ type: 'schedule', hours, keep })}
                    >
                      {t('backup.save', 'Save schedule')}
                    </Button>
                  </div>
                  <p className="break-all text-xs text-muted-foreground">{data.folder}</p>
                  {!data.files.length && <p>{t('backup.empty', 'No local backups yet.')}</p>}
                  <div className="max-h-56 divide-y scrollbar-sleek overflow-auto">
                    {data.files.map((file) => (
                      <div className="flex items-center justify-between gap-2 py-2" key={file}>
                        <span className="break-all font-mono text-xs">{file}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void run({ type: 'local', file })}
                        >
                          {t('backup.preview', 'Preview')}
                        </Button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <label className="block space-y-1">
                    {t('backup.password', 'Backup password')}
                    <Input
                      type="password"
                      autoComplete={mode === 'export' ? 'new-password' : 'current-password'}
                      maxLength={1024}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  {mode === 'export' && (
                    <>
                      <label className="block space-y-1">
                        {t('backup.confirm', 'Confirm password')}
                        <Input
                          type="password"
                          autoComplete="new-password"
                          maxLength={1024}
                          value={confirm}
                          onChange={(e) => setConfirm(e.target.value)}
                        />
                      </label>
                      <p className="text-xs text-muted-foreground">
                        {t(
                          'backup.passwordHelp',
                          'Use at least 10 characters. Keep the password separately. Orca cannot recover it.'
                        )}
                      </p>
                    </>
                  )}
                  <Button
                    disabled={
                      busy ||
                      !password ||
                      (mode === 'export' && (password.length < 10 || confirm !== password))
                    }
                    onClick={() => void run({ type: mode, password })}
                  >
                    {mode === 'export'
                      ? t('backup.download', 'Save encrypted backup')
                      : t('backup.open', 'Choose backup and preview')}
                  </Button>
                </>
              )}
            </>
          )}
          {Boolean((preview?.skipped ?? data.skipped)?.length) && (
            <p className="break-words text-xs text-muted-foreground">
              {t(
                'backup.skipped',
                'Skipped unmatched projects or unsupported automations. {{names}}',
                { names: (preview?.skipped ?? data.skipped)?.join(' · ') }
              )}
            </p>
          )}
        </fieldset>
      )}
    </DialogContent>
  )
}
