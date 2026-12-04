import type { RouteRecordRaw } from 'vue-router'

// 设备管理模块的路由：路径与导航树一致，详情与填写页用列表路径加后缀；报修登记要排在报修详情之前
const routes: RouteRecordRaw[] = [
  { path: '/equipment/stations', component: () => import('./pages/StationsList.vue') },
  { path: '/equipment/stations/:id', component: () => import('./pages/StationDetail.vue'), meta: { crumb: '详情' } },
  { path: '/equipment/patrol', component: () => import('./pages/PatrolList.vue') },
  { path: '/equipment/repairs', component: () => import('./pages/RepairsList.vue') },
  { path: '/equipment/repairs/new', component: () => import('./pages/RepairNew.vue'), meta: { crumb: '报修登记' } },
  { path: '/equipment/repairs/:id', component: () => import('./pages/RepairDetail.vue'), meta: { crumb: '详情' } },
]
export default routes
