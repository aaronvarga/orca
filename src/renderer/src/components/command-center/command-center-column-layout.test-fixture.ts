export async function checkCollapsedDocking(frame: HTMLElement): Promise<void> {
  const tiles = () =>
    [...frame.querySelectorAll<HTMLElement>('section[aria-label] > header')].map(
      (header) => header.parentElement!
    )
  const labels = () => tiles().map((tile) => tile.getAttribute('aria-label'))
  const original = labels()
  tiles()[2].querySelector<HTMLButtonElement>('[aria-label="Collapse terminal"]')!.click()
  await new Promise(requestAnimationFrame)
  const docked = tiles()
  if (
    labels().join('|') !== [original[2], ...original.slice(0, 2)].join('|') ||
    docked[0].getBoundingClientRect().left >= docked[1].getBoundingClientRect().left
  ) {
    throw new Error('A collapsed column must dock on the left without reordering expanded columns')
  }
  docked[0].querySelector<HTMLButtonElement>('[aria-label="Expand terminal"]')!.click()
  await new Promise(requestAnimationFrame)
  if (labels().join('|') !== original.join('|')) {
    throw new Error('Expanding a docked column must restore its original position')
  }
  tiles()[2].querySelector<HTMLButtonElement>('[aria-label="Collapse terminal"]')!.click()
  await new Promise(requestAnimationFrame)
}
