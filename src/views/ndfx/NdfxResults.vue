<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorText, json, session, setSession } from '../../api/ndfx-client';
import {
  deleteResults, exportResults, fieldGroups, filterFields, importResults,
  listResults, readResult, saveResult,
} from './results-api';
import type { ColorResult, Filter, RecordValues } from './results-api';

const permissions = ref<string[]>([]);
const actions = computed(() => new Set(permissions.value
  .filter((code) => code.startsWith('ndfx:ndfx_image_color_result:'))
  .map((code) => code.split(':').at(-1))));
const records = ref<ColorResult[]>([]);
const selected = ref(new Set<string>());
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const filterDraft = ref<Filter[]>([]);
const matchDraft = ref('and');
const filters = ref<Filter[]>([]);
const matchType = ref('and');
const loading = ref(false);
const busy = ref(false);
const notice = ref('');
const error = ref('');
const permissionError = ref('');
const fileField = ref<HTMLInputElement>();
const recordDialog = ref<HTMLDialogElement>();
const dialogMode = ref<'add' | 'edit' | 'detail'>('detail');
const dialogError = ref('');
const dialogLoading = ref(false);
const form = ref<RecordValues>({});
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const allSelected = computed(() => records.value.length > 0 && records.value.every((row) => selected.value.has(row.id)));
const canSelect = computed(() => actions.value.has('deleteBatch') || actions.value.has('exportXls'));
const dialogTitle = computed(() => ({ add: '新增记录', edit: '编辑记录', detail: '记录详情' })[dialogMode.value]);
let listRequest: AbortController | undefined;
let dialogRequest = 0;

async function loadPermissions() {
  permissionError.value = '';
  try {
    const { result } = await json<{ codeList: string[] }>('/sys/permission/getPermCode');
    permissions.value = result.codeList ?? [];
  } catch (cause) {
    permissionError.value = errorText(cause);
  }
}

async function load() {
  listRequest?.abort();
  const current = new AbortController();
  listRequest = current;
  loading.value = true;
  error.value = '';
  try {
    const data = await listResults(page.value, pageSize.value, filters.value, matchType.value, current.signal);
    if (current.signal.aborted) return;
    total.value = Number(data.total);
    if (page.value > pageCount.value) {
      page.value = pageCount.value;
      return load();
    }
    records.value = data.records;
  } catch (cause) {
    if (!current.signal.aborted) {
      records.value = [];
      error.value = errorText(cause);
    }
  } finally {
    if (listRequest === current) loading.value = false;
  }
}

function changePage(next: number) {
  page.value = next;
  void load();
}

function applyFilters() {
  filters.value = filterDraft.value
    .filter(({ val }) => String(val).trim() !== '')
    .map((filter) => ({ ...filter }));
  matchType.value = matchDraft.value;
  selected.value.clear();
  changePage(1);
}

function resetFilters() {
  filterDraft.value = [];
  matchDraft.value = 'and';
  applyFilters();
}

function addFilter() {
  filterDraft.value.push({ field: 'image1Url', rule: 'like', val: '' });
}

function toggleAll(checked: boolean) {
  for (const { id } of records.value) {
    if (checked) selected.value.add(id);
    else selected.value.delete(id);
  }
}

async function openRecord(mode: 'add' | 'edit' | 'detail', id?: string) {
  const current = ++dialogRequest;
  dialogMode.value = mode;
  dialogError.value = '';
  dialogLoading.value = Boolean(id);
  form.value = {};
  recordDialog.value?.showModal();
  if (!id) return;
  try {
    const row = await readResult(id);
    if (dialogRequest === current) form.value = row;
  } catch (cause) {
    if (dialogRequest === current) dialogError.value = errorText(cause);
  } finally {
    if (dialogRequest === current) dialogLoading.value = false;
  }
}

async function submitRecord() {
  if (busy.value || dialogLoading.value || dialogMode.value === 'detail') return;
  const values: RecordValues = { id: form.value.id };
  for (const field of filterFields) {
    const value = form.value[field.key];
    if (value !== undefined) values[field.key] = field.type === 'number' && value === '' ? null : value;
  }
  busy.value = true;
  notice.value = '';
  dialogError.value = '';
  try {
    const result = await saveResult(values);
    recordDialog.value?.close();
    notice.value = result.message || '记录已保存。';
    selected.value.clear();
    await load();
  } catch (cause) {
    dialogError.value = errorText(cause);
  } finally {
    busy.value = false;
  }
}

async function remove(ids: string[], batch = false) {
  if (!ids.length || !window.confirm(batch ? `删除选中的 ${ids.length} 条记录？` : '删除这条记录？')) return;
  await runAction(async () => {
    const result = await deleteResults(ids, batch);
    for (const id of ids) selected.value.delete(id);
    notice.value = result.message || '记录已删除。';
    await load();
  });
}

