<script setup lang="ts">
import { message } from 'ant-design-vue'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppTabBar from '@/components/AppTabBar.vue'
import { useNotificationStore } from '@/stores/notification'
import { useOrgScopeStore } from '@/stores/orgScope'

const route = useRoute()
const orgScopeStore = useOrgScopeStore()
const notificationStore = useNotificationStore()

const routeOrder: Record<string, number> = {
  home: 0,
  menu: 1,
  orders: 2,
  mine: 3,
  'points-deposit': 3,
  'wine-storage': 3,
  messages: 3,
  settings: 3,
}

const pushDirection = ref<'right' | 'left'>('right')

const getRouteIndex = (name: unknown) =>
  typeof name === 'string' ? routeOrder[name] : undefined

watch(
  () => route.name,
  (next, previous) => {
    const from = getRouteIndex(previous)
    const to = getRouteIndex(next)
    if (from === undefined || to === undefined || from === to) return

    pushDirection.value = to > from ? 'right' : 'left'
  },
)

onMounted(() => {
  notificationStore.connect()
  void notificationStore.refreshUnreadCount()

  if (!orgScopeStore.loaded && !orgScopeStore.loading) {
    void orgScopeStore.loadMyScopes().catch(() => {
      // The home card keeps the empty/error state available for retry.
    })
  }
})

onBeforeUnmount(() => {
  notificationStore.disconnect()
})

watch(
  () => notificationStore.lastReceivedAt,
  (lastReceivedAt) => {
    if (!lastReceivedAt || route.name === 'messages') return

    const content = notificationStore.latestItem?.content || '收到新的站内信通知'
    message.info(content)
  },
)
</script>

<template>
  <div class="app-layout">
    <div
      :key="String(route.name ?? route.path)"
      class="route-stage"
      :class="`is-push-${pushDirection}`"
    >
      <RouterView />
    </div>
    <AppTabBar />
  </div>
</template>
