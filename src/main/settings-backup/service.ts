import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { app, dialog, ipcMain, powerMonitor, safeStorage } from 'electron'
import { join, basename } from 'node:path'
import { readFile, readdir, stat, unlink } from 'node:fs/promises'
import { randomBytes, randomUUID } from 'node:crypto'
import { isDeepStrictEqual as same } from 'node:util'
import { z } from 'zod'
import { sections, type BackupResult } from '../../shared/settings/backup'
import type { Store } from '../persistence/loading-store/store'
import { isFullTrustWindowSender } from '../window/app-window-registry'
import { getUserKeybindingsPath } from '../keybindings/keybinding-file'
import { limit, seal, unseal } from './archive'
import { apply, atomic, plan } from './restore'
import { capture, snapshot, type AttentionAccess, type Backup } from './snapshot'

const schedule = lazyZodSchema(() =>
  z.object({
    hours: z.union([z.literal(0), z.literal(1), z.literal(24), z.literal(168)]),
    keep: z.number().int().min(1).max(50)
  })
)

const filePattern = /^(auto|recovery)-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.orca-backup$/
const request = lazyZodSchema(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('status') }),
    schedule.extend({ type: z.literal('schedule') }),
    z.object({ type: z.literal('export'), password: z.string().min(10).max(1024) }),
    z.object({ type: z.literal('preview'), password: z.string().min(1).max(1024) }),
    z.object({ type: z.literal('local'), file: z.string().regex(filePattern) }),
    z.object({
      type: z.literal('restore'),
      token: z.uuid(),
      selected: z.array(z.enum(sections)).min(1).max(sections.length)
    })
  ])
)

