import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { getPopupStatus } from '@repo/supabase/popups'
import {
  createPopupForm,
  formatPopupKst,
  getPopupExposureAction,
  getPopupExternalOption,
  getPopupLinkValue,
  getPopupPlacementLabel,
  popupPageOptions,
  validatePopupForm,
} from '../src/pages/popupData.ts'

const valid = {
  ...createPopupForm(),
  name: ' 내부 이름 ',
  start: '2026-12-01T09:00',
  end: '2026-12-01T10:00',
}
const productId = 'e17e3104-7c00-4266-bb0b-af0c61441fd3'
const product = { value: productId, label: '로고', meta: '/order/logo' }

test('popup link cells reuse the standard ellipsis class', async () => {
  const source = await readFile(
    new URL('../src/pages/PopupPage.tsx', import.meta.url),
    'utf8',
  )
  assert.match(
    source,
    /className="admin-data-table__summary-cell">\s*\{getPopupLinkLabel\(row, options\)\}/,
  )
})

test('popup form requires image, name, a location and an increasing KST period', () => {
  assert.deepEqual(
    Object.keys(
      validatePopupForm(
        {
          ...createPopupForm(),
          placementKeys: [],
        },
        false,
      ).errors,
    ).sort(),
    ['image', 'name', 'period', 'placement'],
  )
  assert.equal(
    validatePopupForm({ ...valid, end: valid.start }, true).input,
    null,
  )
  assert.equal(
    validatePopupForm({ ...valid, start: '2026-02-30T09:00' }, true).input,
    null,
  )

  const { input } = validatePopupForm(
    {
      ...valid,
      placementAll: true,
      placementKeys: [],
    },
    true,
  )
  assert.equal(input.name, '내부 이름')
  assert.equal(input.start_at, '2026-12-01T00:00:00.000Z')
  assert.equal(input.end_at, '2026-12-01T01:00:59.999Z')
  assert.equal(input.placement_all, true)
  assert.equal(input.link_type, null)
  assert.equal(
    getPopupPlacementLabel({
      placement_all: false,
      placement_keys: ['about', 'home'],
    }),
    '홈 외 1개',
  )
})

test('end-of-day exposure includes the last second and retains its displayed minute on edit', () => {
  const form = { ...valid, end: '2026-12-01T23:59' }
  const { input } = validatePopupForm(form, true)
  assert.ok(input)
  assert.equal(input.end_at, '2026-12-01T14:59:59.999Z')

  const row = { ...input, ended_at: null }
  assert.equal(
    getPopupStatus(row, Date.parse('2026-12-01T14:59:59Z')),
    'active',
  )
  assert.equal(getPopupStatus(row, Date.parse(input.end_at)), 'ended')

  for (const end_at of ['2026-12-01T14:59:00.000Z', input.end_at]) {
    const edited = createPopupForm({ ...row, end_at })
    assert.equal(edited.end, form.end)
    assert.equal(formatPopupKst(end_at, true), '2026. 12. 01. 23:59')
    assert.equal(validatePopupForm(edited, true).input.end_at, input.end_at)
  }
})

test('deep links keep distinct values and missing products open as an empty link', () => {
  assert.deepEqual(
    popupPageOptions.find((option) => option.label === '로고'),
    {
      label: '로고',
      meta: '/order/logo',
      value: '/order/logo',
    },
  )
  assert.equal(
    validatePopupForm({ ...valid, link: '/order/logo' }, true).input.link_type,
    'page',
  )
  assert.equal(
    validatePopupForm({ ...valid, link: productId }, true).input.product_id,
    productId,
  )
  assert.equal(getPopupExternalOption('javascript:alert(1)'), null)
  assert.equal(
    validatePopupForm({ ...valid, link: 'javascript:alert(1)' }, true).input,
    null,
  )
  assert.equal(
    validatePopupForm({ ...valid, link: ' https://example.net ' }, true).input
      .external_url,
    'https://example.net/',
  )
  const row = { link_type: 'product', product_id: productId }
  assert.equal(getPopupLinkValue(row, [product]), productId)
  assert.equal(getPopupLinkValue(row, []), '')
  assert.equal(getPopupLinkValue({ ...row, product_id: null }, [product]), '')
})

test('ending and reopening remain available only until the scheduled end', () => {
  const end = Date.parse(valid.end + ':00+09:00')
  const row = { end_at: new Date(end).toISOString(), ended_at: null }
  assert.equal(getPopupExposureAction(row, end - 1), 'end')
  assert.equal(
    getPopupExposureAction({ ...row, ended_at: row.end_at }, end - 1),
    'reopen',
  )
  assert.equal(getPopupExposureAction(row, end), null)
})
