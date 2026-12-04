<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { STATION_SHORT, type WorkOrder } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'

const mes = useMesStore()

/* 每张工单一行：工序进度按工位分段，每段的完成比例来自该段工序的完成数 */
const rows = computed(() =>
  mes.data.workOrders.map((w: WorkOrder) => {
    const R = mes.rules
    const ops = R.opsOf(w.id)
    const prog = R.progress(w)
    const legs = R.route(w).map((leg) => {
      const done = leg.steps.filter((n) => ops.find((o) => o.stepNo === n)?.status === '已完成').length
      return { label: STATION_SHORT[leg.stationId] ?? leg.stationId, percent: Math.round((done / leg.steps.length) * 100) }
    })
    const d = R.delay(w, mes.today)
    return {
      id: w.id,
      machineNo: w.machineNo,
      product: '五轴龙门加工中心',
      priority: w.priority,
      status: w.status,
      qty: w.qty,
      legs,
      progress: prog.total ? prog.done / prog.total : 0,
      progressText: prog.total ? `${prog.done}/${prog.total} 道` : '未下达',
      planStart: w.planStart,
      planEnd: w.planEnd,
      createdAt: w.createdAt,
      delay: d ? `${d.kind}${d.days}天` : '',
    }
  }),
)

type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '工单编号', kind: 'link', sortable: true, width: 120, to: (r) => `/production/orders/${r.id}`, badge: (r) => (r.delay ? { text: '延期', tone: 'fault' } : null) },
  { key: 'machineNo', label: '整机编号', sortable: true, width: 150 },
  { key: 'product', label: '产品名称', width: 160 },
  { key: 'priority', label: '优先级', kind: 'tag', width: 90, tones: { 高: 'fault', 中: 'maint', 低: 'idle' } },
  { key: 'status', label: '状态', kind: 'tag', width: 100, sortable: true, tones: { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' } },
  { key: 'qty', label: '计划数', kind: 'num', width: 90 },
  { key: 'legs', label: '工序进度', kind: 'steps', width: 420 },
  { key: 'progress', label: '完成工序', kind: 'progress', width: 190, format: (r) => r.progressText, sortable: true },
  { key: 'planStart', label: '计划开始', sortable: true, width: 120 },
  { key: 'planEnd', label: '计划结束', sortable: true, width: 120 },
  { key: 'delay', label: '延期情况', width: 130, hidden: true },
  { key: 'createdAt', label: '下单时间', sortable: true, width: 160, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'production-orders',
  title: '工单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['草稿', '待开工', '进行中', '待检验', '已完成'],
  searchKeys: ['id', 'machineNo', 'product'],
  searchPlaceholder: '搜工单号或整机编号',
  filters: [{ key: 'priority', label: '优先级', options: ['高', '中', '低'] }],
  rowActions: [
    { label: '查看', to: (r) => `/production/orders/${r.id}` },
    { label: '编辑', to: (r) => `/production/orders/${r.id}/edit`, show: (r) => r.status === '草稿' },
    { label: '下达', to: (r) => `/production/orders/${r.id}/release`, show: (r) => r.status === '草稿' },
  ],
  createTo: '/production/orders/new',
  createLabel: '创建工单',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
