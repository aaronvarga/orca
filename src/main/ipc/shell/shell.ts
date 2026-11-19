import { registerLocalTranscriberHandlers } from './local-transcriber-handlers'
import {
  getProjectSymbolCatalog,
  renderProjectSymbols
} from '../../repository-icons/project-symbol-catalog'
import { readRepoIconImage, REPO_ICON_FILE_EXTENSIONS } from './repo-icon-image'
import { registerShellScreenshotHandler } from './shell-screenshot'
import { translateMain } from '../../i18n/main-i18n'
import { BrowserWindow, ipcMain, shell } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import { showSingleFlightOpenDialog } from '../dialogs/single-flight-open-dialog'
import { posix, win32 } from 'node:path'
import type {
  ShellOpenExternalEditorRequest,
  ShellOpenExternalEditorResult,
  ShellOpenFileResult,
  ShellOpenLocalPathResult
} from '../../../shared/shell/opening/shell-open-types'
import type { RuntimeFileOpenPosition } from '../../../shared/file-access/runtime-editor-file-open'
import type { RepoIconPickResult } from '../../../shared/repository/appearance/repo-icon-pick-failure-copy'
import type { RuntimeStore } from '../../runtime/construction/runtime-store-contract'
import type { Store } from '../../persistence/loading-store/store'
import {
  launchExternalEditor,
  resolveExternalEditorLaunchSpec
} from '../../external-editors/external-editor-launch'
import { resolveRemoteSshEditorLaunchSpec } from '../../external-editors/remote-ssh-editor-launch'
import { resolveOpenInEditorCommand } from '../../external-editors/open-in-editor-command'
import {
  openInDefaultCodeEditor,
  openPathInDefaultApp
} from '../../external-editors/default-app-location-open'
import { registerForwardedUrlOpenHandler } from './forwarded-url-open-handler'
import { toSshExecutionHostId } from '../../../shared/execution-host/execution-host'
import {
  isEditorSshHostForOwner,
  listAppRuntimeEnvironments,
  type ListRuntimeEnvironments
} from './shell-editor-ssh-host'
import { localFileUriPath, resolveOwnedPathTarget } from './shell-owned-path-target'
import { inspectLinkedFile } from './linked-file-inspection'
import { registerShellPathExistenceHandlers } from './shell-path-existence-handlers'
import { registerShellUncConfirmationHandler } from './shell-unc-confirmation-handler'

async function openInFileManager(
  store: ShellHandlerStore,
  pathValue: string,
  ownerHostId: unknown
): Promise<ShellOpenLocalPathResult> {
  const target = await resolveOwnedPathTarget(pathValue, ownerHostId, store)
  if (!target.ok) {
    return target
  }
  try {
    shell.showItemInFolder(target.path)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'launch-failed' }
  }
}

type ShellHandlerStore = Pick<Store, 'getSshTarget' | 'getSettings'> &
  Omit<RuntimeStore, 'getSettings'>

async function openInExternalEditor(
  store: ShellHandlerStore,
  request: ShellOpenExternalEditorRequest,
  listRuntimeEnvironments: ListRuntimeEnvironments
): Promise<ShellOpenExternalEditorResult> {
  const command = resolveOpenInEditorCommand(request, store.getSettings().openInApplications)
  if (command === null) {
    return { ok: false, reason: 'launch-failed' }
  }
  const connectionId = request.connectionId?.trim()
  if (connectionId) {
    const sshTarget = store.getSshTarget(connectionId)
    if (!sshTarget) {
      return request.ownerHostId === toSshExecutionHostId(connectionId)
        ? { ok: false, reason: 'ssh-target-not-found' }
        : { ok: false, reason: 'remote-runtime-unsupported' }
    }
    if (!(await isEditorSshHostForOwner(sshTarget, request.ownerHostId, listRuntimeEnvironments))) {
      return { ok: false, reason: 'remote-runtime-unsupported' }
    }
    if (sshTarget.owner?.type === 'on-demand-runtime') {
      return { ok: false, reason: 'remote-runtime-unsupported' }
    }
    if (!posix.isAbsolute(request.path) && !win32.isAbsolute(request.path)) {
      return { ok: false, reason: 'not-absolute' }
    }
    const remoteLaunch = resolveRemoteSshEditorLaunchSpec(command, request.path, sshTarget)
    if (!remoteLaunch.ok) {
      return remoteLaunch
    }
    try {
      await launchExternalEditor(remoteLaunch.launchSpec)
      return { ok: true }
    } catch {
      return { ok: false, reason: 'launch-failed' }
    }
  }

  const target = await resolveOwnedPathTarget(request.path, request.ownerHostId, store)
  if (!target.ok) {
    return target
  }
  try {
    // VS Code and Cursor derive --remote wsl+<distro> from UNC paths.
    await launchExternalEditor(resolveExternalEditorLaunchSpec(command, target.path))
    return { ok: true }
  } catch {
    return { ok: false, reason: 'launch-failed' }
  }
}

/**
 * Open a linked file with the OS default app unless that would run it. Launchable binaries and
 * bundles are revealed; launchable text (scripts) opens only in a known editor and is
 * otherwise revealed, or with `textInEditor` left to the caller to show in Orca. Main decides; the
 * renderer only learns the outcome.
 */
