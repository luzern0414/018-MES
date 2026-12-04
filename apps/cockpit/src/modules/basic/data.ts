/*
 * 基础数据的取数：产品、物料、工艺路线、检验模板都来自 MES 仓库，检验模板另合并本地保存的新版本。
 * 工单下达后固定采用当时的路线与检验模板版本，这里只展示固定版本与当前最新版本的对照。
 */
import type { Material, MesState, Route, Template } from '../../data/mes'
import { currentTemplates } from './store'

/** 关键件按单件追溯，其余管路与套件按批次追溯 */
export const traceUnit = (m: Material) => (m.keyPart ? '单件' : '批次')

export const versionText = (v: number) => `版本 ${v}`

export const requiredText = (r: Route) => {
  const nos = r.steps.filter((s) => s.requiredInspection).map((s) => `第${s.no}道`)
  return nos.length ? nos.join('、') : '无'
}

export const templatesNow = (data: MesState): Template[] => currentTemplates(data.templates)

/** 采用某份路线或检验模板的工单，附固定版本 */
export function ordersUsing(data: MesState, kind: 'route' | 'template', id: string) {
  return data.workOrders
    .filter((w) => w.snapshot && (kind === 'route' ? w.snapshot.route.id === id : w.snapshot.template.id === id))
    .map((w) => ({ id: w.id, machineNo: w.machineNo, status: w.status, pinned: kind === 'route' ? w.snapshot!.routeVersion : w.snapshot!.templateVersion }))
}

export const toneOfOrder: Record<string, 'run' | 'idle' | 'maint' | 'fault' | 'info'> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }
