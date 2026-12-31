<script setup lang="ts">
/** Finds HDHomeRuns on the network, or at one address, and adds them to the settings. */
import { ActionRow, ButtonRow, changeConfig, EmptyText, errorText, FormField, getHost, request, showError, UiCard, useConfig } from '@bwp91/plugin-ui-kit'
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
    getHost().toast.success(`${device.name || 'HDHomeRun'} added - press Save to apply.`, 'Added To Config')
  } catch (error) {
    showError(error)
  }
}
</script>

<template>
  <UiCard
    title="Find HDHomeRuns"
    text="With automatic discovery on, the plugin finds tuners by itself. Adding one here gives it a name and a fixed address, and keeps it even with discovery off."
  >
    <FormField v-slot="{ id }" label="Address" hint="Only needed to test one address. The search needs none.">
      <div class="input-group">
        <input
          :id="id"
          v-model="address"
          type="text"
          class="form-control"
          aria-label="Address to test"
          placeholder="192.168.1.30"
          @keyup.enter="test"
        >
        <button type="button" class="btn btn-elegant" @click="test">
          Test
        </button>
      </div>
    </FormField>
    <ButtonRow>
      <button type="button" class="btn btn-primary" :disabled="isSearching" @click="search">
        {{ isSearching ? 'Searching…' : 'Search' }}
      </button>
    </ButtonRow>
    <div aria-live="polite">
      <EmptyText v-if="found && !found.length">
        No HDHomeRun answered. It may be on another subnet or VLAN: enter its address above.
      </EmptyText>
      <ul v-if="found?.length" class="list-group">
        <ActionRow
          v-for="device in found"
          :key="device.deviceId"
          :title="[device.name || 'HDHomeRun', device.model].filter(Boolean).join(' ')"
          :text="details(device)"
          button-text="Add"
          :label="`Add ${device.name || device.deviceId}`"
          :done="findIn(config?.devices, device) ? 'Added' : undefined"
          @run="add(device)"
        />
      </ul>
    </div>
  </UiCard>
</template>
