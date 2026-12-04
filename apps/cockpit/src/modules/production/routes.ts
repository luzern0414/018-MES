import type { RouteRecordRaw } from 'vue-router'

// 生产管理模块的路由：新增页面时在这里追加，路径与导航树一致
const routes: RouteRecordRaw[] = [
  { path: '/production/orders', component: () => import('./pages/OrdersList.vue') },
  { path: '/production/orders/new', component: () => import('./pages/OrderForm.vue'), meta: { crumb: '创建工单' } },
  { path: '/production/orders/:id', component: () => import('./pages/OrderDetail.vue'), meta: { crumb: '详情' } },
  { path: '/production/orders/:id/edit', component: () => import('./pages/OrderForm.vue'), meta: { crumb: '编辑工单' } },
  { path: '/production/orders/:id/release', component: () => import('./pages/OrderRelease.vue'), meta: { crumb: '下达工单' } },
  { path: '/production/tasks', component: () => import('./pages/TasksList.vue') },
  { path: '/production/tasks/:id/pause', component: () => import('./pages/TaskPause.vue'), meta: { crumb: '暂停任务' } },
  { path: '/production/tasks/:id/report', component: () => import('./pages/TaskReport.vue'), meta: { crumb: '报工任务' } },
  { path: '/production/reports', component: () => import('./pages/ReportsList.vue') },
  { path: '/production/reports/new', component: () => import('./pages/ReportNew.vue'), meta: { crumb: '创建报工' } },
  { path: '/production/bom', component: () => import('./pages/BomPage.vue') },
  { path: '/production/schedule', component: () => import('./pages/SchedulePage.vue') },
  { path: '/production/mrp', component: () => import('./pages/MrpPage.vue') },
]
export default routes
