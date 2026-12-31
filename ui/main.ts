import { definePluginUi, settingsTab, supportTab } from '@bwp91/plugin-ui-kit'

import logo from '../branding/Homebridge_x_HDHomeRun.svg'
import Dashboard from './Dashboard.vue'
import FindDevices from './FindDevices.vue'

export default definePluginUi({
  name: 'homebridge-hdhomerun',
  logo: { src: logo, width: '60%' },
  firstConfig: { name: 'HDHomeRun' },
  opens: 'dashboard',
  tabs: [
    settingsTab({ component: FindDevices, keep: true }),
    {
      id: 'dashboard',
      component: Dashboard,
      keep: true,
      label: 'Dashboard',
    },
    supportTab(),
  ],
})
