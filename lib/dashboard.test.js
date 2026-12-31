import { expect, it, vi } from 'vitest'

import { Dashboard } from './dashboard.js'

it('reports a port that does not exist, instead of stopping homebridge', () => {
  const log = {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }
  const dashboard = new Dashboard({ port: 99999, host: '0.0.0.0', log })

  expect(() => dashboard.start()).not.toThrow()
  dashboard.stop()

  expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('port 99999'))
})

it('serves its page, and every file that the page names', async () => {
  const log = {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }
  const dashboard = new Dashboard({ port: 18596, host: '127.0.0.1', log })
  dashboard.start()
  try {
    await new Promise(resolve => dashboard.server.once('listening', resolve))
    const page = await (await fetch('http://127.0.0.1:18596/')).text()
    const files = [
      ...page.matchAll(/(?:href|src)="([^"]+)"/g),
    ].map(match => match[1])
    expect(files.sort()).toEqual(['app.js', 'icon.svg', 'style.css'])
    for (const file of files) {
      expect((await fetch(`http://127.0.0.1:18596/${file}`)).status, file).toBe(200)
    }
  } finally {
    dashboard.stop()
  }
})
