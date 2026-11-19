import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import { ipcMain } from 'electron'
import { prepareLocalTranscriberRecording } from '../../integrations/local-transcriber/local-transcriber'

export function registerLocalTranscriberHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle('shell:startTranscriberRecording', () => prepareLocalTranscriberRecording())
}
