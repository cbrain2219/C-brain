import {
  createPopup,
  getAdminPopupByImagePath,
  getPopupImageExtension,
  isPopupImagePath,
  PopupWriteRejectedError,
  updatePopup,
} from '@repo/supabase/popups'
import type { PopupMutation } from '@repo/supabase/popups'
import { deletePublicAssets, uploadPublicAsset } from '../lib/adminAssets'
import { createPublicAssetPath } from '../lib/publicAssetPath'
import { supabase } from '../lib/supabase'
import type { AdminPopup } from './popupData'

export function removePopupImage(path: string) {
  if (isPopupImagePath(path)) return deletePublicAssets([path])
  return Promise.resolve()
}

export class PopupConflictError extends Error {}

export async function saveAdminPopup(
  input: Omit<PopupMutation, 'image_path' | 'image_name'>,
  persisted: AdminPopup | null,
  file: File | null,
  registrationId?: string,
) {
  const extension = file ? getPopupImageExtension(file) : null
  if (file && !extension) throw new Error('Invalid popup image.')
  const uploadedPath = extension
    ? createPublicAssetPath('popups', `popup.${extension}`)
    : null
  const imagePath = uploadedPath ?? persisted?.image_path
  const imageName = file?.name ?? persisted?.image_name
  if (!imagePath || !imageName?.trim()) throw new Error('Missing popup image.')

  let writeStarted = false
  let saved: AdminPopup | null
  try {
    if (file && uploadedPath)
      await uploadPublicAsset('popups', file, uploadedPath)

    const mutation = { ...input, image_path: imagePath, image_name: imageName }
    writeStarted = true
    saved = persisted
      ? await updatePopup(
          supabase,
          persisted.id,
          mutation,
          persisted.updated_at,
        )
      : await createPopup(supabase, mutation, registrationId)
    if (!saved) throw new PopupConflictError()
  } catch (error) {
    if (!uploadedPath) throw error
    if (
      !writeStarted ||
      error instanceof PopupConflictError ||
      error instanceof PopupWriteRejectedError
    ) {
      await removePopupImage(uploadedPath).catch(() => undefined)
      throw error
    }

    // A failed response can precede a commit, so a negative read cannot authorize deletion.
    saved = await getAdminPopupByImagePath(supabase, uploadedPath).catch(
      () => null,
    )
    if (!saved || (persisted && saved.id !== persisted.id)) throw error
  }

  let cleanupFailed = false
  if (persisted && persisted.image_path !== imagePath) {
    await removePopupImage(persisted.image_path).catch(() => {
      cleanupFailed = true
    })
  }
  return { cleanupFailed }
}
