import { computed } from 'vue'
import { type OpStatus, type WoStatus, type WorkOrder } from '../../data/mes'
import type { Tone } from '../../framework/types'
import { personLabel } from '../../data/people'
import { useMesStore } from '../../stores/mes'
import { contractOf, contractStatus, CONTRACTS, CUSTOMERS, customerOf, INVOICES, invoiceStatus, yuan, type Contract, type ContractStatus, type Invoice } from './data'

/* 销售模块的展示整理：合同与工单、发票、客户的关联都在这里算出，页面只负责呈现。 */

export const CONTRACT_TONE: Record<ContractStatus, Tone> = { 执行中: 'info', 待发货: 'maint', 已交付: 'run', 已取消: 'idle' }
export const WO_TONE: Record<WoStatus, Tone> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }
export const OP_TONE: Record<OpStatus, Tone> = { 未开始: 'idle', 进行中: 'info', 已暂停: 'maint', 已完成: 'run' }
export const INVOICE_TONE: Record<string, Tone> = { 待开票: 'idle', 已开票: 'info', 已回款: 'run' }

const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一']
export const stepText = (no: number, name: string) => `第${CN[no] ?? no}道 ${name}`

export interface StepView {
  no: number
  name: string
  status: OpStatus
}

export function useSalesModel() {
  const mes = useMesStore()

  /** 工序列表：已下达的工单取工序记录，草稿工单没有工序记录，按工艺路线列出并全部未开始 */
  const stepsOf = (w: WorkOrder | undefined): StepView[] => {
    if (!w) return []
    const ops = mes.rules.opsOf(w.id)
    if (ops.length) return ops.map((o) => ({ no: o.stepNo, name: o.name, status: o.status }))
    return (w.snapshot?.route.steps ?? mes.data.routes[0].steps).map((s) => ({ no: s.no, name: s.name, status: '未开始' as OpStatus }))
  }

  const invoicesOf = (c: Contract) =>
    INVOICES.filter((i) => i.contractNo === c.no).map((i: Invoice) => ({ ...i, status: invoiceStatus(i), customer: customerOf(c.customerId)?.name ?? '—' }))

  const money = (c: Contract) => {
    const list = invoicesOf(c)
    const issued = list.filter((i) => i.status !== '待开票').reduce((s, i) => s + i.amount, 0)
    const paid = list.filter((i) => i.status === '已回款').reduce((s, i) => s + i.amount, 0)
    return { issued, paid, unissued: c.amount - issued, unpaid: issued - paid }
  }

  const contracts = computed(() =>
    CONTRACTS.map((c) => {
      const wo = mes.rules.workOrder(c.workOrderId)
      const prog = wo ? mes.rules.progress(wo) : { done: 0, total: 0 }
      const cust = customerOf(c.customerId)
      const m = money(c)
      return {
        no: c.no,
        raw: c,
        customerId: c.customerId,
        customer: cust?.name ?? '—',
        amount: c.amount,
        signDate: c.signDate,
        deliveryDate: c.deliveryDate,
        shipDate: c.shipDate ?? '',
        workOrderId: c.workOrderId,
        machineNo: wo?.machineNo ?? '—',
        prodStatus: wo?.status ?? '—',
        status: contractStatus(c, wo?.status),
        progress: prog,
        issued: m.issued,
        paid: m.paid,
        seller: personLabel(c.salesCode),
      }
    }),
  )

  const customers = computed(() =>
    CUSTOMERS.map((k) => {
      const mine = contracts.value.filter((c) => c.customerId === k.id && c.status !== '已取消')
      return {
        id: k.id,
        name: k.name,
        region: k.region,
        contactRole: k.contactRole,
        seller: personLabel(k.salesCode),
        count: mine.length,
        total: mine.reduce((s, c) => s + c.amount, 0),
        active: mine.filter((c) => c.status === '执行中' || c.status === '待发货').length,
      }
    }),
  )

  const contract = (no: string) => contracts.value.find((c) => c.no === no)

  const invoiceRows = computed(() =>
    INVOICES.map((i) => {
      const c = contractOf(i.contractNo)
      return { ...i, customer: c ? (customerOf(c.customerId)?.name ?? '—') : '—', issuedDate: i.issuedDate ?? '', paidDate: i.paidDate ?? '', status: invoiceStatus(i) }
    }),
  )

  /** 当前工序与工位：进行中或暂停的工序优先，其次第一道未开始的工序；全部完成时显示整机检验或完工 */
  const current = (w: WorkOrder | undefined) => {
    const none = { text: '—', station: '—', tag: '' }
    if (!w) return none
    const ops = mes.rules.opsOf(w.id)
    if (!ops.length) return { text: '未下达', station: '—', tag: '' }
    const stationName = (id: string | null) => mes.rules.station(id)?.name ?? '—'
    const cur = ops.find((o) => o.status === '进行中' || o.status === '已暂停') ?? ops.find((o) => o.status === '未开始')
    if (!cur) return { text: w.status === '已完成' ? '全部工序完成' : '待整机检验', station: stationName(ops[ops.length - 1].workstationId), tag: '' }
    return { text: stepText(cur.stepNo, cur.name), station: stationName(cur.workstationId), tag: cur.status === '已暂停' ? '已暂停' : cur.status === '未开始' ? '待开工' : '' }
  }

  /** 最近动态：该整机最新的一条记录 */
  const latest = (w: WorkOrder | undefined) => {
    const e = w ? mes.rules.timeline(w.machineNo)[0] : undefined
    return e ? `${e.at} ${e.action}${e.detail ? ` ${e.detail}` : ''}` : '—'
  }

  return { mes, contracts, customers, contract, invoicesOf, invoiceRows, money, stepsOf, current, latest, contractOf, yuan }
}

export type ContractRow = ReturnType<typeof useSalesModel>['contracts']['value'][number]
