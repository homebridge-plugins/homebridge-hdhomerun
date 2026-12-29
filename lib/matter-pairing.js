import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

/** How Apple Home and the keychain of an iPhone are known in Matter. */
const APPLE_VENDORS = new Set([0x1349, 0x1384])

/** How long to wait for the Matter bridge to go online. Tests make this shorter. */
export const pairingWait = { tries: 24, everyMs: 5000 }

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Is the Matter bridge that this plugin runs on online, and added to Apple Home?
 *
 * Homebridge accepts Matter accessories, and lets a plugin read them back, before that: a
 * child bridge goes online seconds later (and fails then if its port is taken), and nobody
 * may have scanned its code. The plugin API does not tell, but Homebridge keeps a file for
 * its UI. Since v2.3.0 it is written without `fabricCount` when the bridge is made, and with
 * it once the bridge is online. Another app, such as Google Home, is not enough: what is
 * removed from Apple Home would have nothing there instead. Anything unexpected counts as "no".
 */
export function isMatterPaired(api, platformName, config) {
  const homebridge = readJson(api.user.configPath())
  const platforms = Array.isArray(homebridge?.platforms)
    ? homebridge.platforms
    : []
  let entries = platforms.filter(p => String(p?.platform).split('.').pop() === platformName)
  // The plugin can run on several bridges, and is not told on which one this is
  if (entries.length > 1 && entries.some(p => p.name === config?.name)) {
    entries = entries.filter(p => p.name === config?.name)
  }
  const usernames = entries.map(p => p._bridge?.username ?? homebridge.bridge?.username)
  const started = Date.now() - process.uptime() * 1000

  return usernames.length > 0 && usernames.every((username) => {
    if (typeof username !== 'string') {
      return false
    }
    const file = path.join(api.user.storagePath(), 'matter', username.replaceAll(':', '').toUpperCase(), 'commissioning.json')
    const info = readJson(file)
    // One from before this start says nothing about now
    return info?.commissioned === true
      && Array.isArray(info.fabrics)
      && info.fabrics.some(fabric => APPLE_VENDORS.has(fabric?.rootVendorId))
      && fs.statSync(file).mtimeMs >= started
  })
}

/** Waits until the bridge is online and paired. False if that does not happen soon after the start. */
export async function waitForMatterPaired(api, platformName, config, isStopped = () => false) {
  for (let i = 0; i < pairingWait.tries && !isStopped(); i++) {
    if (isMatterPaired(api, platformName, config)) {
      return true
    }
    await new Promise((resolve) => {
      setTimeout(resolve, pairingWait.everyMs).unref()
    })
  }
  return false
}
