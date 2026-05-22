// vue-router config — the five hub views. Hash history is used so the SPA
// works under the backend StaticFiles mount with no server-side rewrite rules.
import { createRouter, createWebHashHistory } from 'vue-router'

import WorkspaceView from './views/WorkspaceView.vue'
import RouterGatewayView from './views/RouterGatewayView.vue'
import SequenceCommanderView from './views/SequenceCommanderView.vue'
import MemoryVaultView from './views/MemoryVaultView.vue'
import SystemHealthView from './views/SystemHealthView.vue'
import LabView from './views/LabView.vue'

export const routes = [
  { path: '/', name: 'workspace', component: WorkspaceView },
  { path: '/router', name: 'router-gateway', component: RouterGatewayView },
  {
    path: '/sequences',
    name: 'sequence-commander',
    component: SequenceCommanderView,
  },
  { path: '/memory', name: 'memory-vault', component: MemoryVaultView },
  { path: '/health', name: 'system-health', component: SystemHealthView },
  { path: '/lab', name: 'ast-lab', component: LabView },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})
