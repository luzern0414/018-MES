<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore, type WorkOrderForm } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import DateField from '../components/DateField.vue'
import Field from '../components/Field.vue'
import ReasonList from '../components/ReasonList.vue'
import '../production.css'

/* 创建与编辑共用的独立填写页：校验交给仓库，错误放在字段旁并保留输入，取消不保存 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const editId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const isEdit = computed(() => !!editId.value)
const existing = computed(() => mes.data.workOrders.find((x) => x.id === editId.value))
const locked = computed(() => isEdit.value && !!existing.value && existing.value.status !== '草稿')
const product = computed(() => mes.data.products[0]?.name ?? '—')

const form = reactive({ id: '', machineNo: '', qtyText: '1', planStart: '', planEnd: '', priority: '中' as WorkOrderForm['priority'] })
const errors = ref<Record<string, string>>({})
const saveErrors = ref<string[]>([])
const saving = ref(false)

/** 新建时给出下一个工单号与整机编号：型号代码、年份和四位流水号 */
function suggest() {
  const orders = mes.data.workOrders
  const nextId = String(orders.reduce((m, x) => Math.max(m, parseInt(x.id, 10) || 0), 0) + 1)
  const year = mes.today.slice(0, 4)
  const serial = orders.reduce((m, x) => {
    const hit = /^JM5-\d{4}-(\d{4})$/.exec(x.machineNo)
    return hit ? Math.max(m, parseInt(hit[1], 10)) : m
  }, 0)
  return { id: nextId, machineNo: `JM5-${year}-${String(serial + 1).padStart(4, '0')}` }
}

function init() {
  errors.value = {}
  saveErrors.value = []
  const x = existing.value
  if (isEdit.value && x) {
    Object.assign(form, { id: x.id, machineNo: x.machineNo, qtyText: String(x.qty), planStart: x.planStart, planEnd: x.planEnd, priority: x.priority })
  } else if (!isEdit.value) {
    Object.assign(form, { ...suggest(), qtyText: '1', planStart: '', planEnd: '', priority: '中' })
  }
}
watch(editId, init, { immediate: true })

const backTo = computed(() => (isEdit.value ? `/production/orders/${editId.value}` : '/production/orders'))

function submit() {
  if (saving.value || locked.value) return
  saveErrors.value = []
  const qty = form.qtyText.trim() === '' ? Number.NaN : Number(form.qtyText)
  const data: WorkOrderForm = { id: form.id.trim(), machineNo: form.machineNo.trim(), qty, planStart: form.planStart ?? '', planEnd: form.planEnd ?? '', priority: form.priority }
  const bad = mes.validateWorkOrder(data, isEdit.value ? editId.value : undefined)
  errors.value = bad ?? {}
  if (bad) return
  saving.value = true
  const errs = mes.saveWorkOrder(data, isEdit.value ? editId.value : undefined)
  saving.value = false
  if (errs.length) {
    saveErrors.value = errs
    return
  }
  ElMessage.success(isEdit.value ? '工单已更新' : '工单已创建')
  void router.push(`/production/orders/${data.id}`)
}
</script>

<template>
  <DetailLayout v-if="!isEdit || existing" :title="isEdit ? `编辑工单 ${editId}` : '创建工单'" :back-to="backTo">
    <form novalidate @submit.prevent="submit">
      <Section title="工单信息">
        <div class="pd-form">
          <Field label="工单号" :error="errors.id">
            <ElInput v-model="form.id" :disabled="isEdit" aria-label="工单号" placeholder="六到十位数字" maxlength="10" />
          </Field>
          <Field label="整机编号" :error="errors.machineNo">
            <ElInput v-model="form.machineNo" :disabled="locked" aria-label="整机编号" placeholder="型号代码-年份-四位流水号" />
          </Field>
          <Field label="产品名称">
            <ElInput :model-value="product" disabled aria-label="产品名称" />
          </Field>
          <Field label="计划数" :error="errors.qty">
            <ElInput v-model="form.qtyText" :disabled="locked" aria-label="计划数" inputmode="numeric" placeholder="正整数" />
          </Field>
          <Field label="计划开始" :error="errors.planStart">
            <DateField v-model="form.planStart" :disabled="locked" label="计划开始" placeholder="选择开始日期" />
          </Field>
          <Field label="计划结束" :error="errors.planEnd">
            <DateField v-model="form.planEnd" :disabled="locked" label="计划结束" placeholder="选择结束日期" />
          </Field>
          <Field label="优先级">
            <ElSelect v-model="form.priority" :disabled="locked" aria-label="优先级" class="pd-select">
              <ElOption v-for="p in ['高', '中', '低']" :key="p" :value="p" :label="p" />
            </ElSelect>
          </Field>
        </div>
        <p v-if="locked" class="pd-empty">工单已下达，不能修改</p>
        <ReasonList v-if="saveErrors.length" :items="saveErrors" label="保存失败原因" />
        <div class="pd-foot">
          <Btn :to="backTo">取消</Btn>
          <Btn v-if="!locked" primary submit :disabled="saving">保存</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>

  <DetailLayout v-else title="工单不存在" back-to="/production/orders">
    <p class="pd-missing">没有找到工单 {{ editId }}</p>
  </DetailLayout>
</template>
