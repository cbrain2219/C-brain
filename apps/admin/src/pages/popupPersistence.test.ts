import { beforeEach, expect, it, vi } from 'vitest'
import type { PopupMutation } from '@repo/supabase/popups'
import { PopupWriteRejectedError } from '@repo/supabase/popups'
import type { AdminPopup } from './popupData'
import { PopupConflictError, saveAdminPopup } from './popupPersistence'

const api = vi.hoisted(() => ({
  createPopup: vi.fn(),
  updatePopup: vi.fn(),
  getAdminPopupByImagePath: vi.fn(),
  uploadPublicAsset: vi.fn(),
  deletePublicAssets: vi.fn(),
}))
vi.mock('@repo/supabase/popups', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/supabase/popups')>()),
  createPopup: api.createPopup,
  updatePopup: api.updatePopup,
  getAdminPopupByImagePath: api.getAdminPopupByImagePath,
}))
vi.mock('../lib/adminAssets', () => ({
  uploadPublicAsset: api.uploadPublicAsset,
  deletePublicAssets: api.deletePublicAssets,
}))
vi.mock('../lib/supabase', () => ({ supabase: {} }))

const existingPath = 'popups/e17e3104-7c00-4266-bb0b-af0c61441fd3.png'
const input = {
  name: '내부 이름',
  placement_all: false,
  placement_keys: ['home'],
  start_at: '2026-12-01T00:00:00.000Z',
  end_at: '2026-12-02T00:00:00.000Z',
  link_type: null,
  internal_path: null,
  external_url: null,
  product_id: null,
} satisfies Omit<PopupMutation, 'image_path' | 'image_name'>
const row = {
  ...input,
  image_path: existingPath,
  image_name: '기존 이미지.png',
  id: 'a',
  ended_at: null,
  created_at: input.start_at,
  updated_at: '2026-12-01T00:00:00.123456Z',
} satisfies AdminPopup
const file = new File(['content'], 'preview.avif')

beforeEach(() => {
  vi.resetAllMocks()
  api.deletePublicAssets.mockResolvedValue(undefined)
})

it('uploads a validated path, commits a conditional replacement, then removes the old image', async () => {
  api.updatePopup.mockResolvedValue(row)
  await expect(saveAdminPopup(input, row, file)).resolves.toEqual({
    cleanupFailed: false,
  })
  const [, , path] = api.uploadPublicAsset.mock.calls[0]!
  expect(path).toMatch(/^popups\/[0-9a-f-]+\.avif$/)
  expect(api.updatePopup).toHaveBeenCalledWith(
    {},
    row.id,
    { ...input, image_path: path, image_name: file.name },
    row.updated_at,
  )
  expect(api.deletePublicAssets).toHaveBeenCalledWith([existingPath])
  expect(api.uploadPublicAsset.mock.invocationCallOrder[0]).toBeLessThan(
    api.updatePopup.mock.invocationCallOrder[0]!,
  )
  expect(api.updatePopup.mock.invocationCallOrder[0]).toBeLessThan(
    api.deletePublicAssets.mock.invocationCallOrder[0]!,
  )
})

it('stores the original file name when registering a popup', async () => {
  api.createPopup.mockResolvedValue(row)
  await saveAdminPopup(input, null, file)
  const path = api.uploadPublicAsset.mock.calls[0]![2]
  expect(api.createPopup).toHaveBeenCalledWith(
    {},
    { ...input, image_path: path, image_name: file.name },
    undefined,
  )
})

it('surfaces a stale text-only edit without uploading or removing an image', async () => {
  api.updatePopup.mockResolvedValueOnce(null)
  const changes = { ...input, name: '다른 탭에서 수정' }
  await expect(saveAdminPopup(changes, row, null)).rejects.toBeInstanceOf(
    PopupConflictError,
  )
  expect(api.updatePopup).toHaveBeenCalledWith(
    {},
    row.id,
    { ...changes, image_path: existingPath, image_name: row.image_name },
    row.updated_at,
  )
  expect(api.uploadPublicAsset).not.toHaveBeenCalled()
  expect(api.deletePublicAssets).not.toHaveBeenCalled()
})

it('removes only the new image after a rejected or zero-row write', async () => {
  api.updatePopup.mockResolvedValueOnce(null)
  await expect(saveAdminPopup(input, row, file)).rejects.toBeInstanceOf(
    PopupConflictError,
  )
  expect(api.deletePublicAssets).toHaveBeenCalledWith([
    api.uploadPublicAsset.mock.calls[0]![2],
  ])
  expect(api.getAdminPopupByImagePath).not.toHaveBeenCalled()

  const rejected = new PopupWriteRejectedError()
  api.createPopup.mockRejectedValueOnce(rejected)
  await expect(saveAdminPopup(input, null, file)).rejects.toBe(rejected)
  expect(api.deletePublicAssets).toHaveBeenLastCalledWith([
    api.uploadPublicAsset.mock.calls[1]![2],
  ])
})

it('keeps the new image if a lost write response cannot be resolved', async () => {
  const interrupted = new Error('response lost')
  api.createPopup.mockRejectedValueOnce(interrupted)
  api.getAdminPopupByImagePath.mockRejectedValueOnce(
    new Error('read unavailable'),
  )
  await expect(saveAdminPopup(input, null, file)).rejects.toBe(interrupted)
  expect(api.getAdminPopupByImagePath).toHaveBeenCalledWith(
    {},
    api.uploadPublicAsset.mock.calls[0]![2],
  )
  expect(api.deletePublicAssets).not.toHaveBeenCalled()
})

it('treats a positive read-back for the new image as a committed write', async () => {
  api.updatePopup.mockRejectedValueOnce(new Error('response lost'))
  api.getAdminPopupByImagePath.mockImplementation(async (_, path) => ({
    ...row,
    image_path: path,
  }))
  await expect(saveAdminPopup(input, row, file)).resolves.toEqual({
    cleanupFailed: false,
  })
  expect(api.getAdminPopupByImagePath).toHaveBeenCalledWith(
    {},
    api.uploadPublicAsset.mock.calls[0]![2],
  )
  expect(api.deletePublicAssets).toHaveBeenCalledExactlyOnceWith([existingPath])
})
