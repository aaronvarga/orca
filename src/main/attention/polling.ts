import { policyFor, type Source, type Snapshot } from '../../shared/attention/model'

export function createAttentionPolling(read: () => Snapshot, refresh: () => Promise<void>) {
  const polled = new Map<string, number>()
  const failures = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const nextPoll = (source: Source) =>
    (polled.get(source.id) ?? 0) +
    policyFor(read(), source.project).poll *
      60_000 *
      Math.min(8, 2 ** (failures.get(source.id) ?? 0))
  const arm = () => {
    clearTimeout(timer)
    timer = undefined
    const snapshot = read()
    const enabled = snapshot.sources.filter((source) => source.enabled)
    if (enabled.length === 0 || snapshot.busy) {
      return
    }
    const delay = Math.max(0, Math.min(...enabled.map(nextPoll)) - Date.now())
    timer = setTimeout(() => {
      void refresh().catch(() => console.warn('Attention refresh failed'))
    }, delay).unref()
  }
  return {
    due: (source: Source) => source.enabled && nextPoll(source) <= Date.now(),
    started: (source: Source) => {
      polled.set(source.id, Date.now())
    },
    finished: (source: Source, failed: boolean) => {
      failures.set(source.id, failed ? (failures.get(source.id) ?? 0) + 1 : 0)
    },
    arm
  }
}
