import { flushPromises, openPage } from '@bwp91/plugin-ui-kit/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ui from './main.js'
import sample, { snapshot } from './sample.js'

type Page = Awaited<ReturnType<typeof openPage>>['page']
let openPages: Page[] = []

afterEach(() => {
  openPages.forEach(page => page.unmount())
  openPages = []
  vi.useRealTimers()
  localStorage.clear()
  document.body.innerHTML = ''
})

async function open(data: Record<string, any> = {}) {
  const opened = await openPage(ui, {
    ...sample,
    ...data,
    requests: {
      ...sample.requests,
      ...data.requests,
    },
  }, 'HDHomeRun')
  openPages.push(opened.page)
  return opened
}

describe('the settings page', () => {
  it('opens on the dashboard, and keeps all settings as they were when a user looks around and saves', async () => {
    const { click, host, text } = await open()
    expect(host.isFormShown).toBe(false)
    expect(text()).toContain('Lounge HDHomeRun')
    for (const name of [
      'Recordings',
      'Reception',
      'Statistics',
      'Sessions',
      'Channels',
      'Support',
      'Settings',
    ]) {
      await click(name)
    }
    expect(host.isFormShown).toBe(true)
    expect(host.save()).toEqual([
      { platform: 'HDHomeRun', ...sample.config },
    ])
  })

  it('gives a new user the first settings, and opens the settings', async () => {
    const { click, host } = await open({ config: undefined })
    await click('Continue →')
    expect(host.isFormShown).toBe(true)
    expect(host.save()).toEqual([
      { platform: 'HDHomeRun', name: 'HDHomeRun' },
    ])
  })
})

describe('the dashboard', () => {
  it('asks the plugin on the port from the settings', async () => {
    const answer = vi.fn(sample.requests['/snapshot'])
    const { page } = await open({
      requests: { '/snapshot': answer },
    })
    expect(answer).toHaveBeenCalledWith({ dashboardEnabled: true, port: 8600 })
    expect(page.find('#hd-open').attributes('href')).toBe('http://localhost:8600/')
  })

  it('uses the normal port when there is none in the settings, and has no link when the web page is off', async () => {
    const answer = vi.fn(sample.requests['/snapshot'])
    const { page } = await open({
      config: {
        name: 'HDHomeRun',
        dashboard: { enabled: false },
      },
      requests: { '/snapshot': answer },
    })
    expect(answer).toHaveBeenCalledWith({ dashboardEnabled: false, port: 8588 })
    expect((page.find('#hd-open').element as HTMLElement).style.display).toBe('none')
  })

  it('follows the theme of the homebridge ui', async () => {
    const { page } = await open()
    expect(page.find('.hdhr').attributes('data-theme')).toBe('light')
    expect(page.find('img[src="icon.svg"]').exists()).toBe(false)
  })

  it.each([
    ['Live', 'Tuner 1'],
    ['Recordings', 'Channels DVR not connected'],
    ['Reception', 'Reception per channel'],
    ['Statistics', 'Tuner Hours per Day'],
    ['Sessions', 'Watched on'],
    ['Channels', '2 channels'],
  ])('has the part %s', async (name, words) => {
    const { click, text } = await open()
    await click(name)
    expect(text()).toContain(words)
  })

  it('works out the price with the settings', async () => {
    const { click, text } = await open()
    await click('Statistics')
    // 40 Wh at 0.30 per kWh
    expect(text()).toContain('$0.01')
  })

  it('resets the statistics on the second click', async () => {
    const reset = vi.fn(sample.requests['/reset-stats'])
    const { click, host } = await open({
      requests: { '/reset-stats': reset },
    })
    await click('Statistics')
    await click('Reset Statistics')
    expect(reset).not.toHaveBeenCalled()
    await click('Sure? Click again')
    expect(reset).toHaveBeenCalledWith({ dashboardEnabled: true, port: 8600 })
    expect(host.toasts).toMatchObject([
      { message: 'Statistics reset', type: 'success' },
    ])
  })

  it('asks again every 4 seconds, but not while another tab is open', async () => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval'],
    })
    const answer = vi.fn((): any => snapshot)
    const { click } = await open({
      requests: { '/snapshot': answer },
    })
    vi.advanceTimersByTime(4000)
    await flushPromises()
    expect(answer).toHaveBeenCalledTimes(2)
    await click('Settings')
    vi.advanceTimersByTime(20000)
    await flushPromises()
    expect(answer).toHaveBeenCalledTimes(2)
    await click('Dashboard')
    vi.advanceTimersByTime(4000)
    await flushPromises()
    expect(answer).toHaveBeenCalledTimes(3)
  })

  it('stops when the page is gone', async () => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval'],
    })
    const answer = vi.fn((): any => snapshot)
    const { page } = await open({
      requests: { '/snapshot': answer },
    })
    page.unmount()
    openPages = []
    vi.advanceTimersByTime(20000)
    await flushPromises()
    expect(answer).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('shows names from the network as text', async () => {
    const mark = '<img src=x class="bad">'
    const { page, text } = await open({
      requests: {
        '/snapshot': () => ({
          ...snapshot,
          devices: [
            { ...snapshot.devices[0], name: mark },
          ],
        }),
      },
    })
    expect(text()).toContain(mark)
    expect(page.find('.bad').exists()).toBe(false)
  })
})

