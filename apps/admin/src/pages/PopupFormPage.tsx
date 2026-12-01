import { listPublishedProducts } from '@repo/supabase'
import {
  deletePopup,
  endPopup,
  getAdminPopup,
  reopenPopup,
} from '@repo/supabase/popups'
import { useEffect, useId, useRef, useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminIcon } from '../components/AdminIcon'
import {
  AdminDeleteDialog,
  AdminFormLayout,
  AdminTypeCombobox,
} from '../components/admin-form'
import { getPublicAssetUrl } from '../lib/adminAssets'
import { supabase } from '../lib/supabase'
import {
  createPopupForm,
  getPopupExposureAction,
  getPopupExternalOption,
  getPopupImageError,
  getPopupProductOptions,
  popupPageOptions,
  popupPlacements,
  validatePopupForm,
} from './popupData'
import type { AdminPopup, PopupExposureAction, PopupForm } from './popupData'
import {
  PopupConflictError,
  removePopupImage,
  saveAdminPopup,
} from './popupPersistence'
import { usePopupTime } from './usePopupTime'
import './BlogFormPage.css'
import './PopupPage.css'

function PlacementOption({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="blog-form-setting">
      <input
        checked={checked}
        className="blog-form__visually-hidden"
        onChange={(event) => onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      <span className="blog-form-setting__content">
        <span className="blog-form-setting__label">
          <span
            className={
              checked
                ? 'blog-form-setting__check blog-form-setting__check--checked'
                : 'blog-form-setting__check'
            }
          >
            <AdminIcon name="check" />
          </span>
          <span>{label}</span>
        </span>
      </span>
    </label>
  )
}

export function PopupFormPage() {
  const { popupId } = useParams<{ popupId: string }>()
  return <PopupFormContent key={popupId ?? 'new'} popupId={popupId} />
}

function PopupFormContent({ popupId }: { popupId: string | undefined }) {
  const formId = useId()
  const navigate = useNavigate()
  const imageInput = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)
  const registrationId = useRef<string | undefined>(undefined)
  const inFlight = useRef(false)
  const [form, setForm] = useState(createPopupForm)
  const [persisted, setPersisted] = useState<AdminPopup | null>(null)
  const [products, setProducts] = useState<
    ReturnType<typeof getPopupProductOptions>
  >([])
  const [file, setFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [errors, setErrors] = useState<
    ReturnType<typeof validatePopupForm>['errors']
  >({})
  const [fileError, setFileError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [operation, setOperation] = useState<
    'save' | 'delete' | PopupExposureAction | null
  >(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const now = usePopupTime(persisted)

  useEffect(() => {
    let current = true
    void Promise.all([
      popupId ? getAdminPopup(supabase, popupId) : Promise.resolve(null),
      listPublishedProducts(supabase),
    ])
      .then(([popup, productRows]) => {
        if (!current) return
        if (popupId && !popup) throw new Error('Popup not found.')
        const options = getPopupProductOptions(productRows)
        setProducts(options)
        setPersisted(popup)
        if (popup) {
          setForm(createPopupForm(popup, options))
          setImageUrl(getPublicAssetUrl(popup.image_path))
        }
      })
      .catch(() => {
        if (!current) return
        setLoadError('팝업 정보를 불러오지 못했습니다.')
        toast.error('팝업 정보를 불러오지 못했습니다.')
      })
      .finally(() => {
        if (current) setIsLoading(false)
      })
    return () => {
      current = false
    }
  }, [popupId])

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  function setField<K extends keyof PopupForm>(
    key: K,
    value: PopupForm[K],
    errorKey: keyof typeof errors,
  ) {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [errorKey]: undefined }))
  }

  function setImage(next: File | null) {
    if (next) {
      const error = getPopupImageError(next)
      setFileError(error)
      if (error) return
    } else {
      setFileError('')
    }
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = next ? URL.createObjectURL(next) : null
    setFile(next)
    setImageUrl(previewRef.current)
    setErrors((current) => ({ ...current, image: undefined }))
  }

  function handleImageDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    const dropped = event.dataTransfer.files[0]
    if (dropped && !inFlight.current) setImage(dropped)
  }

  function startOperation(next: NonNullable<typeof operation>) {
    inFlight.current = true
    setOperation(next)
    setSaveError('')
  }

  function finishOperation() {
    inFlight.current = false
    setOperation(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const validation = validatePopupForm(form, Boolean(imageUrl))
    setErrors(validation.errors)
    if (!validation.input || fileError) return

    startOperation('save')
    try {
      if (!persisted) registrationId.current ??= crypto.randomUUID()
      const { cleanupFailed } = await saveAdminPopup(
        validation.input,
        persisted,
        file,
        registrationId.current,
      )
      if (cleanupFailed)
        toast.error('기존 팝업 이미지 파일을 정리하지 못했습니다.')
      toast.success(popupId ? '팝업을 수정했습니다.' : '팝업을 등록했습니다.')
      navigate('/popups', { replace: Boolean(popupId) })
    } catch (error) {
      const message =
        error instanceof PopupConflictError
          ? '다른 작업에서 팝업이 변경되었습니다. 목록에서 다시 열어주세요.'
          : '팝업을 저장하지 못했습니다. 다시 시도해주세요.'
      setSaveError(message)
      toast.error(message)
    } finally {
      finishOperation()
    }
  }

  async function handleDelete() {
    if (!popupId || inFlight.current) return
    startOperation('delete')
    try {
      const deleted = await deletePopup(supabase, popupId)
      if (!deleted) throw new Error('Popup not found.')
      await removePopupImage(deleted.image_path).catch(() => {
        toast.error('팝업 이미지 파일을 정리하지 못했습니다.')
      })
      toast.success('팝업을 삭제했습니다.')
      navigate('/popups', { replace: true })
    } catch {
      setSaveError('팝업을 삭제하지 못했습니다.')
      toast.error('팝업을 삭제하지 못했습니다.')
    } finally {
      finishOperation()
    }
  }

  async function changeExposure(action: PopupExposureAction) {
    if (!popupId || !persisted || inFlight.current) return
    startOperation(action)
    const mutate = action === 'end' ? endPopup : reopenPopup
    const message =
      action === 'end'
        ? '팝업 노출을 종료하지 못했습니다.'
        : '팝업을 다시 노출하지 못했습니다.'
    try {
      const updated = await mutate(supabase, popupId, persisted.updated_at)
      if (!updated) toast.error(message)
      const latest = updated ?? (await getAdminPopup(supabase, popupId))
      if (latest)
        setPersisted({
          ...persisted,
          ended_at: latest.ended_at,
          end_at: latest.end_at,
          start_at: latest.start_at,
          // A refresh after a rejected operation only updates the exposure state.
          updated_at: updated?.updated_at ?? persisted.updated_at,
        })
      else setLoadError('팝업 정보를 불러오지 못했습니다.')
      if (updated)
        toast.success(
          action === 'end'
            ? '팝업 노출을 종료했습니다.'
            : '팝업을 다시 노출했습니다.',
        )
    } catch {
      toast.error(message)
    } finally {
      setConfirmEnd(false)
      finishOperation()
    }
  }

  const title = popupId ? '팝업 수정' : '신규 팝업 등록'
  const back = (
    <Link
      className="admin-form__button admin-form__button--outline"
      to="/popups"
    >
      목록으로
    </Link>
  )
  if (isLoading || loadError) {
    return (
      <AdminFormLayout
        actions={back}
        onSubmit={(event) => event.preventDefault()}
        title={title}
      >
        <p className="blog-form__error" role={loadError ? 'alert' : 'status'}>
          {loadError || '팝업 정보를 불러오는 중입니다.'}
        </p>
      </AdminFormLayout>
    )
  }

  const exposure = persisted && getPopupExposureAction(persisted, now)
  const imageError = fileError || errors.image
  const imageName = file?.name ?? persisted?.image_name
  const imageErrorId = `${formId}-image-error`
  const periodErrorId = `${formId}-period-error`
  const nameErrorId = `${formId}-name-error`
  const placementErrorId = `${formId}-placement-error`
  const exposureButtonId = `${formId}-exposure`

  return (
    <AdminFormLayout
      actions={
        <>
          {back}
          <div className="admin-form__actions-group">
            {exposure && (
              <button
                className="admin-form__button admin-form__button--outline"
                disabled={operation !== null}
                id={exposureButtonId}
                onClick={() =>
                  exposure === 'end'
                    ? setConfirmEnd(true)
                    : void changeExposure(exposure)
                }
                type="button"
              >
                {exposure === 'end' ? '노출 종료' : '다시 노출'}
              </button>
            )}
            {persisted && (
              <AdminDeleteDialog
                disabled={operation !== null}
                isDeleting={operation === 'delete'}
                itemLabel="팝업"
                onConfirm={handleDelete}
              />
            )}
            <button
              className="admin-form__button admin-form__button--solid"
              disabled={operation !== null}
              type="submit"
            >
              <span>
                {operation === 'save'
                  ? '저장 중...'
                  : popupId
                    ? '수정하기'
                    : '등록하기'}
              </span>
              <AdminIcon name="arrow-right" />
            </button>
          </div>
        </>
      }
      onSubmit={handleSubmit}
      title={title}
    >
      {saveError && (
        <p className="blog-form__error" role="alert">
          {saveError}
        </p>
      )}
      <label className="blog-form__field">
        <span className="blog-form__label">팝업명</span>
        <input
          aria-describedby={errors.name ? nameErrorId : undefined}
          aria-invalid={Boolean(errors.name)}
          aria-required="true"
          autoComplete="off"
          className="blog-form__control"
          onChange={(event) =>
            setField('name', event.currentTarget.value, 'name')
          }
          placeholder="관리용 팝업명을 입력해주세요."
          value={form.name}
        />
        {errors.name && (
          <span className="blog-form__error" id={nameErrorId} role="alert">
            {errors.name}
          </span>
        )}
      </label>

      <fieldset
        aria-describedby={imageError ? imageErrorId : undefined}
        className="blog-form__thumbnail-field popup-form-image"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleImageDrop}
      >
        <legend className="blog-form__label popup-field-legend">
          팝업 이미지
        </legend>
        <input
          accept="image/jpeg,image/png,image/webp,image/avif"
          aria-label="팝업 이미지 파일"
          aria-invalid={Boolean(imageError)}
          aria-describedby={imageError ? imageErrorId : undefined}
          className="blog-form__visually-hidden"
          disabled={operation !== null}
          onChange={(event) => {
            const next = event.currentTarget.files?.[0]
            if (next) setImage(next)
            event.currentTarget.value = ''
          }}
          ref={imageInput}
          tabIndex={-1}
          type="file"
        />
        {imageUrl ? (
          <div className="blog-form__thumbnail-preview-wrap">
            <button
              aria-label="팝업 이미지 교체"
              className="blog-form__dropzone blog-form__dropzone--preview"
              disabled={operation !== null}
              onClick={() => imageInput.current?.click()}
              type="button"
            >
              <img
                alt="선택한 팝업 이미지 미리보기"
                className="blog-form__thumbnail-preview"
                src={imageUrl}
              />
            </button>
            <button
              aria-label="선택한 팝업 이미지 삭제"
              className="blog-form__thumbnail-chip"
              disabled={operation !== null}
              onClick={() => setImage(null)}
              type="button"
            >
              <span className="blog-form__thumbnail-file-name">
                {imageName}
              </span>
              <AdminIcon name="x-close" />
            </button>
          </div>
        ) : (
          <div className="blog-form__dropzone popup-form-image__empty">
            <span className="blog-form__folder-icon">
              <AdminIcon name="folder-up" />
            </span>
            <div className="blog-form__dropzone-copy">
              <span>이미지를 등록해주세요.</span>
              <span>
                (권장 960 x 1260px · 320:420 비율 · JPG, PNG, WEBP, AVIF · 10MB
                이하)
              </span>
            </div>
            <button
              className="admin-form__button admin-form__button--outline"
              disabled={operation !== null}
              onClick={() => imageInput.current?.click()}
              type="button"
            >
              파일 선택
            </button>
          </div>
        )}
        {imageError && (
          <p className="blog-form__error" id={imageErrorId} role="alert">
            {imageError}
          </p>
        )}
      </fieldset>

      <div className="blog-form__field popup-form-link">
        <label className="blog-form__label" htmlFor={`${formId}-link`}>
          누르면 이동 (딥링크)
        </label>
        <AdminTypeCombobox
          errorMessage={errors.link}
          getCustomOption={getPopupExternalOption}
          inputId={`${formId}-link`}
          name="link"
          onClear={(query) => {
            if (!query.trim()) setField('link', '', 'link')
          }}
          onCommit={(value) => setField('link', value, 'link')}
          options={[...popupPageOptions, ...products]}
          placeholder="페이지명 또는 상품명으로 검색해주세요."
          required={false}
          value={form.link}
        />
      </div>

      <fieldset
        aria-describedby={errors.placement ? placementErrorId : undefined}
        className="blog-form__settings"
      >
        <legend className="blog-form__label popup-field-legend">
          노출 위치
        </legend>
        <PlacementOption
          checked={form.placementAll}
          label="전체 페이지"
          onChange={(checked) => setField('placementAll', checked, 'placement')}
        />
        <fieldset
          aria-label="페이지별 노출 위치"
          className="blog-form__settings popup-form-placement"
          disabled={form.placementAll}
        >
          {popupPlacements.map(({ key, label }) => (
            <PlacementOption
              checked={form.placementKeys.includes(key)}
              key={key}
              label={label}
              onChange={(checked) =>
                setField(
                  'placementKeys',
                  checked
                    ? [...form.placementKeys, key]
                    : form.placementKeys.filter((item) => item !== key),
                  'placement',
                )
              }
            />
          ))}
        </fieldset>
        {errors.placement && (
          <span className="blog-form__error" id={placementErrorId} role="alert">
            {errors.placement}
          </span>
        )}
      </fieldset>

      <fieldset className="blog-form__field">
        <legend className="blog-form__label popup-field-legend">
          노출 기간 (한국 시간)
        </legend>
        <div className="popup-form-period">
          {(['start', 'end'] as const).map((field) => (
            <div className="popup-form-period__endpoint" key={field}>
              <input
                aria-describedby={errors.period ? periodErrorId : undefined}
                aria-invalid={Boolean(errors.period)}
                aria-label={field === 'start' ? '노출 시작' : '노출 종료'}
                aria-required="true"
                className="blog-form__control blog-form__control--date"
                disabled={operation === 'save'}
                onChange={(event) =>
                  setField(field, event.currentTarget.value, 'period')
                }
                onClick={(event) => {
                  if (typeof event.currentTarget.showPicker !== 'function') return

                  try {
                    event.currentTarget.showPicker()
                    event.preventDefault()
                  } catch {
                    // Keep native input behavior if the browser rejects the picker.
                  }
                }}
                type="datetime-local"
                value={form[field]}
              />
            </div>
          ))}
        </div>
        {errors.period && (
          <span className="blog-form__error" id={periodErrorId} role="alert">
            {errors.period}
          </span>
        )}
      </fieldset>

      <AdminDeleteDialog
        confirmLabel="노출 종료"
        description="종료일이 남아 있어도 지금 바로 노출이 종료됩니다."
        finalFocusId={exposureButtonId}
        isDeleting={operation === 'end'}
        itemLabel="팝업"
        onConfirm={() => changeExposure('end')}
        onOpenChange={(open) => {
          if (!open && !inFlight.current) setConfirmEnd(false)
        }}
        open={confirmEnd}
        pendingLabel="종료 중"
        title="팝업 노출 종료"
      />
    </AdminFormLayout>
  )
}
