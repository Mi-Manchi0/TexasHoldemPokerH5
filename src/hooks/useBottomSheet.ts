import { onBeforeUnmount } from 'vue'

type SpringConfig = { stiffness: number; damping: number }

type SpringHandle = {
  promise: Promise<boolean>
  cancel: () => void
}

type BottomSheetOptions = {
  close: () => void
  sheetSelector?: string
}

type DragState = {
  pointerId: number
  startY: number
  velocity: number
  lastY: number
  lastTime: number
}

const openTokens = new Set<symbol>()

const syncBodyLock = () => {
  if (typeof document === 'undefined') return
  document.body.classList.toggle('sheet-open', openTokens.size > 0)
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const SPRING_OPEN: SpringConfig = { stiffness: 280, damping: 24 }
const SPRING_CLOSE: SpringConfig = { stiffness: 320, damping: 28 }
const SPRING_BACK: SpringConfig = { stiffness: 320, damping: 24 }

const UP_DRAG_RESISTANCE = 0.18
const MAX_UP_OFFSET = 44
const FLING_VELOCITY = 650
const DRAG_ZONE =
  '.sheet-grabber, .table-picker-head, .menu-checkout-head, .points-withdraw-dialog-head, .business-closing-head'
const INTERACTIVE =
  'button, a, input, textarea, select, label, [role="button"], [contenteditable="true"]'

const createSpring = (
  from: number,
  to: number,
  initialVelocity: number,
  config: SpringConfig,
  onFrame: (value: number) => void,
): SpringHandle => {
  let cancel = () => {}

  const promise = new Promise<boolean>((resolve) => {
    if (prefersReducedMotion()) {
      onFrame(to)
      resolve(true)
      return
    }

    let value = from
    let velocity = initialVelocity
    let rafId = 0
    let finished = false
    let last = performance.now()
    const started = last

    cancel = () => {
      if (finished) return
      finished = true
      cancelAnimationFrame(rafId)
      resolve(false)
    }

    const tick = (now: number) => {
      if (finished) return
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000))
      last = now
      const acceleration =
        (to - value) * config.stiffness - velocity * config.damping
      velocity += acceleration * dt
      value += velocity * dt
      onFrame(value)

      if (
        (Math.abs(to - value) < 0.4 && Math.abs(velocity) < 6) ||
        now - started > 900
      ) {
        finished = true
        onFrame(to)
        resolve(true)
        return
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
  })

  return { promise, cancel }
}

export function useBottomSheet({
  close,
  sheetSelector = '.table-picker-sheet',
}: BottomSheetOptions) {
  const token = Symbol('bottom-sheet')

  let overlay: HTMLElement | null = null
  let sheet: HTMLElement | null = null
  let active = false
  let leaving = false
  let offset = 0
  let releaseVelocity = 0
  let spring: SpringHandle | null = null
  let drag: DragState | null = null

  const setTransform = (value: number) => {
    if (!sheet) return
    sheet.style.transform =
      Math.abs(value) < 0.05 ? '' : `translate3d(0, ${value}px, 0)`
  }

  const stopSpring = () => {
    spring?.cancel()
    spring = null
  }

  const releaseToken = () => {
    if (!openTokens.has(token)) return
    openTokens.delete(token)
    syncBodyLock()
  }

  const animateSheet = (
    from: number,
    to: number,
    initialVelocity: number,
    config: SpringConfig,
    onFinish?: (completed: boolean) => void,
  ) => {
    stopSpring()
    const handle = createSpring(
      from,
      to,
      initialVelocity,
      config,
      (value) => {
        offset = value
        setTransform(value)
      },
    )
    spring = handle
    handle.promise.then((completed) => {
      if (spring === handle) spring = null
      if (completed) {
        offset = to
        setTransform(to)
      }
      onFinish?.(completed)
    })
    return handle
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!drag || !sheet || event.pointerId !== drag.pointerId) return

    const now = performance.now()
    const raw = event.clientY - drag.startY
    const next =
      raw >= 0
        ? raw
        : -Math.min(MAX_UP_OFFSET, Math.abs(raw) * UP_DRAG_RESISTANCE)

    const sampleDt = Math.max(1, now - drag.lastTime)
    const instant = Math.max(
      -2500,
      Math.min(2500, ((event.clientY - drag.lastY) / sampleDt) * 1000),
    )
    drag.velocity = drag.velocity * 0.65 + instant * 0.35
    drag.lastY = event.clientY
    drag.lastTime = now

    offset = next
    setTransform(next)
  }

  const detachDragListeners = () => {
    if (!sheet) return
    sheet.classList.remove('is-dragging')
    sheet.removeEventListener('pointerdown', onPointerDown)
    sheet.removeEventListener('pointermove', onPointerMove)
    sheet.removeEventListener('pointerup', onPointerUp)
    sheet.removeEventListener('pointercancel', onPointerCancel)
  }

  const finishDrag = (event: PointerEvent, cancelled: boolean) => {
    if (!drag || !sheet || event.pointerId !== drag.pointerId) return

    try {
      sheet.releasePointerCapture?.(event.pointerId)
    } catch {
      // synthetic / already-released pointer
    }
    sheet.removeEventListener('pointermove', onPointerMove)
    sheet.removeEventListener('pointerup', onPointerUp)
    sheet.removeEventListener('pointercancel', onPointerCancel)
    sheet.classList.remove('is-dragging')

    const now = performance.now()
    const recentVelocity = now - drag.lastTime > 80 ? 0 : drag.velocity
    const moved = offset
    drag = null

    const height = sheet.offsetHeight || window.innerHeight * 0.6
    const shouldClose =
      !cancelled &&
      (moved > height / 3 || (recentVelocity > FLING_VELOCITY && moved > 10))

    if (shouldClose) {
      releaseVelocity = recentVelocity
      close()

      // host may refuse to close (busy guard): settle back instead
      window.setTimeout(() => {
        if (active && !leaving && sheet?.isConnected && offset !== 0) {
          releaseVelocity = 0
          animateSheet(
            offset,
            0,
            recentVelocity,
            SPRING_BACK,
            () => {
              offset = 0
            },
          )
        }
      }, 70)
      return
    }

    releaseVelocity = 0
    animateSheet(offset, 0, recentVelocity, SPRING_BACK, () => {
      offset = 0
    })
  }

  const onPointerUp = (event: PointerEvent) => finishDrag(event, false)
  const onPointerCancel = (event: PointerEvent) => finishDrag(event, true)

  const onPointerDown = (event: PointerEvent) => {
    if (!sheet || !active || leaving) return
    if (event.pointerType === 'mouse' && event.button !== 0) return

    const target = event.target as HTMLElement | null
    if (!target) return
    if (target.closest(INTERACTIVE)) return
    if (!target.closest(DRAG_ZONE)) return

    stopSpring()
    drag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      velocity: 0,
      lastY: event.clientY,
      lastTime: performance.now(),
    }

    sheet.classList.add('is-dragging')
    try {
      sheet.setPointerCapture?.(event.pointerId)
    } catch {
      // synthetic / already-released pointer
    }
    sheet.addEventListener('pointermove', onPointerMove)
    sheet.addEventListener('pointerup', onPointerUp)
    sheet.addEventListener('pointercancel', onPointerCancel)
  }

  const onEnter = (element: Element, done: () => void) => {
    overlay = element as HTMLElement
    sheet =
      (element.querySelector(sheetSelector) as HTMLElement | null) ?? null
    if (!sheet) {
      done()
      return
    }

    leaving = false
    active = true
    releaseVelocity = 0
    openTokens.add(token)
    syncBodyLock()
    sheet.addEventListener('pointerdown', onPointerDown)

    const height = sheet.offsetHeight || window.innerHeight * 0.6
    offset = height
    setTransform(height)

    if (prefersReducedMotion()) {
      offset = 0
      setTransform(0)
      done()
      return
    }

    overlay.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 260,
      easing: 'ease-out',
      fill: 'both',
    })

    animateSheet(height, 0, 0, SPRING_OPEN, () => {
      done()
    })
  }

  const onLeave = (_element: Element, done: () => void) => {
    leaving = true
    active = false
    releaseToken()

    if (!sheet) {
      detachDragListeners()
      done()
      return
    }

    detachDragListeners()
    drag = null

    const height = sheet.offsetHeight || window.innerHeight * 0.6
    const startY = Math.max(offset, 0)
    const startVelocity = Math.max(releaseVelocity, 0)

    if (prefersReducedMotion()) {
      offset = 0
      releaseVelocity = 0
      sheet.style.transform = ''
      done()
      return
    }

    overlay?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 280,
      easing: 'ease-in',
    })

    const handle = animateSheet(
      startY,
      height + 32,
      startVelocity,
      SPRING_CLOSE,
      () => {},
    )

    handle.promise.then(() => {
      done()
      if (sheet) sheet.style.transform = ''
      offset = 0
      releaseVelocity = 0
      leaving = false
    })
  }

  onBeforeUnmount(() => {
    stopSpring()
    detachDragListeners()
    drag = null
    active = false
    releaseToken()
    if (sheet) sheet.style.transform = ''
  })

  return { onEnter, onLeave }
}
