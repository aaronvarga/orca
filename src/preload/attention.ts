import { ipcRenderer, type IpcRendererEvent } from 'electron'
import type { AttentionApi, Snapshot } from '../shared/attention/model'
export const attention: AttentionApi = {
  snapshot: () => ipcRenderer.invoke('attention:snapshot'),
  accounts: () => ipcRenderer.invoke('attention:accounts'),
  command: (cmd) => ipcRenderer.invoke('attention:command', cmd),
  sound: (fn) => {
    const listener = (_event: IpcRendererEvent, id: string, volume: number) => fn(id, volume)
    ipcRenderer.on('attention:sound', listener)
    return () => ipcRenderer.removeListener('attention:sound', listener)
  },
  subscribe: (fn) => {
    const listener = (_event: IpcRendererEvent, data: Snapshot, open?: string) => fn(data, open)
    ipcRenderer.on('attention:updated', listener)
    return () => ipcRenderer.removeListener('attention:updated', listener)
  }
}
