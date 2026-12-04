<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Field from '../components/Field.vue'
import Metric from '../components/Metric.vue'
import ReasonList from '../components/ReasonList.vue'
import { newRequestId, opTitle } from '../data'
import '../production.css'

/* 创建报工：选工单和进行中的工序，填本次数量；请求编号保证重复提交不重复记数 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const running = computed(() => mes.data.operations.filter((o) => o.status === '进行中'))
const orderIds = computed(() => [...new Set(running.value.map((o) => o.workOrderId))])
const orderLabel = (wid: string) => `${wid} ${mes.rules.workOrder(wid)?.machineNo ?? ''}`
const opsOfOrder = computed(() => running.value.filter((o) => o.workOrderId === workOrderId.value))

const fromQuery = typeof route.query.op === 'string' ? running.value.find((o) => o.id === route.query.op) : undefined
const workOrderId = ref(fromQuery?.workOrderId ?? orderIds.value[0] ?? '')
const opId = ref(fromQuery?.id ?? opsOfOrder.value[0]?.id ?? '')
const qtyText = ref('')
const errors = ref<Record<string, string>>({})
const failures = ref<string[]>([])
const busy = ref(false)
const requestId = ref(newRequestId())

watch(workOrderId, () => {
  if (!opsOfOrder.value.some((o) => o.id === opId.value)) opId.value = opsOfOrder.value[0]?.id ?? ''
})

const op = computed(() => mes.data.operations.find((o) => o.id === opId.value))
const left = computed(() => (op.value ? Math.max(0, op.value.plannedQty - op.value.reportedQty) : 0))
const opLabel = (o: (typeof running.value)[number]) => `${opTitle(o)} ${o.workstationId ? (STATION_SHORT[o.workstationId] ?? '') : ''}`.trim()

function submit() {
  if (busy.value) return
  errors.value = {}
  failures.value = []
  if (!workOrderId.value) errors.value.workOrderId = '请选择工单'
  if (!opId.value) errors.value.opId = '请选择进行中的工序'
  const qty = qtyText.value.trim() === '' ? Number.NaN : Number(qtyText.value)
  if (!(Number.isInteger(qty) && qty > 0)) errors.value.qty = '本次数量须为大于 0 的整数'
  if (Object.keys(errors.value).length) return
  busy.value = true
  const done = mes.data.reports.some((r) => r.requestId === requestId.value)
  const errs = done ? [] : mes.report(opId.value, qty, requestId.value)
  if (errs.length) {
    busy.value = false
    if (errs[0].includes('数量')) errors.value.qty = errs[0]
    else failures.value = errs
    return
  }
  ElMessage.success(`报工 ${qty} 件`)
  void router.push('/production/reports')
}
</script>

<template>
  <DetailLayout title="创建报工" back-to="/production/reports">
    <form novalidate @submit.prevent="submit">
      <Section title="报工信息">
        <p v-if="!orderIds.length" class="pd-empty">没有进行中的工序，不能报工</p>
        <template v-else>
          <div class="pd-form">
            <Field label="工单" :error="errors.workOrderId">
              <ElSelect v-model="workOrderId" aria-label="工单" class="pd-select" placeholder="选择工单">
                <ElOption v-for="wid in orderIds" :key="wid" :value="wid" :label="orderLabel(wid)" />
              </ElSelect>
            </Field>
            <Field label="进行中的工序" :error="errors.opId">
              <ElSelect v-model="opId" aria-label="进行中的工序" class="pd-select" placeholder="选择工序">
                <ElOption v-for="o in opsOfOrder" :key="o.id" :value="o.id" :label="opLabel(o)" />
              </ElSelect>
            </Field>
          </div>
          <div v-if="op" class="pd-stats stats-gap">
            <Metric flat :value="op.plannedQty" name="计划数" unit="件" />
            <Metric flat :value="op.reportedQty" name="已报数" unit="件" />
            <Metric flat :value="left" name="还可报" unit="件" />
          </div>
          <Field label="本次数量" :error="errors.qty">
            <ElInput v-model="qtyText" aria-label="本次数量" inputmode="numeric" placeholder="本次完成的件数" />
          </Field>
          <ReasonList v-if="failures.length" :items="failures" label="报工失败原因" />
        </template>
        <div class="pd-foot">
          <Btn to="/production/reports">取消</Btn>
          <Btn v-if="orderIds.length" primary submit :disabled="busy">提交报工</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>
</template>

<style scoped>
.stats-gap {
  margin-top: var(--sp-4);
}
</style>
