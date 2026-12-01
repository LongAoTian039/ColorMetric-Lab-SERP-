import { json, postJson, request } from '../../api/ndfx-client';

const basePath = '/ndfx/ndfxImageColorResult';

interface Field {
  key: string;
  label: string;
  type: string;
  min?: number;
  max?: number;
  step?: number | string;
}

export const fieldGroups: { title: string; fields: Field[] }[] = [
  ...(['image1', 'image2'] as const).map((prefix, index) => ({
    title: `图片 ${index + 1}`,
    fields: [
      { key: `${prefix}Url`, label: '图片 URL', type: 'text' },
      { key: `${prefix}X`, label: '坐标 X', type: 'number', min: 0, step: 1 },
      { key: `${prefix}Y`, label: '坐标 Y', type: 'number', min: 0, step: 1 },
      ...['R', 'G', 'B'].map((part) => ({
        key: prefix + part, label: part, type: 'number', min: 0, max: 255, step: 1,
      })),
      { key: `${prefix}H`, label: 'H', type: 'number', min: 0, max: 360, step: 'any' },
      { key: `${prefix}S`, label: 'S', type: 'number', min: 0, max: 1, step: 'any' },
      { key: `${prefix}V`, label: 'V', type: 'number', min: 0, max: 1, step: 'any' },
    ],
  })),
  {
    title: '记录信息',
    fields: [
      { key: 'tenantId', label: '租户 ID', type: 'number', step: 1 },
      { key: 'remark', label: '备注', type: 'text' },
    ],
  },
];

export const filterFields = fieldGroups.flatMap((group) => group.fields.map((field) => ({
  ...field, label: group.title === '记录信息' ? field.label : `${group.title} · ${field.label}`,
})));

export type RecordValues = Record<string, string | number | null | undefined>;
export type ColorResult = RecordValues & { id: string };
export interface Filter {
  field: string;
  rule: string;
  val: string | number;
}

function filterParams(filters: Filter[], matchType: string) {
  const params = new URLSearchParams();
  if (filters.length) {
    params.set('superQueryParams', encodeURIComponent(JSON.stringify(filters)));
    params.set('superQueryMatchType', matchType);
  }
  return params;
}

export async function listResults(page: number, size: number, filters: Filter[], matchType: string, signal: AbortSignal) {
  const params = filterParams(filters, matchType);
  params.set('pageNo', String(page));
  params.set('pageSize', String(size));
  const { result } = await json<{ records: ColorResult[]; total: number }>(`${basePath}/list?${params}`, { signal });
  return result;
}

export async function readResult(id: string) {
  const { result } = await json<ColorResult>(`${basePath}/queryById?${new URLSearchParams({ id })}`);
  return result;
}

export function saveResult(values: RecordValues) {
  return json(`${basePath}/${values.id ? 'edit' : 'add'}`, postJson(values));
}

export function deleteResults(ids: string[], batch: boolean) {
  const params = new URLSearchParams(batch ? { ids: ids.join(',') } : { id: ids[0] });
  return json(`${basePath}/${batch ? 'deleteBatch' : 'delete'}?${params}`, { method: 'DELETE' });
}

export function importResults(file: File) {
  const body = new FormData();
  body.set('file', file);
  return json(`${basePath}/importExcel`, { method: 'POST', body });
}

export async function exportResults(filters: Filter[], matchType: string, ids: string[]) {
  const params = filterParams(filters, matchType);
  if (ids.length) params.set('selections', ids.join(','));
  const response = await request(`${basePath}/exportXls?${params}`);
  if (response.headers.get('content-type')?.includes('json')) {
    const body = await response.json();
    throw new Error(body.message || '导出失败。');
  }
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('导出失败。');
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = response.headers.get('content-disposition')?.includes('.xlsx') ? '颜色分析结果.xlsx' : '颜色分析结果.xls';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
