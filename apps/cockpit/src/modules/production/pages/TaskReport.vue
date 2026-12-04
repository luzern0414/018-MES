<script setup lang="ts">
import { ElInput, ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Field from '../components/Field.vue'
import Metric from '../components/Metric.vue'
import ReasonList from '../components/ReasonList.vue'
import TaskInfo from '../components/TaskInfo.vue'
import { newRequestId } from '../data'
import '../production.css'

/* 报工：本次数量写在独立页面里；请求编号在页面打开时生成，重复提交只记一次 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const op = computed(() => mes.data.operations.find((o) => o.id === id.value))
const back = computed(() => {
  const b = route.query.back
  return typeof b === 'string' && b.startsWith('/production/') ? b : '/production/tasks'
})

const qtyText = ref('')
const error = ref('')
const failures = ref<string[]>([])
const busy = ref(false)
const requestId = ref(newRequestId())
watch(id, () => {
  qtyText.value = ''
  error.value = ''
  failures.value = []
  requestId.value = newRequestId()
})

const left = computed(() => (op.value ? Math.max(0, op.value.plannedQty - op.value.reportedQty) : 0))

function submit() {
  if (busy.value || !op.value) return
  error.value = ''
  failures.value = []
  const qty = qtyText.value.trim() === '' ? Number.NaN : Number(qtyText.value)
  if (!(Number.isInteger(qty) && qty > 0)) {
    error.value = '本次数量须为大于 0 的整数'
    return
  }
  busy.value = true
  // 同一个请求编号已经记过数，直接当作成功，不重复记数
  const done = mes.data.reports.some((r) => r.requestId === requestId.value)
  const errs = done ? [] : mes.report(op.value.id, qty, requestId.value)
  if (errs.length) {
    busy.value = false
    if (errs[0].includes('数量')) error.value = errs[0]
    else failures.value = errs
    return
  }
  ElMessage.success(`${op.value.name}报工 ${qty} 件`)
  void router.push(back.value)
}
</script>

<template>
  <DetailLayout v-if="op" :title="`报工任务 ${op.id}`" :back-to="back">
    <Section title="任务信息"><TaskInfo :op-id="op.id" /></Section>

    <form novalidate @submit.prevent="submit">
      <Section title="本次报工">
        <p v-if="op.status !== '进行中'" class="pd-empty">任务{{ op.status }}，只能对进行中的任务报工</p>
        <template v-else>
          <div class="pd-stats">
            <Metric flat :value="op.plannedQty" name="计划数" unit="件" />
            <Metric flat :value="op.reportedQty" name="已报数" unit="件" />
            <Metric flat :value="left" name="还可报" unit="件" />
          </div>
          <Field label="本次数量" :error="error">
            <ElInput v-model="qtyText" aria-label="本次数量" inputmode="numeric" placeholder="本次完成的件数" />
          </Field>
          <ReasonList v-if="failures.length" :items="failures" label="报工失败原因" />
        </template>
        <div class="pd-foot">
          <Btn :to="back">取消</Btn>
          <Btn v-if="op.status === '进行中'" primary submit :disabled="busy">提交报工</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>

  <DetailLayout v-else title="任务不存在" back-to="/production/tasks">
    <p class="pd-missing">没有找到任务 {{ id }}</p>
  </DetailLayout>
</template>
