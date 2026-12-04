<script setup lang="ts">
import { ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import KeyValues, { type KeyValue } from '../components/KeyValues.vue'
import ReasonList from '../components/ReasonList.vue'
import { DEFAULT_STATIONS, WO_TONE } from '../data'
import '../production.css'

/* 下达与分配工位：十一道工序各选一个工位，默认取路线惯例；冲突和缺项由仓库逐条给出 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()
const R = computed(() => mes.rules)

const id = computed(() => String(route.params.id))
const w = computed(() => mes.data.workOrders.find((x) => x.id === id.value))
const steps = computed(() => mes.data.routes[0]?.steps ?? [])
const stations = computed(() => mes.data.workstations)

const assign = reactive<Record<number, string>>({})
const issues = ref<string[]>([])
const busy = ref(false)

function init() {
  issues.value = []
  steps.value.forEach((s) => (assign[s.no] = DEFAULT_STATIONS[s.no] ?? ''))
}
watch(id, init, { immediate: true })

const info = computed<KeyValue[]>(() => {
  const x = w.value
  if (!x) return []
  return [
    { label: '工单号', text: x.id },
    { label: '整机编号', text: x.machineNo },
    { label: '状态', text: x.status, tone: WO_TONE[x.status] },
    { label: '计划开始', text: x.planStart },
    { label: '计划结束', text: x.planEnd },
    { label: '采用的工艺路线', text: `${mes.data.routes[0]?.name ?? '—'} 版本 ${mes.data.routes[0]?.version ?? '—'}` },
  ]
})
const teamOf = (stationId: string) => {
  const s = R.value.station(stationId)
  return s ? R.value.teamName(s.team) : '—'
}

function submit() {
  if (busy.value || !w.value) return
  busy.value = true
  const picked: Record<string, string> = {}
  steps.value.forEach((s) => {
    if (assign[s.no]) picked[String(s.no)] = assign[s.no]
  })
  const errs = mes.release(id.value, picked)
  busy.value = false
  issues.value = errs
  if (errs.length) return
  ElMessage.success('工单已下达')
  void router.push(`/production/orders/${id.value}`)
}
</script>

<template>
  <DetailLayout v-if="w" :title="`下达工单 ${w.id}`" :back-to="`/production/orders/${w.id}`">
    <template #actions>
      <Btn v-if="w.status === '草稿'" :to="`/production/orders/${w.id}/edit`">编辑工单</Btn>
    </template>

    <Section title="工单信息"><KeyValues :items="info" /></Section>

    <Section title="分配工位">
      <p v-if="w.status !== '草稿'" class="pd-empty">只有草稿工单可以下达，当前工单{{ w.status }}</p>
      <form v-else novalidate @submit.prevent="submit">
        <div class="pd-wrap">
          <table class="pd-table">
            <caption class="sr-only">分配工位</caption>
            <thead>
              <tr>
                <th scope="col">序号</th>
                <th scope="col">工序名称</th>
                <th scope="col">工位</th>
                <th scope="col">班组</th>
                <th scope="col">分配</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in steps" :key="s.no">
                <td>第{{ s.no }}道</td>
                <td>{{ s.name }}</td>
                <td>
                  <ElSelect v-model="assign[s.no]" :aria-label="`第${s.no}道工序的工位`" style="width: 200px" placeholder="选择工位">
                    <ElOption v-for="st in stations" :key="st.id" :value="st.id" :label="st.name" />
                  </ElSelect>
                </td>
                <td>{{ assign[s.no] ? teamOf(assign[s.no]) : '—' }}</td>
                <td><span class="status-tag" :class="assign[s.no] ? 'status-tag--run' : 'status-tag--fault'">{{ assign[s.no] ? '已分配' : '未分配' }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pd-foot">
          <Btn :to="`/production/orders/${w.id}`">取消</Btn>
          <Btn primary submit :disabled="busy">下达</Btn>
        </div>
      </form>
    </Section>

    <Section v-if="issues.length" title="冲突与缺项"><ReasonList :items="issues" label="下达未通过的原因" /></Section>
  </DetailLayout>

  <DetailLayout v-else title="工单不存在" back-to="/production/orders">
    <p class="pd-missing">没有找到工单 {{ id }}</p>
  </DetailLayout>
</template>
