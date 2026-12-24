import assert from 'node:assert/strict'

export async function richTextSmoke(page, { waitFor, mouse, key }) {
  const draftOpen = () => Boolean(document.querySelector('.rich-text-editor'))
  const selecting = () => document.querySelector('.live-surface').dataset.tool === 'select'
  const objButton = () => page.evaluate(() => [...document.querySelectorAll('button')]
    .find((item) => item.textContent === 'Duplicar').disabled)
  const saveStatus = () => document.querySelector('[data-save-status="saved"]') !== null
  await waitFor(page, saveStatus)
  const surface = await page.evaluate(() => document.querySelector('.live-surface').getBoundingClientRect().toJSON())
  const x = Math.round(surface.x + surface.width * 0.25)
  const y = Math.round(surface.y + surface.height * 0.65)
  const type = (text) => page.send('Input.insertText', { text })
  const click = async (px, py) => {
    await mouse(page, 'mouseMoved', px, py)
    await mouse(page, 'mousePressed', px, py, 'left', 1)
    await mouse(page, 'mouseReleased', px, py, 'left')
  }
  const textTool = async () => {
    await page.evaluate(() => document.querySelector('[aria-keyshortcuts="T"]').click())
    await waitFor(page, () => document.querySelector('.live-surface').dataset.tool === 'text')
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  const editorButton = (label) => page.evaluate((name) => {
    const button = [...document.querySelectorAll('.rich-text-editor button')].find((item) => item.textContent === name)
    if (!button || button.disabled) throw new Error('Expected enabled editor button: ' + name)
    button.click()
  }, label)
  const escape = async () => {
    await key(page, 'Escape', 'Escape', 27)
    await key(page, 'Escape', 'Escape', 27, 'keyUp')
  }
  const doubleClick = async (px, py) => {
    for (const clickCount of [1, 2]) {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px, y: py, button: 'left', buttons: 1, clickCount })
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: px, y: py, button: 'left', buttons: 0, clickCount })
    }
  }

  await textTool()
  await click(x, y)
  await waitFor(page, draftOpen)
  assert.equal(await page.evaluate(() => document.querySelector('.rich-text-editor button[type=submit]').disabled), true)
  await type('Rascunho')
  await click(surface.x + surface.width * 0.85, y)
  await waitFor(page, () => document.activeElement === document.querySelector('.rich-text-editor textarea') &&
    document.activeElement.value === 'Rascunho')
  // Escape should also work when the toolbar has taken keyboard focus.
  await page.evaluate(() => document.querySelector('[aria-keyshortcuts="T"]').focus())
  await escape()
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  await waitFor(page, selecting)
  assert.equal(await objButton(), true)

  await textTool()
  await click(x, y)
  await waitFor(page, draftOpen)
  await type('Texto com $\\pi$ e fórmula')
  await waitFor(page, () => Boolean(document.querySelector('svg[aria-label="Prévia do texto matemático"] path')))
  await editorButton('Inserir')
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  await waitFor(page, selecting)
  await waitFor(page, saveStatus)
  assert.equal(await objButton(), false)

  // Drag inside the selected text instead of its corner/rotation handles.
  const px = x + 45
  const py = y + 16
  const dx = 295
  const verifyPosition = (moved) => waitFor(page, ({ x, y, dx, moved }) => {
    const canvas = document.querySelector('.surface canvas')
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    const context = canvas.getContext('2d')
    const visibleAt = (offset) => context.getImageData(Math.round((x + offset - rect.x) * scaleX),
      Math.round((y - rect.y) * scaleY), Math.round(100 * scaleX), Math.round(35 * scaleY)).data
      .some((value, index) => index % 4 === 3 && value > 45)
    return visibleAt(0) === !moved && visibleAt(dx) === moved
  }, { x, y, dx, moved })
  await verifyPosition(false)
  await mouse(page, 'mouseMoved', px, py)
  await mouse(page, 'mousePressed', px, py, 'left', 1)
  for (let step = 1; step <= 6; step += 1) {
    await mouse(page, 'mouseMoved', px + dx * step / 6, py, 'none', 1)
  }
  await mouse(page, 'mouseReleased', px + dx, py, 'left')
  await verifyPosition(true)
  await doubleClick(px, py)
  assert.equal(await page.evaluate(draftOpen), false)
  await doubleClick(px + dx, py)
  await waitFor(page, draftOpen)
  assert.equal(await page.evaluate(() => document.activeElement.value), 'Texto com $\\pi$ e fórmula')

  // With an existing selection, the controller may handle Escape before the app shortcut.
  await page.evaluate(() => document.querySelector('.live-surface').focus())
  await escape()
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  await doubleClick(px + dx, py)
  await waitFor(page, draftOpen)
  await type(' editada')
  await editorButton('Cancelar')
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  await doubleClick(px + dx, py)
  await waitFor(page, draftOpen)
  assert.equal(await page.evaluate(() => document.activeElement.value), 'Texto com $\\pi$ e fórmula')
  await type(' alterada')
  await editorButton('Salvar')
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  await doubleClick(px + dx, py)
  await waitFor(page, draftOpen)
  assert.equal(await page.evaluate(() => document.activeElement.value), 'Texto com $\\pi$ e fórmula alterada')
  await escape()
  await waitFor(page, () => !document.querySelector('.rich-text-editor'))
  assert.equal(await objButton(), false)
}
