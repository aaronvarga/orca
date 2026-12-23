import { useState } from 'react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { CommandCenterTriageInbox } from './CommandCenterTriageInbox'
import { sessions } from './command-center-view-preview-fixtures'

function Preview() {
  const [updated, setUpdated] = useState(false)
  const [finished, setFinished] = useState(false)
  return (
    <>
      <button onClick={() => setUpdated(true)}>New attention request</button>
      <button onClick={() => setFinished(true)}>Finish selected session</button>
      <CommandCenterTriageInbox
        sessions={[
          {
            ...sessions[0],
            activity: { count: 1, unread: false, state: updated ? 'permission' : 'working' }
          },
          {
            ...sessions[4],
            activity: { count: 1, unread: false, state: finished ? 'done' : 'working' }
          }
        ]}
        height={300}
        availableWidth={900}
        savedWidth={460}
        detail="standard"
        groupByProject={false}
        onGroupChange={() => {}}
        onWidthChange={() => {}}
        onDetailChange={() => {}}
        renderTile={(session) => <div data-preview-session={session.id}>{session.lastMessage}</div>}
      />
    </>
  )
}

export const stableSelection = defineFixture({
  width: 900,
  render: () => <Preview />,
  interact: async (frame) => {
    const initial = frame
      .querySelector('[data-preview-session]')
      ?.getAttribute('data-preview-session')
    const button = (label: string) =>
      [...frame.querySelectorAll('button')].find((item) => item.textContent === label)
    button('New attention request')?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (
      !initial ||
      frame.querySelector('[data-preview-session]')?.getAttribute('data-preview-session') !==
        initial
    ) {
      throw new Error('A new attention request must retain the initially selected session')
    }
    frame.querySelector<HTMLButtonElement>('[aria-label="Running, 1"]')?.click()
    button('Finish selected session')?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (
      frame.querySelector('[data-preview-session]')?.getAttribute('data-preview-session') !==
      initial
    ) {
      throw new Error('A status change must retain the session even when its row is filtered out')
    }
    frame.querySelector<HTMLButtonElement>('[aria-label="Needs you, 1"]')?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (
      frame.querySelector('[data-preview-session]')?.getAttribute('data-preview-session') !==
      sessions[0].id
    ) {
      throw new Error('An explicit filter change must select a matching session')
    }
  }
})
