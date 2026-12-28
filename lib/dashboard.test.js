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
