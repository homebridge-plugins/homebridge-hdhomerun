<script setup lang="ts">
/** Finds HDHomeRuns on the network, or at one address, and adds them to the settings. */
import { changeConfig, errorText, getHost, request, showError, useConfig } from '@bwp91/plugin-ui-kit'
import { ref } from 'vue'

interface FoundDevice {
  deviceId: string
  firmware?: string
  ip: string
  model?: string
  name?: string
  tunerCount?: number
}

const config = useConfig()
const address = ref('')
const found = ref<FoundDevice[]>()
const isSearching = ref(false)

const sameId = (a: unknown, b: unknown) => !!a && String(a).toUpperCase() === String(b ?? '').toUpperCase()

function findIn(devices: any, { deviceId, ip }: FoundDevice): any {
  return Array.isArray(devices)
    ? devices.find(device => sameId(device?.deviceId, deviceId) || (ip && device?.host === ip))
    : undefined
}

function details({ deviceId, firmware, ip, tunerCount }: FoundDevice): string {
  return [
    `ID ${deviceId}`,
    ip,
    tunerCount && `${tunerCount} tuners`,
    firmware && `Firmware ${firmware}`,
  ].filter(Boolean).join(' · ')
}

async function search(): Promise<void> {
  isSearching.value = true
  try {
    found.value = await request<FoundDevice[]>('/discover')
  } catch (error) {
    showError(`Search failed: ${errorText(error)}`)
    found.value = []
  }
  isSearching.value = false
}

async function test(): Promise<void> {
  const host = address.value.trim()
  if (!host) {
    return
  }
  const answer = await request('/probe', { host }).catch(error => ({
    error: errorText(error),
    ok: false,
  }))
  if (!answer.ok) {
    showError(`No HDHomeRun at ${host}: ${answer.error}`)
    return
  }
  const { DeviceID, FirmwareVersion, FriendlyName, ModelNumber, TunerCount } = answer.info
  const device = {
    deviceId: String(DeviceID).toUpperCase(),
    firmware: FirmwareVersion,
    ip: host,
    model: ModelNumber,
    name: FriendlyName,
    tunerCount: TunerCount,
  }
  found.value = [
    device,
    ...(found.value ?? []).filter(other => !sameId(other.deviceId, device.deviceId)),
  ]
  getHost().toast.success(`Found ${FriendlyName || 'HDHomeRun'} ${ModelNumber || ''} at ${host}`)
}

async function add(device: FoundDevice): Promise<void> {
  const deviceId = String(device.deviceId || '').toUpperCase()
  try {
    await changeConfig((newConfig) => {
      const entry = findIn(newConfig.devices, device)
      if (entry) {
        Object.assign(entry, { deviceId: deviceId || entry.deviceId, host: device.ip })
        return
      }
      newConfig.devices = [
        ...(newConfig.devices ?? []),
        {
          name: device.name || undefined,
          deviceId: deviceId || undefined,
          host: device.ip,
        },
      ]
    })
    getHost().toast.success('Added. Click Save to keep it.')
  } catch (error) {
    showError(error)
  }
}
</script>

<template>
  <section class="uk-card pb-2">
    <h6>Find HDHomeRuns on the network</h6>
    <p class="uk-muted uk-small mb-2">
      With automatic discovery on, the plugin finds tuners by itself. Adding one here gives it a name and a fixed address, and keeps it even
      with discovery off.
    </p>
    <button type="button" class="btn btn-primary mx-0 mb-2" :disabled="isSearching" @click="search">
      {{ isSearching ? 'Searching…' : found ? 'Search again' : 'Search' }}
    </button>
    <div class="input-group">
      <input
        id="test-address"
        v-model="address"
        type="text"
        class="form-control"
        aria-label="Address to test"
        placeholder="Or test an address, e.g. 192.168.1.30"
        @keyup.enter="test"
      >
      <button type="button" class="btn btn-primary m-0" @click="test">
        Test
      </button>
    </div>
    <div aria-live="polite">
      <p v-if="found && !found.length" class="uk-muted uk-small mt-2 mb-0">
        No HDHomeRun answered. It may be on another subnet or VLAN: enter its address above.
      </p>
      <ul v-if="found?.length" class="list-group mt-2">
        <li v-for="device in found" :key="device.deviceId" class="list-group-item d-flex justify-content-between align-items-center">
          <div class="pe-2">
            <div>{{ device.name || 'HDHomeRun' }} {{ device.model }}</div>
            <div class="text-muted uk-small">
              {{ details(device) }}
            </div>
          </div>
          <span v-if="findIn(config?.devices, device)" class="badge bg-secondary badge-secondary">In settings</span>
          <button v-else type="button" class="btn btn-primary m-0 py-1" @click="add(device)">
            Add
          </button>
        </li>
      </ul>
    </div>
    <p class="uk-muted uk-small mt-2 mb-0">
      After adding, review the device below and click <strong>Save</strong>; then restart Homebridge (or the child bridge).
    </p>
  </section>
</template>
