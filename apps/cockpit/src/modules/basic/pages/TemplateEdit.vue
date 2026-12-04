<script setup lang="ts">
import { ElButton, ElCheckbox, ElInput, ElMessage, ElMessageBox } from 'element-plus'
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { stamp, useMesStore } from '../../../stores/mes'
import { templatesNow, versionText } from '../data'
import { currentTemplates, saveVersion } from '../store'

/*
 * 检验模板编辑页：编辑已有模板或新建模板，共用一份表单。
 * 校验：编号唯一、名称必填、检验项编号不重复、下限不能大于上限。
 * 保存生成新版本，写进浏览器本地存储，不改 MES 仓库；失败时保留输入并说明原因。
 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const isNew = computed(() => route.path.endsWith('/new'))
const existing = computed(() => templatesNow(mes.data).find((t) => t.id === String(route.params.id)))

interface ItemForm {
  key: number
  id: string
  name: string
  unit: string
  lower: string
  upper: string
  required: boolean
}
let seq = 0
const blank = (n: number): ItemForm => ({ key: ++seq, id: `I${n}`, name: '', unit: '毫米', lower: '', upper: '', required: true })

const form = reactive<{ id: string; name: string; items: ItemForm[] }>({ id: '', name: '', items: [] })
if (isNew.value) {
  form.items = [blank(1)]
} else if (existing.value) {
  form.id = existing.value.id
  form.name = existing.value.name
  form.items = existing.value.items.map((i) => ({ key: ++seq, id: i.id, name: i.name, unit: i.unit, lower: String(i.lower), upper: String(i.upper), required: i.required }))
}
const snapshot = () => JSON.stringify({ id: form.id.trim(), name: form.name.trim(), items: form.items.map(({ key: _k, ...r }) => r) })
const initial = snapshot()
const dirty = computed(() => snapshot() !== initial)

type RowErr = Partial<Record<'id' | 'name' | 'unit' | 'lower' | 'upper', string>>
const errors = reactive<{ id: string; name: string; items: string; save: string; rows: Record<number, RowErr> }>({ id: '', name: '', items: '', save: '', rows: {} })
const clearErr = () => {
  errors.id = errors.name = errors.items = errors.save = ''
  errors.rows = {}
}

const nextVersion = computed(() => {
  const cur = currentTemplates(mes.data.templates).find((t) => t.id === form.id.trim())
  return (cur?.version ?? 0) + 1
})

function validate(): boolean {
  clearErr()
  const id = form.id.trim()
  if (isNew.value) {
    if (!id) errors.id = '请填写模板编号'
    else if (!/^[A-Za-z0-9-]+$/.test(id)) errors.id = '模板编号只能由字母、数字和短横线组成'
    else if (currentTemplates(mes.data.templates).some((t) => t.id.toLowerCase() === id.toLowerCase())) errors.id = '模板编号已被其他检验模板使用'
  }
  if (!form.name.trim()) errors.name = '请填写模板名称'
  if (!form.items.length) errors.items = '至少保留一个检验项'
  const seen = new Set<string>()
  for (const it of form.items) {
    const e: RowErr = {}
    const iid = it.id.trim()
    if (!iid) e.id = '请填写检验项编号'
    else if (seen.has(iid.toLowerCase())) e.id = '检验项编号重复'
    seen.add(iid.toLowerCase())
    if (!it.name.trim()) e.name = '请填写检验项名称'
    if (!it.unit.trim()) e.unit = '请填写单位'
    const lo = it.lower.trim() === '' ? NaN : Number(it.lower)
    const up = it.upper.trim() === '' ? NaN : Number(it.upper)
    if (Number.isNaN(lo)) e.lower = '请填写数字'
    if (Number.isNaN(up)) e.upper = '请填写数字'
    if (!Number.isNaN(lo) && !Number.isNaN(up) && lo > up) e.upper = '下限不能大于上限'
    if (Object.keys(e).length) errors.rows[it.key] = e
  }
  return !(errors.id || errors.name || errors.items || Object.keys(errors.rows).length)
}

const saving = ref(false)
function save() {
  if (saving.value) return
  if (!validate()) return
  if (!isNew.value && !dirty.value) {
    ElMessage.info('内容没有变化，没有生成新版本')
    return
  }
  saving.value = true
  const id = form.id.trim()
  const version = nextVersion.value
  const err = saveVersion(
    { id, name: form.name.trim(), items: form.items.map((i) => ({ id: i.id.trim(), name: i.name.trim(), unit: i.unit.trim(), lower: Number(i.lower), upper: Number(i.upper), required: i.required })) },
    mes.data.templates,
    stamp(),
    mes.role,
  )
  saving.value = false
  if (err) {
    errors.save = `保存失败，${err}，输入的内容已保留`
    ElMessage.error(errors.save)
    return
  }
  ElMessage.success(`已保存为${versionText(version)}`)
  void router.replace(`/basic/templates/${id}`)
}

async function cancel() {
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('当前修改还没有保存，放弃后不会保留', '放弃修改', { confirmButtonText: '放弃修改', cancelButtonText: '继续编辑', type: 'warning', center: true })
    } catch {
      return
    }
  }
  void router.push(isNew.value ? '/basic/templates' : `/basic/templates/${form.id}`)
}

function addItem() {
  let n = form.items.length + 1
  while (form.items.some((i) => i.id.toLowerCase() === `i${n}`)) n += 1
  form.items.push(blank(n))
  errors.items = ''
}
function removeItem(key: number) {
  if (form.items.length <= 1) {
    errors.items = '至少保留一个检验项'
    return
  }
  form.items = form.items.filter((i) => i.key !== key)
  delete errors.rows[key]
}
const rowErr = (key: number, f: keyof RowErr) => errors.rows[key]?.[f] ?? ''
const clearRow = (key: number, f: keyof RowErr) => {
  if (errors.rows[key]) errors.rows[key][f] = ''
}
const title = computed(() => (isNew.value ? '新建检验模板' : existing.value ? `编辑${existing.value.name}` : '编辑检验模板'))
</script>

<template>
  <DetailLayout :title="title" :back-to="isNew ? '/basic/templates' : `/basic/templates/${String(route.params.id)}`">
    <template v-if="isNew || existing" #actions>
      <ElButton @click="cancel">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="save">保存</ElButton>
    </template>

    <p v-if="!isNew && !existing" class="none">没有找到该检验模板</p>
    <form v-else class="form" novalidate @submit.prevent="save">
      <p v-if="errors.save" class="alert" role="alert">{{ errors.save }}</p>

      <Section title="基本信息">
        <div class="grid">
          <div class="field" :class="{ 'has-err': errors.id }">
            <label for="tpl-id">模板编号</label>
            <ElInput v-if="isNew" id="tpl-id" v-model="form.id" placeholder="请填写模板编号" aria-label="模板编号" @input="errors.id = ''" />
            <p v-else class="static">{{ form.id }}</p>
            <span v-if="errors.id" class="err">{{ errors.id }}</span>
          </div>
          <div class="field" :class="{ 'has-err': errors.name }">
            <label for="tpl-name">模板名称</label>
            <ElInput id="tpl-name" v-model="form.name" placeholder="请填写模板名称" aria-label="模板名称" @input="errors.name = ''" />
            <span v-if="errors.name" class="err">{{ errors.name }}</span>
          </div>
          <div class="field">
            <span class="lab">保存后的版本</span>
            <p class="static">{{ versionText(nextVersion) }}</p>
          </div>
        </div>
      </Section>

      <Section title="检验项">
        <div class="tablewrap">
          <table class="tbl">
            <caption class="sr-only">检验项</caption>
            <thead>
              <tr>
                <th scope="col">检验项编号</th>
                <th scope="col">检验项</th>
                <th scope="col">单位</th>
                <th scope="col">下限</th>
                <th scope="col">上限</th>
                <th scope="col">是否必检</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(it, i) in form.items" :key="it.key">
                <td>
                  <ElInput v-model="it.id" :aria-label="`第${i + 1}项检验项编号`" placeholder="编号" :class="{ 'is-bad': rowErr(it.key, 'id') }" @input="clearRow(it.key, 'id')" />
                  <span v-if="rowErr(it.key, 'id')" class="err">{{ rowErr(it.key, 'id') }}</span>
                </td>
                <td>
                  <ElInput v-model="it.name" :aria-label="`第${i + 1}项检验项名称`" placeholder="检验项名称" :class="{ 'is-bad': rowErr(it.key, 'name') }" @input="clearRow(it.key, 'name')" />
                  <span v-if="rowErr(it.key, 'name')" class="err">{{ rowErr(it.key, 'name') }}</span>
                </td>
                <td>
                  <ElInput v-model="it.unit" :aria-label="`第${i + 1}项单位`" placeholder="单位" :class="{ 'is-bad': rowErr(it.key, 'unit') }" @input="clearRow(it.key, 'unit')" />
                  <span v-if="rowErr(it.key, 'unit')" class="err">{{ rowErr(it.key, 'unit') }}</span>
                </td>
                <td>
                  <ElInput v-model="it.lower" :aria-label="`第${i + 1}项下限`" placeholder="下限" inputmode="decimal" :class="{ 'is-bad': rowErr(it.key, 'lower') }" @input="clearRow(it.key, 'lower')" />
                  <span v-if="rowErr(it.key, 'lower')" class="err">{{ rowErr(it.key, 'lower') }}</span>
                </td>
                <td>
                  <ElInput v-model="it.upper" :aria-label="`第${i + 1}项上限`" placeholder="上限" inputmode="decimal" :class="{ 'is-bad': rowErr(it.key, 'upper') }" @input="clearRow(it.key, 'upper')" />
                  <span v-if="rowErr(it.key, 'upper')" class="err">{{ rowErr(it.key, 'upper') }}</span>
                </td>
                <td><ElCheckbox v-model="it.required" :aria-label="`第${i + 1}项是否必检`">必检</ElCheckbox></td>
                <td><button type="button" class="act" :aria-label="`删除第${i + 1}项`" @click="removeItem(it.key)">删除</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="errors.items" class="err err--block">{{ errors.items }}</p>
        <div class="add"><ElButton @click="addItem">添加检验项</ElButton></div>
      </Section>
    </form>
  </DetailLayout>
</template>

<style scoped>
.none {
  margin: 0;
  padding: var(--sp-8) 0;
  text-align: center;
  color: var(--ink-2);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.alert {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--danger-tint);
  border: 1px solid var(--danger);
  border-radius: var(--r-2);
  color: var(--danger-ink);
  font-size: var(--fs-body);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--sp-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-width: 0;
}

.field label,
.lab {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.static {
  margin: 0;
  min-height: 32px;
  line-height: 32px;
  font-size: var(--fs-body);
}

.err {
  display: block;
  margin-top: var(--sp-1);
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.err--block {
  margin: var(--sp-3) 0 0;
}

.tablewrap {
  overflow-x: auto;
}

.tbl {
  width: 100%;
  min-width: 900px;
  border-collapse: collapse;
  font-size: var(--fs-aux);
}

.tbl th {
  padding: var(--sp-2);
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.tbl td {
  padding: var(--sp-2);
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.tbl td:nth-child(1) {
  width: 140px;
}

.tbl td:nth-child(3) {
  width: 110px;
}

.tbl td:nth-child(4),
.tbl td:nth-child(5) {
  width: 130px;
}

.tbl td:nth-child(6) {
  width: 110px;
  white-space: nowrap;
}

.tbl td:nth-child(7) {
  width: 80px;
  white-space: nowrap;
}

.is-bad :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}

.field.has-err :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}

.act {
  background: none;
  border: 0;
  padding: 6px var(--sp-2);
  color: var(--action-press);
  font-size: var(--fs-aux);
  border-radius: var(--r-1);
}

.act:hover {
  background: var(--action-tint);
}

.add {
  margin-top: var(--sp-3);
}
</style>
