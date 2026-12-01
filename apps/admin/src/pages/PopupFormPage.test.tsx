import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { PopupFormPage } from './PopupFormPage'
import type { AdminPopup } from './popupData'

const api = vi.hoisted(() => ({
  getAdminPopup: vi.fn(),
  endPopup: vi.fn(),
  reopenPopup: vi.fn(),
  updatePopup: vi.fn(),
}))
vi.mock('@repo/supabase/popups', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/supabase/popups')>()),
  ...api,
}))
vi.mock('@repo/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/supabase')>()),
  listPublishedProducts: async () => [],
}))
vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../lib/adminAssets', () => ({
  getPublicAssetUrl: () => '/popup.png',
  deletePublicAssets: vi.fn(),
  uploadPublicAsset: vi.fn(),
}))

const popup = {
  id: 'a',
  name: '원래 이름',
  image_path: 'popups/e17e3104-7c00-4266-bb0b-af0c61441fd3.png',
  image_name: '원본 행사 이미지.png',
  placement_all: false,
  placement_keys: ['home'],
  start_at: new Date(Date.now() - 86_400_000).toISOString(),
  end_at: new Date(Date.now() + 86_400_000).toISOString(),
  link_type: null,
  internal_path: null,
  external_url: null,
  product_id: null,
  ended_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00.123456Z',
} satisfies AdminPopup
const ended = {
  ...popup,
  ended_at: popup.start_at,
  updated_at: '2026-12-01T00:00:00.123457Z',
}
const reopened = {
  ...popup,
  updated_at: '2026-12-01T00:00:00.123458Z',
}

beforeEach(() => {
  vi.resetAllMocks()
  api.getAdminPopup.mockResolvedValue(popup)
})

async function renderEditedPopup() {
  render(
    <MemoryRouter initialEntries={['/popups/a']}>
      <Routes>
        <Route path="/popups/:popupId" element={<PopupFormPage />} />
        <Route path="/popups" element={<p>팝업 목록</p>} />
      </Routes>
    </MemoryRouter>,
  )
  const name =
    await screen.findByPlaceholderText('관리용 팝업명을 입력해주세요.')
  expect(
    screen.getByRole('button', { name: '선택한 팝업 이미지 삭제' }).textContent,
  ).toContain(popup.image_name)
  fireEvent.change(name, { target: { value: '작성 중인 이름' } })
}

async function endExposure() {
  fireEvent.click(screen.getByRole('button', { name: '노출 종료' }))
  const dialog = await screen.findByRole('alertdialog')
  fireEvent.click(within(dialog).getByRole('button', { name: '노출 종료' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
}

it('keeps the draft and saves against the revisions returned by its own end and reopen', async () => {
  api.endPopup.mockResolvedValue(ended)
  api.reopenPopup.mockResolvedValue(reopened)
  api.updatePopup.mockResolvedValue(reopened)
  await renderEditedPopup()
  await endExposure()
  expect(api.endPopup).toHaveBeenCalledWith({}, popup.id, popup.updated_at)

  fireEvent.click(screen.getByRole('button', { name: '다시 노출' }))
  await screen.findByRole('button', { name: '노출 종료' })
  expect(api.reopenPopup).toHaveBeenCalledWith({}, popup.id, ended.updated_at)

  fireEvent.click(screen.getByRole('button', { name: '수정하기' }))
  await screen.findByText('팝업 목록')
  expect(api.updatePopup).toHaveBeenCalledWith(
    {},
    popup.id,
    expect.objectContaining({
      name: '작성 중인 이름',
      image_path: popup.image_path,
    }),
    reopened.updated_at,
  )
})

it('does not take the newer revision when an attempted exposure change returns zero rows', async () => {
  api.endPopup.mockResolvedValue(null)
  api.getAdminPopup.mockResolvedValueOnce(popup).mockResolvedValueOnce({
    ...reopened,
    name: '다른 관리자 이름',
  })
  api.updatePopup.mockResolvedValue(null)
  await renderEditedPopup()
  await endExposure()
  expect(api.getAdminPopup).toHaveBeenCalledTimes(2)

  fireEvent.click(screen.getByRole('button', { name: '수정하기' }))
  await screen.findByText(
    '다른 작업에서 팝업이 변경되었습니다. 목록에서 다시 열어주세요.',
  )
  expect(api.updatePopup).toHaveBeenCalledWith(
    {},
    popup.id,
    expect.objectContaining({
      name: '작성 중인 이름',
      image_path: popup.image_path,
    }),
    popup.updated_at,
  )
})

it('opens either date picker on click while retaining keyboard input', async () => {
  await renderEditedPopup()
  for (const label of ['노출 시작', '노출 종료']) {
    const input = screen.getByLabelText<HTMLInputElement>(label, {
      exact: true,
    })
    const showPicker = vi.fn()
    Object.defineProperty(input, 'showPicker', { value: showPicker })

    expect(fireEvent.pointerDown(input, { pointerType: 'touch' })).toBe(true)
    fireEvent.focus(input)
    expect(fireEvent.keyDown(input, { key: '2' })).toBe(true)
    expect(showPicker).not.toHaveBeenCalled()
    expect(fireEvent.click(input)).toBe(false)
    expect(showPicker).toHaveBeenCalledOnce()

    fireEvent.change(input, { target: { value: '2026-12-01T09:30' } })
    expect(input.value).toBe('2026-12-01T09:30')
  }
})

it('keeps the native click when showPicker is unavailable or throws', async () => {
  await renderEditedPopup()
  const start = screen.getByLabelText('노출 시작', { exact: true })
  const end = screen.getByLabelText('노출 종료', { exact: true })
  const rejectedPicker = vi.fn(() => {
    throw new DOMException('No user activation', 'NotAllowedError')
  })
  Object.defineProperty(start, 'showPicker', { value: undefined })
  Object.defineProperty(end, 'showPicker', { value: rejectedPicker })

  expect(fireEvent.click(start)).toBe(true)
  expect(fireEvent.click(end)).toBe(true)
  expect(rejectedPicker).toHaveBeenCalledOnce()
})

it('disables both date inputs while saving', async () => {
  let finishSave!: (value: AdminPopup) => void
  api.updatePopup.mockImplementation(
    () =>
      new Promise<AdminPopup>((resolve) => {
        finishSave = resolve
      }),
  )
  await renderEditedPopup()
  const inputs = ['노출 시작', '노출 종료'].map((label) =>
    screen.getByLabelText<HTMLInputElement>(label, { exact: true }),
  )
  const showPicker = vi.fn()
  for (const input of inputs) {
    Object.defineProperty(input, 'showPicker', { value: showPicker })
  }

  fireEvent.click(screen.getByRole('button', { name: '수정하기' }))
  await waitFor(() => expect(api.updatePopup).toHaveBeenCalledOnce())
  for (const input of inputs) {
    expect(input.disabled).toBe(true)
    fireEvent.click(input)
  }
  expect(showPicker).not.toHaveBeenCalled()
  finishSave(popup)
  await screen.findByText('팝업 목록')
})
