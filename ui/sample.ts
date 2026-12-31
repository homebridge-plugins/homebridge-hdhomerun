/** Made-up data for the preview and the tests. */

const HOUR = 3600000
const DAY = 24 * HOUR
const now = Date.now()
const ID = '1050ABCD'

const day = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString().slice(0, 10)

function period(days: number) {
  return {
    allBusy: 1200 * days,
    channels: [
      {
        name: 'One',
        key: `${ID}|1`,
        number: '1',
        seconds: 7200 * days,
      },
      {
        name: 'Three',
        key: `${ID}|3`,
        number: '3',
        seconds: 3600 * days,
      },
    ],
    clients: [
      { name: 'Lounge Apple TV', ip: '192.168.1.20', seconds: 7200 * days },
      { ip: '192.168.1.21', seconds: 3600 * days },
    ],
    days,
    devices: {
      [ID]: {
        name: 'Lounge HDHomeRun',
        allBusy: 1200 * days,
        peak: 2,
        seconds: 10800 * days,
        tuners: { 0: 7200 * days, 1: 3600 * days },
      },
    },
    onlineSeconds: 0,
    peak: 2,
    seconds: 10800 * days,
    sessions: 3 * days,
  }
}

function reading(quality: number) {
  return {
    lowest: quality - 8,
    samples: 100,
    signalQuality: quality,
    signalStrength: 88,
    symbolQuality: 100,
  }
}

export const snapshot = {
  combined: {
    name: 'TV In Use',
    active: true,
    matter: null,
    on: true,
    reasons: ['Lounge HDHomeRun Tuner 1 · ch 1'],
  },
  connection: 'homekit',
  devices: [
    {
      name: 'Lounge HDHomeRun',
      baseUrl: 'http://192.168.1.30',
      deviceId: ID,
      host: '192.168.1.30',
      info: { FirmwareVersion: '20250815', FriendlyName: 'HDHomeRun DUO', ModelNumber: 'HDHR5-2DT' },
      key: ID,
      lastSeen: now,
      lineupCount: 2,
      online: true,
      tuners: [
        {
          bitrate: 11231084,
          channelName: 'One',
          channelNumber: '1',
          client: '192.168.1.20',
          clientName: 'Lounge Apple TV',
          frequency: 530000000,
          index: 0,
          inUse: true,
          signalQuality: 93,
          signalStrength: 89,
          symbolQuality: 100,
        },
        { index: 1, inUse: false },
      ],
    },
  ],
  energy: {
    periods: {
      all: 2100,
      last30: 2100,
      last7: 500,
      today: 40,
      yesterday: 70,
    },
    pricePerKwh: null,
    watts: 4,
  },
  guide: {},
  history: {},
  lineups: {
    [ID]: [
      {
        AudioCodec: 'HEAAC',
        GuideName: 'One',
        GuideNumber: '1',
        HD: 1,
        VideoCodec: 'H264',
      },
      {
        AudioCodec: 'MPEG',
        GuideName: 'Three',
        GuideNumber: '3',
        VideoCodec: 'MPEG2',
      },
    ],
  },
  online: null,
  open: [
    {
      channelName: 'One',
      channelNumber: '1',
      client: '192.168.1.20',
      clientName: 'Lounge Apple TV',
      device: 'Lounge HDHomeRun',
      deviceId: ID,
      seconds: 1500,
      start: now - 1500000,
      tuner: 0,
    },
  ],
  reception: {
    [ID]: [
      {
        name: 'Three',
        d30: reading(52),
        d7: reading(48),
        frequency: 546000000,
        last: now - HOUR,
        number: '3',
        trend: [55, null, 52, 48],
      },
      {
        name: 'One',
        d30: reading(94),
        d7: reading(95),
        frequency: 530000000,
        last: now,
        number: '1',
        trend: [94, 95, 95, 93],
      },
    ],
  },
  recordings: { status: 'off' },
  sessions: [
    {
      channelName: 'Three',
      channelNumber: '3',
      client: '192.168.1.21',
      device: 'Lounge HDHomeRun',
      deviceId: ID,
      seconds: 3600,
      signalQuality: 52,
      start: now - DAY,
      tuner: 1,
    },
  ],
  stats: {
    daily: Array.from({ length: 30 }, (_, index) => ({
      day: day(29 - index),
      onlineSeconds: 0,
      seconds: 3600 * (1 + (index * 7) % 5),
      sessions: 1 + index % 3,
    })),
    hours: Array.from({ length: 24 }, (_, hour) => hour > 16 && hour < 23
      ? 3600 * (hour - 15)
      : 0),
    periods: {
      all: period(30),
      last30: period(30),
      last7: period(7),
      today: period(1),
      yesterday: period(1),
    },
    since: day(29),
  },
  version: '1.0.0',
}

export default {
  config: {
    name: 'HDHomeRun',
    dashboard: { enabled: true, port: 8600 },
    devices: [
      {
        name: 'Lounge',
        deviceId: ID,
        host: '192.168.1.30',
        tuners: [1],
      },
    ],
    energy: { pricePerKwh: 0.3 },
    homekitLayout: 'separate',
  },
  requests: {
    '/discover': (): any => [
      {
        name: 'HDHomeRun DUO',
        deviceId: ID,
        firmware: '20250815',
        ip: '192.168.1.30',
        model: 'HDHR5-2DT',
        tunerCount: 2,
      },
      {
        name: 'HDHomeRun FLEX',
        deviceId: '1060ABCD',
        firmware: '20250815',
        ip: '192.168.1.31',
        model: 'HDFX-4K',
        tunerCount: 4,
      },
    ],
    '/probe': (): any => ({
      info: {
        DeviceID: '1070abcd',
        FirmwareVersion: '20250815',
        FriendlyName: 'HDHomeRun EXPAND',
        ModelNumber: 'HDHR3-4DC',
        TunerCount: 3,
      },
      ok: true,
    }),
    '/reset-stats': (): any => ({ ok: true }),
    '/snapshot': (): any => snapshot,
  },
}
