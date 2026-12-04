<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Field from '../components/Field.vue'
import KeyValues from '../components/KeyValues.vue'
import { IN_PROGRESS, nextIssueId } from '../data'

/*
 * 领料：本次数量与归属整机写在独立页面里，规则全部由仓库的领料方法判断。
 * 请求编号取页面打开时的下一个领料记录编号，同一请求只记录一次，重复提交不会再扣减。
 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const woId = computed(() => String(route.query.wo ?? ''))
const matId = computed(() => String(route.query.material ?? ''))
const order = computed(() => mes.data.workOrders.find((w) => w.id === woId.value))
const row = computed(() => mes.rules.shortage(woId.value).find((s) => s.materialId === matId.value))
const back = computed(() => ({ path: '/stock/kitting', query: { wo: woId.value } }))
const open = computed(() => !!order.value && IN_PROGRESS.includes(order.value.status))

const qtyText = ref('')
const machineNo = ref('')
const qtyError = ref('')
const machineError = ref('')
const failures = ref<string[]>([])
const busy = ref(false)
const requestId = ref(nextIssueId(mes.data.issues))

function clear() {
  qtyText.value = ''
  machineNo.value = ''
  qtyError.value = ''
  machineError.value = ''
  failures.value = []
  busy.value = false
  requestId.value = nextIssueId(mes.data.issues)
}
watch([woId, matId], clear)

const items = computed(() =>
  order.value && row.value
    ? [
        { label: '工单', text: order.value.id, to: `/production/orders/${order.value.id}` },
        { label: '整机编号', text: order.value.machineNo },
        { label: '物料', text: row.value.name },
        { label: '关键件', text: row.value.keyPart ? '是' : '否', tone: row.value.keyPart ? ('info' as const) : ('idle' as const) },
        { label: '需求量', text: `${row.value.need} ${row.value.unit}` },
        { label: '已领量', text: `${row.value.got} ${row.value.unit}` },
        { label: '剩余需求', text: `${row.value.remain} ${row.value.unit}` },
        { label: '可用库存', text: `${row.value.available} ${row.value.unit}` },
        { label: '请求编号', text: requestId.value },
        { label: '领料人', text: mes.actor() },
      ]
    : [],
)

function finish(message: string) {
  ElMessage.success(message)
  void router.push(back.value)
}

function submit() {
  if (busy.value || !order.value || !row.value) return
  qtyError.value = ''
  machineError.value = ''
  failures.value = []
  const t = qtyText.value.trim()
  const qty = t === '' ? Number.NaN : Number(t)
  if (!Number.isInteger(qty)) {
    qtyError.value = t === '' ? '请填写本次数量' : '本次数量须为整数'
    return
  }
  busy.value = true
  // 同一个请求编号已经记过领料，直接当作成功，不重复扣减；编号被别的领料占用时换一个新的
  const dup = mes.data.issues.find((i) => i.id === requestId.value)
  if (dup) {
    if (dup.workOrderId === woId.value && dup.materialId === matId.value) {
      finish(`${row.value.name}领料已记录，没有重复扣减`)
      return
    }
    requestId.value = nextIssueId(mes.data.issues)
  }
  const name = row.value.name
  const unit = row.value.unit
  const errs = mes.issue(woId.value, matId.value, qty, machineNo.value, requestId.value)
  if (errs.length) {
    busy.value = false
    for (const e of errs) {
      if (e.includes('整机')) machineError.value = e
      else if (e.includes('数量') || e.includes('超过')) qtyError.value = e
      else failures.value.push(e)
    }
    return
  }
  finish(`${name}领料 ${qty} ${unit}`)
}
</script>

<template>
  <DetailLayout v-if="order && row" :title="`领料 ${row.name}`" :back-to="back">
    <Section title="领料信息"><KeyValues :items="items" /></Section>

    <form novalidate @submit.prevent="submit">
      <Section title="本次领料">
        <p v-if="!open" class="iss__empty">工单{{ order.status }}，不能领料</p>
        <p v-else-if="row.remain <= 0" class="iss__empty">{{ row.name }}已领满，没有剩余需求</p>
        <div v-else class="iss__form">
          <Field label="本次数量" :error="qtyError">
            <ElInput v-model="qtyText" aria-label="本次数量" inputmode="numeric" :placeholder="`领用的${row.unit}数`" />
          </Field>
          <Field label="归属整机" :error="machineError">
            <ElSelect v-model="machineNo" clearable aria-label="归属整机" placeholder="请选择整机">
              <ElOption :value="order.machineNo" :label="order.machineNo" />
            </ElSelect>
          </Field>
          <ul v-if="failures.length" class="iss__fail" role="alert">
            <li v-for="f in failures" :key="f">{{ f }}</li>
          </ul>
        </div>
        <div class="iss__foot">
          <Btn :to="back">取消</Btn>
          <Btn v-if="open && row.remain > 0" primary submit :disabled="busy">提交领料</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>

  <DetailLayout v-else title="领料" :back-to="{ path: '/stock/kitting' }">
    <p class="iss__missing">没有找到该工单的这项物料需求</p>
  </DetailLayout>
</template>

<style scoped>
.iss__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--sp-4) var(--sp-6);
  align-items: start;
}

.iss__fail {
  grid-column: 1 / -1;
  margin: 0;
  padding-left: var(--sp-5);
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.iss__foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--sp-3);
  margin-top: var(--sp-4);
}

.iss__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  color: var(--ink-2);
  text-align: center;
}

.iss__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
