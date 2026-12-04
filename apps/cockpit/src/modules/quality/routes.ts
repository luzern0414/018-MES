import type { RouteRecordRaw } from 'vue-router'

// 质量管理模块的路由：路径与导航树一致，详情与填写页用列表路径加后缀
const routes: RouteRecordRaw[] = [
  { path: '/quality/inspections', component: () => import('./pages/InspectionsList.vue') },
  { path: '/quality/inspections/new', component: () => import('./pages/InspectionForm.vue'), meta: { crumb: '录入检验' } },
  { path: '/quality/inspections/:id', component: () => import('./pages/InspectionDetail.vue'), meta: { crumb: '详情' } },
  { path: '/quality/exceptions', component: () => import('./pages/ExceptionsList.vue') },
  { path: '/quality/exceptions/new', component: () => import('./pages/ExceptionForm.vue'), meta: { crumb: '登记异常' } },
  { path: '/quality/exceptions/:id', component: () => import('./pages/ExceptionDetail.vue'), meta: { crumb: '详情' } },
  { path: '/quality/exceptions/:id/handle', component: () => import('./pages/ExceptionHandle.vue'), meta: { crumb: '处理' } },
  { path: '/quality/exceptions/:id/review', component: () => import('./pages/ExceptionReview.vue'), meta: { crumb: '复核' } },
  { path: '/quality/defects', component: () => import('./pages/DefectsList.vue') },
  { path: '/quality/lean', component: () => import('./pages/LeanList.vue') },
  { path: '/quality/lean/:id', component: () => import('./pages/LeanDetail.vue'), meta: { crumb: '详情' } },
  { path: '/quality/trace', component: () => import('./pages/TracePage.vue') },
]
export default routes