const filters = [{ name: 'Orca settings', extensions: ['orca-backup'] }]
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')
function absent(e: unknown) {
  return e instanceof Error && 'code' in e && e.code === 'ENOENT'
}
async function read(path: string) {
  if ((await stat(path)).size > limit) {
    throw new Error('Backup too large')
  }
  return readFile(path, 'utf8')
}
export function registerBackups(store: Store, access: AttentionAccess) {
  const folder = join(store.getProfileStorageDirectory(), 'settings-backups')
  const preferences = join(folder, 'schedule.json')
  const secret = join(folder, 'key')
  const keys = getUserKeybindingsPath(app.getPath('home'))
  const take = () => capture(store, access, keys)
  let pending:
    | { token: string; owner: number; before: Backup; after: Backup; expires: number }
    | undefined
  let busy = false
  let error = false
  let timer: NodeJS.Timeout | undefined
  async function options() {
    try {
      return schedule.parse(JSON.parse(await read(preferences)))
    } catch (e) {
      if (absent(e)) {
        return { hours: 0, keep: 7 }
      }
      throw e
    }
  }
  async function files() {
    try {
      return (await readdir(folder))
        .filter((name) => filePattern.test(name))
        .sort()
        .toReversed()
    } catch (e) {
      if (absent(e)) {
        return []
      }
      throw e
    }
  }
  async function localKey() {
    if (
      !safeStorage.isEncryptionAvailable() ||
      (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
    ) {
      throw new Error('Secure storage unavailable')
    }
    try {
      return safeStorage.decryptString(await readFile(secret))
    } catch (e) {
      if (!absent(e) || (await files()).length) {
        throw e
      }
      const value = randomBytes(32).toString('base64')
      await atomic(secret, safeStorage.encryptString(value))
      return value
    }
  }
  async function prune(prefix: string, keep: number) {
    const old = (await files()).filter((f) => f.startsWith(prefix)).slice(keep)
    for (const file of old) {
      await unlink(join(folder, file))
    }
  }
  async function saveLocal(prefix: 'auto' | 'recovery', data: Backup, keep: number) {
    const name = `${prefix}-${stamp()}.orca-backup`
    const path = join(folder, name)
    const key = await localKey()
    await atomic(path, await seal(data, key))
    snapshot.parse(await unseal(await read(path), key))
    await prune(prefix, keep)
    return name
  }
  function arm(ms: number) {
    clearTimeout(timer)
    timer = setTimeout(() => void automatic(), ms)
    timer.unref()
  }
  async function automatic() {
    if (busy) {
      arm(60000)
      return
    }
    busy = true
    try {
      const { hours, keep } = await options()
      if (!hours) {
        return
      }
      const latest = (await files()).find((f) => f.startsWith('auto-'))
      const interval = hours * 3600000
      const remaining = latest
        ? (await stat(join(folder, latest))).mtimeMs + interval - Date.now()
        : 0
      if (remaining <= 0) {
        await saveLocal('auto', await take(), keep)
      }
      error = false
      arm(remaining > 0 ? Math.min(remaining, interval) : interval)
    } catch {
      error = true
      arm(300000)
    } finally {
      busy = false
    }
  }
  powerMonitor.on('resume', () => arm(10000))
  arm(30000)
  ipcMain.handle('settings:backup', async (event, input: unknown): Promise<BackupResult> => {
    if (!isFullTrustWindowSender(event.sender) || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Desktop only')
    }
    const cmd = request.parse(input)
    const status = async (): Promise<BackupResult> => ({
      ...(await options()),
      files: await files(),
      folder,
      error
    })
    if (cmd.type === 'status') {
      return status()
    }
    if (busy) {
      throw new Error('Backup in progress')
    }
    busy = true
    try {
      if (cmd.type === 'schedule') {
        if (cmd.hours) {
          await saveLocal('auto', await take(), cmd.keep)
        }
        await atomic(preferences, JSON.stringify(schedule.parse(cmd)))
        clearTimeout(timer)
        error = false
        if (cmd.hours) {
          arm(cmd.hours * 3600000)
        }
        return await status()
      }
      if (cmd.type === 'export') {
        const { filePath, canceled } = await dialog.showSaveDialog({
          defaultPath: `Orca-${stamp()}.orca-backup`,
          filters
        })
        if (canceled || !filePath) {
          return await status()
        }
        const data = await take()
        await atomic(filePath, await seal(data, cmd.password))
        return { ...(await status()), saved: basename(filePath), skipped: data.skipped }
      }
      if (cmd.type === 'restore') {
        const entry = pending
        if (
          !entry ||
          entry.owner !== event.sender.id ||
          entry.token !== cmd.token ||
          entry.expires < Date.now()
        ) {
          throw new Error('Preview expired')
        }
        pending = undefined
        const before = await take()
        if (!same({ ...before, created: '' }, { ...entry.before, created: '' })) {
          throw new Error('Settings changed')
        }
        const recovery = await saveLocal('recovery', before, 5)
        try {
          const latest = await take()
          if (!same({ ...latest, created: '' }, { ...before, created: '' })) {
            throw new Error('Settings changed')
          }
          await apply(store, access, keys, before, entry.after, cmd.selected)
        } catch {
          throw new Error(`Restore failed. Recovery copy: ${recovery}`)
        }
        return { ...(await status()), restored: true, saved: recovery }
      }
      let after: Backup
      if (cmd.type === 'local') {
        after = snapshot.parse(await unseal(await read(join(folder, cmd.file)), await localKey()))
      } else {
        const { filePaths, canceled } = await dialog.showOpenDialog({
          filters,
          properties: ['openFile']
        })
        if (canceled || !filePaths[0]) {
          return await status()
        }
        after = snapshot.parse(await unseal(await read(filePaths[0]), cmd.password))
      }
      const before = await take()
      const { changes, skipped } = plan(before, after)
      const token = randomUUID()
      pending = { token, owner: event.sender.id, before, after, expires: Date.now() + 600000 }
      return { ...(await status()), preview: { token, created: after.created, changes, skipped } }
    } finally {
      busy = false
    }
  })
}
