import { computed } from 'vue'
import { personLabel } from '../../data/people'
import type { Tone } from '../../framework/types'
import { useMesStore } from '../../stores/mes'
import { CONTRACTS, customerOf } from '../sales/data'
import { addMonths, serviceStatus, SERVICE_ORDERS, stageCount, starText, STEP_DONE_TEXT, WARRANTY_MONTHS, type ServiceStatus } from './data'

/* 售后模块的展示整理：整机、客户、质保、关键件件号与检验摘要都由共享记录和销售合同算出。 */

export const SERVICE_TONE: Record<ServiceStatus, Tone> = { 待响应: 'fault', 服务中: 'info', 待评价: 'maint', 已关闭: 'run' }

const pad3 = (n: number) => String(n).padStart(3, '0')

export function useAftersaleModel() {
  const mes = useMesStore()

  /** 整机所属客户：整机编号到工单，工单到合同，合同到客户 */
  const customerOfMachine = (machineNo: string) => {
    const wo = mes.data.workOrders.find((w) => w.machineNo === machineNo)
    const c = wo ? CONTRACTS.find((x) => x.workOrderId === wo.id) : undefined
    return { wo, contract: c, customer: c ? (customerOf(c.customerId)?.name ?? '—') : '—' }
  }

  const orders = computed(() =>
    SERVICE_ORDERS.map((o) => {
      const n = stageCount(o)
      return {
        no: o.no,
        raw: o,
        machineNo: o.machineNo,
        customer: customerOfMachine(o.machineNo).customer,
        problem: o.problem,
        responder: o.responder ? personLabel(o.responder) : '',
        progress: n / 5,
        progressText: `${STEP_DONE_TEXT[n - 1]} ${n}/5`,
        rating: starText(o.rating),
        status: serviceStatus(o),
        reportedAt: o.reportedAt,
      }
    }),
  )

  /** 已交付整机：合同有发货日期，对应工单已完成 */
  const cards = computed(() =>
    CONTRACTS.filter((c) => c.shipDate)
      .map((c) => {
        const wo = mes.rules.workOrder(c.workOrderId)
        if (!wo || wo.status !== '已完成' || !wo.completedAt) return null
        const made = wo.completedAt.slice(0, 10)
        const expire = addMonths(made, WARRANTY_MONTHS)
        const product = mes.data.products.find((p) => p.id === wo.productId)
        const kp = mes.rules.keyParts(wo)
        return {
          machineNo: wo.machineNo,
          workOrderId: wo.id,
          product: product?.name ?? '—',
          model: wo.machineNo.split('-')[0],
          customer: customerOf(c.customerId)?.name ?? '—',
          madeDate: made,
          shipDate: c.shipDate!,
          expire,
          warranty: mes.today <= expire ? '质保期内' : '已过保',
          keyParts: `${kp.registered}/${kp.total}`,
          inspection: mes.rules.inspectionState(wo) ?? '—',
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
  )

  /**
   * 关键件件号：<物料编号>-<年份>-<流水>。
   * 同一种关键件在同一年内按领料时间先后依次编流水号（同一时间按领料记录编号），三位数字；
   * 整机的件号由登记到该整机的领料记录决定，管件按批次追溯，不在其中。
   */
  const keyPartsOf = (machineNo: string) => {
    const keyIds = new Set(mes.data.materials.filter((m) => m.keyPart).map((m) => m.id))
    const sorted = mes.data.issues.filter((i) => keyIds.has(i.materialId)).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
    const counter = new Map<string, number>()
    const out: Array<{ key: string; materialId: string; name: string; partNo: string; at: string; by: string }> = []
    for (const i of sorted) {
      const year = i.at.slice(0, 4)
      for (let u = 0; u < i.qty; u++) {
        const k = `${i.materialId}-${year}`
        const seq = (counter.get(k) ?? 0) + 1
        counter.set(k, seq)
        if (i.machineNo === machineNo) {
          out.push({ key: `${i.id}-${u}`, materialId: i.materialId, name: mes.data.materials.find((m) => m.id === i.materialId)?.name ?? i.materialId, partNo: `${i.materialId}-${year}-${pad3(seq)}`, at: i.at, by: i.by })
        }
      }
    }
    return out.sort((a, b) => a.materialId.localeCompare(b.materialId, 'en', { numeric: true }))
  }

  return { mes, orders, cards, customerOfMachine, keyPartsOf }
}

export type OrderRow = ReturnType<typeof useAftersaleModel>['orders']['value'][number]
export type CardRow = ReturnType<typeof useAftersaleModel>['cards']['value'][number]
