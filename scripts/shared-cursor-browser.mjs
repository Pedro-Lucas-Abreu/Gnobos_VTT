import assert from 'node:assert/strict'

export async function sharedCursorSmoke(page, { waitFor, mouse, key }) {
  const shown = () => getComputedStyle(document.querySelector('.shared-cursor')).display !== 'none'
  const hidden = () => getComputedStyle(document.querySelector('.shared-cursor')).display === 'none'
  const changedShape = (previous) => document.querySelector('.shared-cursor-shape').getAttribute('d') !== previous
  const shape = () => document.querySelector('.shared-cursor-shape').getAttribute('d')
  const press = async (letter) => {
    const upper = letter.toUpperCase()
    await key(page, letter, `Key${upper}`, upper.charCodeAt(0))
    await key(page, letter, `Key${upper}`, upper.charCodeAt(0), 'keyUp')
  }
  const screenshot = (x, y) => page.send('Page.captureScreenshot', {
    format: 'png', clip: { x: x - 12, y: y - 12, width: 24, height: 24, scale: 1 },
  })
  const area = await page.evaluate(() => document.querySelector('.live-surface').getBoundingClientRect().toJSON())
  const x = Math.round(area.x + area.width * .63)
  const y = Math.round(area.y + area.height * .55)
  await press('p')
  await mouse(page, 'mouseMoved', 2, 2)
  await waitFor(page, hidden)
  const before = await screenshot(x, y)
  await mouse(page, 'mouseMoved', x, y)
  await waitFor(page, shown)
  const after = await screenshot(x, y)
  assert.notEqual(after.data, before.data, 'The normal pointer must be visible in the tab pixels')

  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.live-surface')).cursor), 'none')
  const crosshair = await page.evaluate(shape)
  await press('m')
  await waitFor(page, changedShape, crosshair)
  const grab = await page.evaluate(shape)
  await mouse(page, 'mousePressed', x, y, 'left', 1)
  await waitFor(page, changedShape, grab)
  await mouse(page, 'mouseReleased', x, y, 'left')
  await press('p')

  await press('f')
  await waitFor(page, () => document.querySelector('.app').classList.contains('presenting'))
  await waitFor(page, hidden)
  const presentArea = await page.evaluate(() => document.querySelector('.live-surface').getBoundingClientRect().toJSON())
  const px = Math.round(presentArea.x + presentArea.width * .63)
  const py = Math.round(presentArea.y + presentArea.height * .55)
  await mouse(page, 'mouseMoved', px, py)
  const painted = ({ x, y }) => {
    const canvas = document.querySelector('.live-surface')
    const dpr = window.devicePixelRatio
    const { left, top } = canvas.getBoundingClientRect()
    const pixelX = Math.round((x - left) * dpr)
    const pixelY = Math.round((y - top) * dpr)
    const pixels = canvas.getContext('2d').getImageData(pixelX - 12, pixelY - 12, 24, 24).data
    return pixels.some((value, index) => index % 4 === 3 && value !== 0)
  }
  await waitFor(page, painted, { x: px, y: py })
  await press('k')
  await mouse(page, 'mouseMoved', px + 25, py + 25)
  await waitFor(page, painted, { x: px + 25, y: py + 25 })
  await waitFor(page, hidden)
  await press('f')
  await waitFor(page, () => !document.querySelector('.app').classList.contains('presenting'))

  await mouse(page, 'mouseMoved', x, y)
  await waitFor(page, shown)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await waitFor(page, hidden)
  await mouse(page, 'mouseMoved', x + 1, y)
  await waitFor(page, shown)
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await waitFor(page, hidden)
  await page.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await mouse(page, 'mouseMoved', 2, 2)
  await waitFor(page, hidden)
}
