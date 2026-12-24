/** Draws the board's regular tool cursor in the tab without changing the board or its exports. */
export class SharedCursor {
  private readonly paths: NodeListOf<SVGPathElement>
  private point: { x: number; y: number } | undefined
  private shape = 'crosshair'
  private paintedShape = ''
  private visible = false
  private frame: number | undefined

  constructor(private readonly canvas: HTMLCanvasElement, private readonly element: SVGSVGElement) {
    this.paths = element.querySelectorAll('path')
  }

  move(event: PointerEvent, enabled: boolean): void {
    this.point = enabled && event.pointerType !== 'touch' ? { x: event.clientX, y: event.clientY } : undefined
    this.schedule()
  }

  setShape(cursor: string): void {
    if (this.shape === cursor) return
    this.shape = cursor
    if (this.point) this.schedule()
  }

  hide(): void {
    this.point = undefined
    if (this.visible) this.schedule()
  }

  dispose(): void {
    if (this.frame !== undefined) window.cancelAnimationFrame(this.frame)
    this.frame = undefined
    this.point = undefined
    this.setVisible(false)
  }

  private schedule(): void {
    this.frame ??= window.requestAnimationFrame(this.paint)
  }

  private paint = (): void => {
    this.frame = undefined
    if (!this.point) {
      this.setVisible(false)
      return
    }

    const bounds = this.canvas.getBoundingClientRect()
    const x = this.point.x - bounds.left
    const y = this.point.y - bounds.top
    if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) {
      this.setVisible(false)
      return
    }

    if (this.paintedShape !== this.shape) {
      this.paintedShape = this.shape
      this.paths.forEach((path) => path.setAttribute('d', cursorPaths.get(this.shape) ?? crosshair))
    }
    this.element.style.transform = `translate(${x - 12}px, ${y - 12}px)`
    this.setVisible(true)
  }

  private setVisible(visible: boolean): void {
    if (this.visible === visible) return
    this.visible = visible
    if (visible) {
      this.canvas.dataset.sharedCursor = ''
      this.element.dataset.visible = ''
    } else {
      delete this.canvas.dataset.sharedCursor
      delete this.element.dataset.visible
    }
  }
}

const crosshair = 'M12 4v16M4 12h16'
const cursorPaths = new Map([
  ['crosshair', crosshair],
  ['text', 'M8 5h2.5L12 6.5 13.5 5H16M12 6.5v11M8 19h2.5l1.5-1.5 1.5 1.5H16'],
  ['grab', 'M9 19l-3-5c-.5-1.1.6-2.2 1.6-1.5l1.4 1V7c0-1.5 2-1.5 2 0v4-6c0-1.5 2-1.5 2 0v6-5c0-1.5 2-1.5 2 0v5-3c0-1.5 2-1.5 2 0v6c0 2-.7 3.5-1.5 5Z'],
  ['grabbing', 'M8 18l-3-5c-.5-1.1.6-2.2 1.6-1.5l2.4 1.8v-4c0-1.5 2-1.5 2 0v1-2c0-1.5 2-1.5 2 0v2-1c0-1.5 2-1.5 2 0v1.5c.6-1 2-.6 2 .6v2.7c0 1.6-.6 3-1.5 4.2Z'],
  ['ew-resize', 'M4 12h16M8 8l-4 4 4 4m8-8 4 4-4 4'],
  ['ns-resize', 'M12 4v16M8 8l4-4 4 4m-8 8 4 4 4-4'],
  ['nwse-resize', 'M6 6l12 12M6 11V6h5m2 12h5v-5'],
  ['nesw-resize', 'M6 18 18 6M6 13v5h5m2-12h5v5'],
])
