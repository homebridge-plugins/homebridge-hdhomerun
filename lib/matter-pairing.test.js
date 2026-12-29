import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { isMatterPaired, pairingWait, waitForMatterPaired } from './matter-pairing.js'

const MAIN = '0E:11:22:33:44:55'
const CHILD = '0e:aa:bb:cc:dd:ee' // Homebridge itself uses capitals
function withApps(...vendors) {
  return {
    commissioned: vendors.length > 0,
    fabricCount: vendors.length,
    fabrics: vendors.map(rootVendorId => ({ rootVendorId })),
  }
}
const GOOGLE = 0x6006
const APPLE = 0x1349
const paired = withApps(APPLE)

describe('isMatterPaired', () => {
  let storage
  let api

  const setConfig = platforms => fs.writeFileSync(path.join(storage, 'config.json'), JSON.stringify({
    bridge: { username: MAIN },
    platforms,
  }))
  const setBridge = (username, info) => {
    const dir = path.join(storage, 'matter', username.replaceAll(':', '').toUpperCase())
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'commissioning.json'), JSON.stringify(info))
    return path.join(dir, 'commissioning.json')
  }
  const isPaired = (config = {}) => isMatterPaired(api, 'Mine', config)

  beforeEach(() => {
    storage = fs.mkdtempSync(path.join(os.tmpdir(), 'matter-pairing-'))
    api = {
      user: {
        storagePath: () => storage,
        configPath: () => path.join(storage, 'config.json'),
      },
    }
  })

  afterEach(() => fs.rmSync(storage, { recursive: true, force: true }))

  it('is only true once the bridge is online and paired', () => {
    setConfig([
      { platform: 'Mine' },
    ])
    expect(isPaired()).toBe(false)
    // written when a child bridge is made: not online yet, also when it was paired before
    setBridge(MAIN, { commissioned: true })
    expect(isPaired()).toBe(false)
    setBridge(MAIN, withApps())
    expect(isPaired()).toBe(false)
    setBridge(MAIN, paired)
    expect(isPaired()).toBe(true)
  })

  it('needs Apple Home, as another app does not replace what is removed there', () => {
    setConfig([
      { platform: 'Mine' },
    ])
    setBridge(MAIN, withApps(GOOGLE))
    expect(isPaired()).toBe(false)
    setBridge(MAIN, withApps(GOOGLE, APPLE))
    expect(isPaired()).toBe(true)
  })

  it('looks at the bridge of the plugin, not at another one', () => {
    setConfig([
      {
        platform: 'homebridge-x.Mine',
        _bridge: { username: CHILD },
      },
      { platform: 'Other' },
    ])
    setBridge(MAIN, paired)
    expect(isPaired()).toBe(false)
    setBridge(CHILD, paired)
    expect(isPaired()).toBe(true)
  })

  it('uses the name when the plugin runs on two bridges, and needs both when that does not help', () => {
    setConfig([
      { platform: 'Mine', name: 'A' },
      {
        platform: 'Mine',
        name: 'B',
        _bridge: { username: CHILD },
      },
    ])
    setBridge(MAIN, paired)
    expect(isPaired({ name: 'A' })).toBe(true)
    expect(isPaired({ name: 'B' })).toBe(false)
    expect(isPaired()).toBe(false)
  })

  it('does not trust a file from before this start, or one it cannot read', () => {
    setConfig([
      { platform: 'Mine' },
    ])
    const file = setBridge(MAIN, paired)
    fs.utimesSync(file, new Date(0), new Date(0))
    expect(isPaired()).toBe(false)
    fs.writeFileSync(file, '{')
    expect(isPaired()).toBe(false)
    fs.writeFileSync(path.join(storage, 'config.json'), 'null')
    expect(isPaired()).toBe(false)
  })

  it('waits for the bridge, and gives up', async () => {
    const before = { ...pairingWait }
    Object.assign(pairingWait, { tries: 5, everyMs: 20 })
    setConfig([
      { platform: 'Mine' },
    ])
    expect(await waitForMatterPaired(api, 'Mine', {})).toBe(false)
    setTimeout(setBridge, 30, MAIN, paired)
    expect(await waitForMatterPaired(api, 'Mine', {})).toBe(true)
    expect(await waitForMatterPaired(api, 'Mine', {}, () => true)).toBe(false)
    Object.assign(pairingWait, before)
  })
})
