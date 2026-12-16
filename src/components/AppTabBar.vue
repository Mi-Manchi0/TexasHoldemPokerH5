<script setup lang="ts">
import { Home, ReceiptText, UserRound, UtensilsCrossed } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const tabs = [
  {
    label: '無鳞',
    name: 'home',
    subLabel: 'The Scale Bar',
    icon: Home,
    to: { name: 'home' },
  },
  {
    label: '点单',
    name: 'menu',
    subLabel: 'Menu',
    icon: UtensilsCrossed,
    to: { name: 'menu' },
  },
  {
    label: '订单',
    name: 'orders',
    subLabel: 'Orders',
    icon: ReceiptText,
    to: { name: 'orders' },
  },
  {
    label: '我的',
    name: 'mine',
    subLabel: 'Mine',
    icon: UserRound,
    to: { name: 'mine' },
  },
] as const

const route = useRoute()
const navRef = ref<HTMLElement | null>(null)
const indicatorRef = ref<HTMLElement | null>(null)

const activeIndex = computed(() =>
  tabs.findIndex((tab) => tab.name === route.name),
)

const state = { left: 0, width: 0, visible: false }
let raf = 0
let resizeRaf = 0
let resizeObserver: ResizeObserver | null = null

type Spring = {
  value: number
  target: number
  velocity: number
  stiffness: number
  damping: number
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const getLinks = () =>
  Array.from(
    navRef.value?.querySelectorAll<HTMLElement>('.app-tabbar-link') ?? [],
  )

const measure = (index: number) => {
  const nav = navRef.value
  const link = getLinks()[index]
  if (!nav || !link) return null

  const navRect = nav.getBoundingClientRect()
  const linkRect = link.getBoundingClientRect()

  return {
    left: linkRect.left - navRect.left,
    width: linkRect.width,
  }
}

const applyIndicator = (
  el: HTMLElement,
  left: number,
  width: number,
  squash = 1,
) => {
  el.style.width = `${Math.max(0, width)}px`
  el.style.transform = `translate3d(${left}px, 0, 0) scaleY(${squash})`
}

const snapTo = (index: number) => {
  const el = indicatorRef.value
  const target = measure(index)
  if (!el || !target) return

  cancelAnimationFrame(raf)
  raf = 0
  state.left = target.left
  state.width = target.width
  state.visible = true

  applyIndicator(el, target.left, target.width)
  el.style.opacity = '1'
}

const stepSpring = (spring: Spring, dt: number) => {
  const accel =
    (spring.target - spring.value) * spring.stiffness -
    spring.velocity * spring.damping
  spring.velocity += accel * dt
  spring.value += spring.velocity * dt
}

const springSettled = (spring: Spring) =>
  Math.abs(spring.target - spring.value) < 0.4 &&
  Math.abs(spring.velocity) < 2.5

const flowIndicator = (fromIndex: number, toIndex: number) => {
  const el = indicatorRef.value
  const target = measure(toIndex)
  if (!el || !target) return

  cancelAnimationFrame(raf)
  raf = 0

  if (prefersReducedMotion() || !state.visible || fromIndex < 0) {
    snapTo(toIndex)
    return
  }

  const fromLeft = state.left
  const fromRight = state.left + state.width
  const toLeft = target.left
  const toRight = target.left + target.width
  const movingRight = toLeft >= fromLeft

  // leading edge arrives first; trailing edge waits a beat and lags behind,
  // stretching the capsule mid-flight.
  const lead: Spring = {
    value: movingRight ? fromRight : fromLeft,
    target: movingRight ? toRight : toLeft,
    velocity: 0,
    stiffness: 340,
    damping: 23,
  }
  const trail: Spring = {
    value: movingRight ? fromLeft : fromRight,
    target: movingRight ? toLeft : toRight,
    velocity: 0,
    stiffness: 260,
    damping: 20,
  }

  const trailDelay = 56
  const start = performance.now()
  let last = start

  const tick = (now: number) => {
    const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000))
    last = now
    const elapsed = now - start

    stepSpring(lead, dt)
    if (elapsed >= trailDelay) stepSpring(trail, dt)

    const left = Math.min(lead.value, trail.value)
    const right = Math.max(lead.value, trail.value)
    const width = Math.max(0, right - left)
    const stretch = target.width > 0 ? width / target.width : 1
    const squash = Math.max(0.82, 1 - Math.max(0, stretch - 1) * 0.22)

    applyIndicator(el, left, width, squash)
    el.style.opacity = '1'
    state.left = left
    state.width = width

    const settled =
      elapsed > trailDelay + 40 && springSettled(lead) && springSettled(trail)

    if (settled || elapsed > 900) {
      state.left = target.left
      state.width = target.width
      applyIndicator(el, target.left, target.width, 1)
      raf = 0
      return
    }

    raf = requestAnimationFrame(tick)
  }

  raf = requestAnimationFrame(tick)
}

watch(activeIndex, async (index, previous) => {
  await nextTick()

  if (index < 0) {
    const el = indicatorRef.value
    if (el) el.style.opacity = '0'
    state.visible = false
    cancelAnimationFrame(raf)
    raf = 0
    return
  }

  if (!state.visible || previous < 0) {
    snapTo(index)
  } else {
    flowIndicator(previous, index)
  }
})

const handleResize = () => {
  cancelAnimationFrame(resizeRaf)
  resizeRaf = requestAnimationFrame(() => {
    if (activeIndex.value >= 0) snapTo(activeIndex.value)
  })
}

onMounted(async () => {
  await nextTick()

  if (activeIndex.value >= 0) snapTo(activeIndex.value)

  if (typeof ResizeObserver !== 'undefined' && navRef.value) {
    resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(navRef.value)
  }
  window.addEventListener('resize', handleResize, { passive: true })
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  cancelAnimationFrame(resizeRaf)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <nav ref="navRef" class="app-tabbar" aria-label="一级菜单">
    <span
      ref="indicatorRef"
      class="app-tabbar-indicator"
      aria-hidden="true"
    />

    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      v-slot="{ href, navigate, isExactActive }"
      class="app-tabbar-item"
      :to="tab.to"
      custom
    >
      <a
        :href="href"
        class="app-tabbar-link"
        :class="{ 'is-active': isExactActive }"
        :aria-current="isExactActive ? 'page' : undefined"
        @click="navigate"
      >
        <span class="app-tabbar-icon-wrap">
          <component :is="tab.icon" class="app-tabbar-icon" aria-hidden="true" />
        </span>
        <span class="app-tabbar-label">{{ tab.label }}</span>
        <small class="app-tabbar-sub">{{ tab.subLabel }}</small>
      </a>
    </RouterLink>
  </nav>
</template>
