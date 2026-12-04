import type { RouteRecordRaw } from 'vue-router'

// 系统配置模块的路由：路径与导航树一致
const routes: RouteRecordRaw[] = [
  { path: '/system/departments', component: () => import('./pages/DepartmentsList.vue') },
  { path: '/system/users', component: () => import('./pages/UsersList.vue') },
  { path: '/system/factories', component: () => import('./pages/FactoriesPage.vue') },
  { path: '/system/logs', component: () => import('./pages/LogsList.vue') },
  { path: '/system/messages', component: () => import('./pages/MessagesList.vue') },
]
export default routes