async function openWithSystemDefault(
  store: ShellHandlerStore,
  pathValue: string,
  ownerHostId: unknown,
  textInEditor: boolean,
  location?: RuntimeFileOpenPosition
): Promise<ShellOpenFileResult> {
  // Why owned resolution: a WSL host's file opens in place through its `\\wsl.localhost` share (D5).
  const target = await resolveOwnedPathTarget(pathValue, ownerHostId, store)
  if (!target.ok) {
    return 'failed'
  }
  try {
    const action = await inspectLinkedFile(target.path)
    if (action === 'view-as-text') {
      if (textInEditor) {
        return 'open-in-editor'
      }
      if (await openInDefaultCodeEditor(target.path, location)) {
        return 'opened'
      }
    }
    if (action !== 'open') {
      shell.showItemInFolder(target.path)
      return 'revealed'
    }
    const errorMessage = await openPathInDefaultApp(target.path, location)
    return errorMessage.length === 0 ? 'opened' : 'failed'
  } catch {
    return 'failed'
  }
}

export function registerShellHandlers(
  store: ShellHandlerStore,
  listRuntimeEnvironments: ListRuntimeEnvironments = listAppRuntimeEnvironments,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  registerShellScreenshotHandler(ipc)
  ipc.handle('shell:getProjectSymbolCatalog', () => getProjectSymbolCatalog())
  ipc.handle('shell:renderProjectSymbols', (_event, names: unknown) =>
    renderProjectSymbols(names)
  )
  ipc.handle(
    'shell:openPath',
    async (_event, path: string, ownerHostId: unknown): Promise<void> => {
      // Preserve the legacy fire-and-forget contract while applying the common path validation.
      void (await openInFileManager(store, path, ownerHostId))
    }
  )

  ipc.handle(
    'shell:openInFileManager',
    (_event, path: string, ownerHostId: unknown): Promise<ShellOpenLocalPathResult> =>
      openInFileManager(store, path, ownerHostId)
  )

  ipc.handle(
    'shell:openInExternalEditor',
    (_event, request: ShellOpenExternalEditorRequest): Promise<ShellOpenExternalEditorResult> =>
      openInExternalEditor(store, request, listRuntimeEnvironments)
  )

  registerForwardedUrlOpenHandler(ipc)

  ipc.handle('shell:openUrl', (_event, rawUrl: string) => {
    let parsed: URL
    try {
      parsed = new URL(rawUrl)
    } catch {
      return
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return
    }

    return shell.openExternal(parsed.toString())
  })

  ipc.handle(
    'shell:openFilePath',
    async (
      _event,
      filePath: string,
      ownerHostId: unknown,
      location?: RuntimeFileOpenPosition
    ): Promise<boolean> =>
      (await openWithSystemDefault(store, filePath, ownerHostId, false, location)) !== 'failed'
  )

  ipc.handle(
    'shell:openFileUri',
    async (_event, rawUri: string, ownerHostId: unknown): Promise<ShellOpenFileResult> => {
      const filePath = localFileUriPath(rawUri)
      // Callers of this channel show `open-in-editor` results in an Orca editor tab.
      return filePath === null
        ? 'failed'
        : openWithSystemDefault(store, filePath, ownerHostId, true)
    }
  )

  registerLocalTranscriberHandlers(ipc)
  registerShellPathExistenceHandlers(ipc, store)
  registerShellUncConfirmationHandler(store, ipc)

  ipc.handle(
    'shell:pickDirectory',
    async (event, args: { defaultPath?: string }): Promise<string | null> => {
      const result = await showSingleFlightOpenDialog(
        {
          defaultPath: args.defaultPath,
          // macOS creation-enabled pickers can create typed prefixes; this picker grants existing folders only.
          properties: ['openDirectory']
        },
        BrowserWindow.fromWebContents(event.sender)
      )
      return result.canceled ? null : (result.filePaths[0] ?? null)
    }
  )

  // Native dialogs avoid Electron prompt/file-input reliability issues.
  ipc.handle('shell:pickAttachment', async (event): Promise<string | null> => {
    const result = await showSingleFlightOpenDialog(
      { properties: ['openFile'] },
      BrowserWindow.fromWebContents(event.sender)
    )
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  // Keep single-file callers, including interpreter selection, on pickAttachment.
  ipc.handle('shell:pickAttachments', async (event): Promise<string[]> => {
    const result = await showSingleFlightOpenDialog(
      {
        properties: ['openFile', 'multiSelections']
      },
      BrowserWindow.fromWebContents(event.sender)
    )
    return result.canceled ? [] : result.filePaths
  })

  ipc.handle('shell:pickImage', async (event): Promise<string | null> => {
    const result = await showSingleFlightOpenDialog(
      {
        properties: ['openFile'],
        filters: [
          {
            name: translateMain('native.dialog.images', 'Images'),
            extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico']
          }
        ]
      },
      BrowserWindow.fromWebContents(event.sender)
    )
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0]
  })

  ipc.handle('shell:pickRepoIconImage', async (event): Promise<RepoIconPickResult> => {
    const result = await showSingleFlightOpenDialog(
      {
        properties: ['openFile'],
        filters: [
          {
            name: translateMain('native.dialog.repoIconImages', 'Repo icon images'),
            extensions: REPO_ICON_FILE_EXTENSIONS
          }
        ]
      },
      BrowserWindow.fromWebContents(event.sender)
    )
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    return readRepoIconImage(result.filePaths[0])
  })

  ipc.handle('shell:pickAudio', async (event): Promise<string | null> => {
    const result = await showSingleFlightOpenDialog(
      {
        properties: ['openFile'],
        filters: [
          {
            name: translateMain('native.dialog.audio', 'Audio'),
            extensions: ['ogg', 'mp3', 'wav', 'm4a', 'aac', 'flac']
          }
        ]
      },
      BrowserWindow.fromWebContents(event.sender)
    )
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0]
  })
}
