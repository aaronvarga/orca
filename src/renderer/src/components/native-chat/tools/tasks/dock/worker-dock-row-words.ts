import type { WorkerDockRowView } from './WorkerDockRow'

/** What a row and the pill call the worker: its question while it waits on you, else its title. */
export function workerDockRowTitle(row: WorkerDockRowView): string {
  return (row.state === 'needs-you' && row.question?.trim()) || row.title || row.name
}
