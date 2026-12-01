import { createOrderProductCatalog } from '@repo/supabase'
import type { PublicProduct, TableRow } from '@repo/supabase'
import {
  getOrderCategoryHref,
  productCategories,
} from '@repo/supabase/categories'
import {
  fromPopupKstInput,
  getPopupHref,
  getPopupImageExtension,
  isPopupPlacementKey,
  isPopupProductId,
  popupPlacementPaths,
  toPopupKstInput,
} from '@repo/supabase/popups'
import type { PopupMutation } from '@repo/supabase/popups'

export type AdminPopup = TableRow<'popups'>

const placementLabels = {
  home: '홈',
  about: '회사소개',
  portfolio: '포트폴리오',
  'customer-review': '고객 후기',
  order: '주문 · 결제',
  'faq-guide': 'FAQ & 가이드',
  blog: '블로그',
  report: '불편 접수',
  notice: '공지사항',
} satisfies Record<keyof typeof popupPlacementPaths, string>

export const popupPlacements = Object.keys(placementLabels)
  .filter(isPopupPlacementKey)
  .map((key) => ({
    key,
    label: placementLabels[key],
    path: popupPlacementPaths[key],
  }))

type PopupLinkOption = {
  value: string
  label: string
  meta: string
}

export const popupPageOptions: readonly PopupLinkOption[] = [
  ...popupPlacements.map(({ path, label }) => ({
    value: path,
    label,
    meta: path,
  })),
  ...productCategories.map(({ id, label }) => {
    const path = getOrderCategoryHref(id)
    return { value: path, label, meta: path }
  }),
]

export function getPopupProductOptions(
  products: readonly PublicProduct[],
): PopupLinkOption[] {
  return createOrderProductCatalog(products).map((product) => ({
    value: product.id,
    label: product.productType,
    meta: getOrderCategoryHref(product.categoryId),
  }))
}

const noLink = {
  link_type: null,
  internal_path: null,
  product_id: null,
  external_url: null,
} satisfies Partial<PopupMutation>

export function getPopupExternalOption(query: string): PopupLinkOption | null {
  const href = getPopupHref({
    ...noLink,
    link_type: 'external',
    external_url: query,
  })
  return href
    ? { value: href, label: href, meta: '직접 URL 입력 · Enter' }
    : null
}

function getPopupLinkFields(
  value: string,
): Pick<
  PopupMutation,
  'link_type' | 'internal_path' | 'product_id' | 'external_url'
> | null {
  if (!value) return noLink
  if (isPopupProductId(value))
    return { ...noLink, link_type: 'product', product_id: value }
  const path = getPopupHref({
    ...noLink,
    link_type: 'page',
    internal_path: value,
  })
  if (path) return { ...noLink, link_type: 'page', internal_path: path }
  const external = getPopupExternalOption(value)
  return external
    ? { ...noLink, link_type: 'external', external_url: external.value }
    : null
}

export function getPopupLinkValue(
  row: AdminPopup,
  productOptions: readonly PopupLinkOption[],
) {
  if (row.link_type === 'product') {
    return (
      productOptions.find((product) => product.value === row.product_id)
        ?.value ?? ''
    )
  }
  return getPopupHref(row) ?? ''
}

export function getPopupLinkLabel(
  row: AdminPopup,
  options: readonly PopupLinkOption[],
) {
  const value = getPopupLinkValue(row, options)
  return (
    options.find((option) => option.value === value)?.label ?? (value || '-')
  )
}

export function getPopupPlacementLabel(row: AdminPopup) {
  if (row.placement_all) return '전체 페이지'
  const labels = popupPlacements
    .filter(({ key }) => row.placement_keys.includes(key))
    .map(({ label }) => label)
  if (labels.length > 1) return `${labels[0]} 외 ${labels.length - 1}개`
  return labels[0] ?? '-'
}

export const popupStatusLabels = {
  scheduled: '예정',
  active: '노출중',
  ended: '종료',
} as const

export type PopupExposureAction = 'end' | 'reopen'

export function getPopupExposureAction(
  row: AdminPopup,
  now = Date.now(),
): PopupExposureAction | null {
  if (Date.parse(row.end_at) <= now) return null
  return row.ended_at ? 'reopen' : 'end'
}

export function formatPopupKst(value: string, includeTime = false) {
  const kst = toPopupKstInput(value)
  if (!kst) return '-'
  const [date, time] = kst.split('T')
  const day = `${date.replaceAll('-', '. ')}.`
  return includeTime ? `${day} ${time}` : day
}

export function createPopupForm(
  row?: AdminPopup,
  products: readonly PopupLinkOption[] = [],
) {
  return {
    name: row?.name ?? '',
    link: row ? getPopupLinkValue(row, products) : '',
    placementAll: row?.placement_all ?? false,
    placementKeys: row?.placement_keys ?? ['home'],
    start: row ? (toPopupKstInput(row.start_at) ?? '') : '',
    end: row ? (toPopupKstInput(row.end_at) ?? '') : '',
  }
}

export type PopupForm = ReturnType<typeof createPopupForm>

export function getPopupImageError(file: File) {
  if (file.size > 10 * 1024 * 1024) return '이미지는 10MB 이하로 등록해주세요.'
  return getPopupImageExtension(file)
    ? ''
    : 'JPG, PNG, WEBP, AVIF 형식만 등록할 수 있습니다.'
}

export function validatePopupForm(form: PopupForm, hasImage: boolean) {
  const errors: Partial<
    Record<'name' | 'placement' | 'period' | 'image' | 'link', string>
  > = {}
  const name = form.name.trim()
  const start = fromPopupKstInput(form.start)
  const end = fromPopupKstInput(form.end)
  const link = getPopupLinkFields(form.link)
  if (!name) errors.name = '관리용 팝업명을 입력해주세요.'
  if (!form.placementAll && !form.placementKeys.length)
    errors.placement = '노출 위치를 선택해주세요.'
  if (!start || !end || start >= end)
    errors.period = '노출 시작과 종료를 확인해주세요.'
  if (!hasImage) errors.image = '이미지를 등록해주세요.'
  if (!link) errors.link = '이동 링크를 확인해주세요.'

  if (Object.keys(errors).length || !start || !end || !link)
    return { errors, input: null }
  return {
    errors,
    input: {
      ...link,
      name,
      placement_all: form.placementAll,
      placement_keys: form.placementKeys,
      start_at: start,
      end_at: new Date(Date.parse(end) + 59_999).toISOString(),
    } satisfies Omit<PopupMutation, 'image_path' | 'image_name'>,
  }
}
