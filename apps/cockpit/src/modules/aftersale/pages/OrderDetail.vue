<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import TimeLine, { type TimeItem } from '../components/TimeLine.vue'
import { personLabel } from '../../../data/people'
import { SERVICE_STEPS, stageCount, starText } from '../data'
import { SERVICE_TONE, useAftersaleModel } from '../model'

const route = useRoute()
const { orders } = useAftersaleModel()

const row = computed(() => orders.value.find((o) => o.no === String(route.params.id)))

const info = computed<Fact[]>(() => {
  const r = row.value
  if (!r) return []
  const o = r.raw
  return [
    { label: '售后单号', value: r.no },
    { label: '状态', value: r.status, tone: SERVICE_TONE[r.status] },
    { label: '整机编号', value: r.machineNo, to: `/aftersale/cards/${r.machineNo}` },
    { label: '客户', value: r.customer },
    { label: '报修人角色', value: `${r.customer} ${o.reporterRole}` },
    { label: '问题描述', value: r.problem },
    { label: '响应人', value: r.responder },
    { label: '客户评价', value: starText(o.rating) },
    { label: '评价内容', value: o.comment },
    { label: '处理结果', value: o.result },
  ]
})

/* 五个节点按顺序列出：已发生的带时间和人，下一个为进行中，其后为未开始 */
const flow = computed<TimeItem[]>(() => {
  const r = row.value
  if (!r) return []
  const o = r.raw
  const n = stageCount(o)
  const times = [o.reportedAt, o.respondedAt, o.visitedAt, o.doneAt, o.ratedAt]
  const client = `${r.customer} ${o.reporterRole}`
  const staff = o.responder ? personLabel(o.responder) : ''
  const who = [client, staff, staff, staff, client]
  const notes = [o.problem, '', '', o.result ?? '', o.rating ? `${starText(o.rating)} ${o.comment ?? ''}`.trim() : '']
  return SERVICE_STEPS.map((name, i) => ({
    key: name,
    at: times[i] || '—',
    who: i < n ? who[i] : '',
    title: name,
    tag: i < n ? '已完成' : i === n ? '进行中' : '未开始',
    tone: i < n ? ('run' as const) : i === n ? ('info' as const) : ('idle' as const),
    note: i < n ? notes[i] : '',
  }))
})
</script>

<template>
  <DetailLayout :title="row ? row.no : '售后工单不存在'" back-to="/aftersale/orders">
    <template v-if="row">
      <Section title="服务信息"><Facts :items="info" /></Section>
      <Section title="服务流程"><TimeLine :items="flow" label="服务流程时间线" /></Section>
    </template>
    <Section v-else title="服务信息"><p class="none">没有找到该售后工单</p></Section>
  </DetailLayout>
</template>

<style scoped>
.none {
  margin: 0;
  color: var(--ink-2);
}
</style>