describe('find devices', () => {
  it('adds a device that is not in the settings yet, and keeps the other one as it is', async () => {
    const { click, host, page, text } = await open()
    await click('Settings')
    await click('Search')
    expect(text()).toContain('HDHomeRun DUO HDHR5-2DTID 1050ABCD · 192.168.1.30 · 2 tuners · Firmware 20250815Added')
    await click('Add HDHomeRun FLEX')
    expect(page.findAll('.list-group .badge')).toHaveLength(2)
    expect(host.save()).toEqual([
      {
        platform: 'HDHomeRun',
        ...sample.config,
        devices: [
          ...sample.config.devices,
          { name: 'HDHomeRun FLEX', deviceId: '1060ABCD', host: '192.168.1.31' },
        ],
      },
    ])
  })

  it('knows a device by its id, also when its address changed', async () => {
    const { click, page } = await open({
      config: {
        name: 'HDHomeRun',
        devices: [
          { deviceId: '1050abcd', host: '192.168.1.99' },
        ],
      },
    })
    await click('Settings')
    await click('Search')
    expect(page.findAll('.list-group .badge')).toHaveLength(1)
  })

  it('tests one address', async () => {
    const probe = vi.fn(sample.requests['/probe'])
    const { box, click, host, text } = await open({
      config: { name: 'HDHomeRun' },
      requests: { '/probe': probe },
    })
    await click('Settings')
    await box('Address').setValue(' 192.168.1.40 ')
    await click('Test')
    expect(probe).toHaveBeenCalledWith({ host: '192.168.1.40' })
    expect(text()).toContain('HDHomeRun EXPAND HDHR3-4DCID 1070ABCD · 192.168.1.40 · 3 tuners')
    await click('Add HDHomeRun EXPAND')
    expect(host.save()[0].devices).toEqual([
      { name: 'HDHomeRun EXPAND', deviceId: '1070ABCD', host: '192.168.1.40' },
    ])

    probe.mockReturnValueOnce({ error: 'timed out', ok: false })
    await click('Test')
    expect(host.toasts.at(-1)).toMatchObject({ message: 'No HDHomeRun at 192.168.1.40: timed out', type: 'error' })
  })

  it('says so when nothing answers, and when the search fails', async () => {
    const answer = vi.fn((): any => [])
    const { click, host, text } = await open({
      requests: { '/discover': answer },
    })
    await click('Settings')
    await click('Search')
    expect(text()).toContain('No HDHomeRun answered')
    answer.mockImplementationOnce(() => {
      throw new Error('no network')
    })
    await click('Search')
    expect(host.toasts).toMatchObject([
      { message: 'Search failed: no network', type: 'error' },
    ])
  })
})
