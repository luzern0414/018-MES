<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useSalesModel } from '../model'

const { mes, contracts, current, latest } = useSalesModel()

/* 在执行的合同每份一行：进度、当前工序与工位、延期与最近动态都取自工单与记录 */
const rows = computed(() =>
  contracts.value
    .filter((c) => c.status === '执行中' || c.status === '待发货')
    .map((c) => {
      const wo = mes.rules.workOrder(c.workOrderId)
      const cur = current(wo)
      const d = wo ? mes.rules.delay(wo, mes.today) : null
      return {
        no: c.no,
        customer: c.customer,
        machineNo: c.machineNo,
        progress: c.progress.total ? c.progress.done / c.progress.total : 0,
        progressText: c.progress.total ? `${c.progress.done}/${c.progress.total} 道` : '未下达',
        op: cur.text,
        opTag: cur.tag,
        station: cur.station,
        planEnd: wo?.planEnd ?? '—',
        deliveryDate: c.deliveryDate,
        delay: d ? `${d.kind}${d.days}天` : '按期',
        delayed: !!d,
        latest: latest(wo),
      }
    }),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'no', label: '合同编号', kind: 'link', sortable: true, width: 130, to: (r) => `/sales/follow/${r.no}` },
  { key: 'customer', label: '客户', sortable: true, width: 90 },
  { key: 'machineNo', label: '整机编号', sortable: true, width: 140 },
  { key: 'progress', label: '生产进度', kind: 'progress', sortable: true, width: 180, format: (r) => r.progressText },
  { key: 'op', label: '当前工序', width: 220, badge: (r) => (r.opTag ? { text: r.opTag, tone: r.opTag === '已暂停' ? 'maint' : 'info' } : null) },
  { key: 'station', label: '当前工位', width: 130 },
  { key: 'planEnd', label: '计划交期', sortable: true, width: 150, badge: (r) => (r.delayed ? { text: '延期', tone: 'fault' } : null) },
  { key: 'delay', label: '延期情况', width: 130, hidden: true },
  { key: 'deliveryDate', label: '合同交货日期', sortable: true, width: 140, hidden: true },
  { key: 'latest', label: '最近动态', width: 330 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'sales-follow',
  title: '客户跟单',
  rows: rows.value,
  rowKey: 'no',
  columns,
  searchKeys: ['no', 'customer', 'machineNo'],
  searchPlaceholder: '搜合同编号或整机编号',
  filters: [{ key: 'delay', label: '延期情况', options: [...new Set(rows.value.map((r) => r.delay))] }],
  rowActions: [{ label: '进度页', to: (r) => `/sales/follow/${r.no}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
