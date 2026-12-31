<script setup lang="ts">
/** The dashboard of the web page that the plugin serves, with the same code. */
import { getHost, readConfig, request, useConfig } from '@bwp91/plugin-ui-kit'
import { onMounted, onUnmounted, ref } from 'vue'

import '../lib/dashboard-page/app.js'
import '../lib/dashboard-page/style.css'

const props = defineProps<{ active: boolean }>()

const config = useConfig()
const place = ref<HTMLElement>()
let stop: (() => void) | undefined

/** How `server.js` can reach the running plugin. */
async function webPage(): Promise<{ dashboardEnabled: boolean, port: number }> {
  const { enabled, port } = (await readConfig())?.dashboard ?? {}
  return {
    dashboardEnabled: enabled !== false,
    port: Number(port) || 8588,
  }
}

async function theme(): Promise<'dark' | 'light' | undefined> {
  try {
    return await getHost().userCurrentLightingMode()
  } catch {
    // An older Homebridge UI does not know this. The dashboard then takes what the browser prefers
  }
}

onMounted(async () => {
  stop = (window as any).HDHRDashboard.start(place.value, {
    isOpen: () => props.active,
    theme: await theme(),
    toast: (kind: 'error' | 'success', message: string) => getHost().toast[kind](message),
    transport: {
      config: () => config.value ?? {},
      dashboardUrl: () => `http://${location.hostname}:${Number(config.value?.dashboard?.port) || 8588}/`,
      live: () => ({ full: 4000 }),
      resetStats: async () => await request('/reset-stats', await webPage()),
      snapshot: async () => await request('/snapshot', await webPage()),
    },
  })
})
onUnmounted(() => stop?.())
</script>

<template>
  <div ref="place" class="hdhr embedded" />
</template>