async function handleImport(event: Event) {
  const field = event.target as HTMLInputElement;
  const file = field.files?.[0];
  field.value = '';
  if (!file) return;
  await runAction(async () => {
    const result = await importResults(file);
    notice.value = result.message || '文件已导入。';
    selected.value.clear();
    await load();
  });
}

async function handleExport() {
  await runAction(async () => {
    if (selected.value.size > 100) throw new Error('最多可选择 100 条记录导出。');
    await exportResults(filters.value, matchType.value, [...selected.value]);
    notice.value = '导出文件已下载。';
  });
}

async function runAction(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  notice.value = '';
  error.value = '';
  try {
    await action();
  } catch (cause) {
    error.value = errorText(cause);
  } finally {
    busy.value = false;
  }
}

async function logout() {
  await runAction(async () => {
    await json('/sys/logout');
    setSession(null);
  });
}

function colorValues(row: ColorResult, prefix: string, fields: string) {
  const values = [...fields].map((field) => row[prefix + field]);
  return values.every((value) => value == null) ? '—' : values.map((value) => value ?? '—').join(' / ');
}

onMounted(() => { void loadPermissions(); void load(); });
onBeforeUnmount(() => listRequest?.abort());
</script>

<template>
  <header class="topbar">
    <div class="brand"><span class="brand-mark" aria-hidden="true"></span> NDFX</div>
    <div class="account"><span>{{ session?.name }}</span><button type="button" :disabled="busy" @click="logout">退出登录</button></div>
  </header>

  <main class="workspace">
    <div class="workspace-heading">
      <h1>颜色分析结果</h1>
      <div class="toolbar">
        <button v-if="actions.has('deleteBatch') && selected.size" class="danger" :disabled="busy || loading" @click="remove([...selected], true)">删除选中项</button>
        <button v-if="actions.has('importExcel')" :disabled="busy || loading" @click="fileField?.click()">导入 Excel</button>
        <input ref="fileField" type="file" accept=".xls,.xlsx" hidden @change="handleImport" />
        <button v-if="actions.has('exportXls')" :disabled="busy || loading" @click="handleExport">导出 Excel</button>
        <button v-if="actions.has('add')" class="primary" :disabled="busy || loading" @click="openRecord('add')">新增记录</button>
      </div>
    </div>

    <div v-if="permissionError" class="status-line error" role="alert">
      <span>操作权限加载失败。{{ permissionError }}</span>
      <button @click="loadPermissions">重试</button>
    </div>
    <p v-if="error" class="status-line error" role="alert">{{ error }}</p>
    <p v-if="notice" class="status-line notice" role="status">{{ notice }}</p>

    <section class="panel results-panel" aria-label="分析记录">
      <details class="filters">
        <summary>高级查询<span v-if="filters.length">（{{ filters.length }} 条条件）</span></summary>
        <form class="filter-form" @submit.prevent="applyFilters">
          <label v-if="filterDraft.length > 1" class="match-type">匹配
            <select v-model="matchDraft"><option value="and">全部条件</option><option value="or">任一条件</option></select>
          </label>
          <div v-for="(filter, index) in filterDraft" :key="index" class="filter-row">
            <select v-model="filter.field" :aria-label="`第 ${index + 1} 条条件字段`">
              <option v-for="field in filterFields" :key="field.key" :value="field.key">{{ field.label }}</option>
            </select>
            <select v-model="filter.rule" :aria-label="`第 ${index + 1} 条条件运算符`">
              <option value="like">包含</option><option value="not_like">不包含</option>
              <option value="eq">等于</option><option value="ne">不等于</option>
              <option value="gt">大于</option><option value="ge">大于等于</option>
              <option value="lt">小于</option><option value="le">小于等于</option>
            </select>
            <input v-model="filter.val" :aria-label="`第 ${index + 1} 条条件值`" />
            <button type="button" :aria-label="`移除第 ${index + 1} 条条件`" @click="filterDraft.splice(index, 1)">移除</button>
          </div>
          <div class="toolbar">
            <button type="button" @click="addFilter">添加条件</button>
            <button type="button" :disabled="busy" @click="resetFilters">重置</button>
            <button class="primary" :disabled="busy">查询</button>
          </div>
        </form>
      </details>
      <div class="table-scroll" tabindex="0" role="region" aria-label="颜色分析结果表格" :aria-busy="loading">
        <table>
          <thead>
            <tr>
              <th v-if="canSelect" rowspan="2" scope="col" class="check-cell">
                <input type="checkbox" aria-label="选择本页全部记录" :disabled="!records.length || loading" :checked="allSelected" @change="toggleAll(($event.target as HTMLInputElement).checked)" />
              </th>
              <th colspan="4" scope="colgroup">图片 1</th><th colspan="4" scope="colgroup">图片 2</th>
              <th rowspan="2" scope="col">ΔE</th><th rowspan="2" scope="col">LOD</th>
              <th rowspan="2" scope="col">租户 ID</th><th rowspan="2" scope="col">备注</th><th rowspan="2" scope="col">操作</th>
            </tr>
            <tr>
              <template v-for="image in 2" :key="image">
                <th scope="col">图片 URL</th><th scope="col">X / Y</th><th scope="col">RGB</th><th scope="col">HSV</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in records" :key="row.id">
              <td v-if="canSelect" class="check-cell"><input v-model="selected" type="checkbox" :value="row.id" :aria-label="`选择记录 ${row.id}`" /></td>
              <template v-for="prefix in ['image1', 'image2']" :key="prefix">
                <td><span class="truncate" :title="String(row[prefix + 'Url'] ?? '')">{{ row[prefix + 'Url'] || '—' }}</span></td>
                <td>{{ colorValues(row, prefix, 'XY') }}</td>
                <td>{{ colorValues(row, prefix, 'RGB') }}</td>
                <td>{{ colorValues(row, prefix, 'HSV') }}</td>
              </template>
              <td>{{ row.deltaE ?? '—' }}</td><td>{{ row.lod ?? '—' }}</td><td>{{ row.tenantId ?? '—' }}</td>
              <td><span class="truncate" :title="String(row.remark ?? '')">{{ row.remark || '—' }}</span></td>
              <td class="row-actions">
                <button class="text-button" :disabled="busy || loading" @click="openRecord('detail', row.id)">详情</button>
                <button v-if="actions.has('edit')" class="text-button" :disabled="busy || loading" @click="openRecord('edit', row.id)">编辑</button>
                <button v-if="actions.has('delete')" class="text-button danger" :disabled="busy || loading" @click="remove([row.id])">删除</button>
              </td>
            </tr>
            <tr v-if="!records.length">
              <td class="empty" :colspan="canSelect ? 14 : 13">
                {{ loading ? '正在加载记录…' : error ? '记录暂不可用' : '暂无记录' }}
                <button v-if="!loading && error" @click="load">重试</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pagination">
        <span>共 {{ total }} 条<span v-if="selected.size">，已选 {{ selected.size }} 条</span></span>
        <div class="toolbar">
          <label>每页 <select v-model="pageSize" :disabled="busy" @change="changePage(1)"><option :value="10">10</option><option :value="20">20</option><option :value="50">50</option></select></label>
          <button :disabled="page <= 1 || loading || busy" @click="changePage(page - 1)">上一页</button>
          <span>{{ page }} / {{ pageCount }}</span>
          <button :disabled="page >= pageCount || loading || busy" @click="changePage(page + 1)">下一页</button>
        </div>
      </div>
    </section>

    <dialog ref="recordDialog" class="record-dialog" aria-labelledby="record-title" @cancel="busy ? $event.preventDefault() : undefined">
      <form @submit.prevent="submitRecord">
        <div class="dialog-heading"><h2 id="record-title">{{ dialogTitle }}</h2></div>
        <div class="dialog-body">
          <p v-if="dialogLoading" role="status">正在加载记录…</p>
          <template v-else-if="dialogMode === 'add' || form.id">
            <fieldset v-for="group in fieldGroups" :key="group.title" :disabled="dialogMode === 'detail' || busy">
              <legend>{{ group.title }}</legend>
              <div class="field-grid">
                <label v-for="field in group.fields" :key="field.key" :class="{ 'full-field': field.type === 'text' }">
                  {{ field.label }}
                  <input v-model="form[field.key]" :type="field.type" :min="field.min" :max="field.max" :step="field.step" />
                </label>
              </div>
            </fieldset>
            <dl v-if="dialogMode !== 'add'" class="metrics">
              <div v-for="item in [{ key: 'deltaE', label: '色差 ΔE' }, { key: 'lod', label: '检测限 LOD' }, { key: 'sb', label: 'Sb' }, { key: 'slope', label: '斜率' }]" :key="item.key">
                <dt>{{ item.label }}</dt><dd>{{ form[item.key] ?? '—' }}</dd>
              </div>
            </dl>
          </template>
          <p v-if="dialogError" class="error" role="alert">{{ dialogError }}</p>
        </div>
        <div class="dialog-footer">
          <button type="button" :disabled="busy" @click="recordDialog?.close()">{{ dialogMode === 'detail' ? '关闭' : '取消' }}</button>
          <button v-if="dialogMode !== 'detail' && (dialogMode === 'add' || form.id)" class="primary" :disabled="busy || dialogLoading">{{ busy ? '保存中…' : '保存' }}</button>
        </div>
      </form>
    </dialog>
  </main>
</template>
