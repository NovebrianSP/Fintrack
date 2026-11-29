<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'

const auth = useAuthStore()
useThemeStore()
const route = useRoute()
const router = useRouter()
const IDLE_TIMEOUT_MS = 15 * 60 * 1000
let idleTimer: number | undefined
let lastActivityAt = Date.now()
let isLoggingOut = false

function clearIdleTimer() {
  if (idleTimer !== undefined) {
    window.clearTimeout(idleTimer)
    idleTimer = undefined
  }
}

function scheduleIdleLogout() {
  clearIdleTimer()
  if (!auth.session || isLoggingOut) return

  const remaining = IDLE_TIMEOUT_MS - (Date.now() - lastActivityAt)

  if (remaining <= 0) {
    void logoutForIdle()
    return
  }

  idleTimer = window.setTimeout(() => {
    void logoutForIdle()
  }, remaining)
}

function markActivity() {
  lastActivityAt = Date.now()
  scheduleIdleLogout()
}

async function logoutForIdle() {
  if (!auth.session || isLoggingOut) return

  isLoggingOut = true
  clearIdleTimer()

  try {
    await auth.signOut('local')
  } catch (error) {
    console.error('Gagal mengakhiri sesi setelah idle:', error)
  } finally {
    isLoggingOut = false

    // Jadwalkan ulang jika sesi masih aktif setelah terjadi error.
    if (auth.session) {
      lastActivityAt = Date.now()
      scheduleIdleLogout()
    }
  }
}

function checkIdleWhenVisible() {
  if (document.visibilityState === 'visible') {
    scheduleIdleLogout()
  }
}

watch(
  () => auth.session,
  (session) => {
    clearIdleTimer()

    if (session) {
      lastActivityAt = Date.now()
      scheduleIdleLogout()
    }
  },
  { immediate: true },
)

onMounted(() => {
  window.addEventListener('pointerdown', markActivity, { passive: true })
  window.addEventListener('keydown', markActivity)
  window.addEventListener('mousemove', markActivity, { passive: true })
  window.addEventListener('scroll', markActivity, { passive: true })
  window.addEventListener('touchstart', markActivity, { passive: true })
  document.addEventListener('visibilitychange', checkIdleWhenVisible)
})

onBeforeUnmount(() => {
  clearIdleTimer()
  window.removeEventListener('pointerdown', markActivity)
  window.removeEventListener('keydown', markActivity)
  window.removeEventListener('mousemove', markActivity)
  window.removeEventListener('scroll', markActivity)
  window.removeEventListener('touchstart', markActivity)
  document.removeEventListener('visibilitychange', checkIdleWhenVisible)
})

watch(
  () => auth.session,
  (session) => {
    if (isSupabaseConfigured && !session && route.name !== 'login') {
      void router.replace({ name: 'login' })
    }
  },
)
</script>

<template>
  <RouterView />
</template>
