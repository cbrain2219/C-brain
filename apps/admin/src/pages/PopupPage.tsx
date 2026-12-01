import { listPublishedProducts } from '@repo/supabase'
import {
  endPopup,
  getPopupStatus,
  listAdminPopups,
  reopenPopup,
} from '@repo/supabase/popups'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AdminDeleteDialog } from '../components/admin-form'
import { AdminDataTableSection } from '../components/admin-table/AdminDataTableSection'
import type { AdminTableColumn } from '../components/admin-table/AdminDataTableSection'
import { supabase } from '../lib/supabase'
import {
  formatPopupKst,
  getPopupExposureAction,
  getPopupLinkLabel,
  getPopupPlacementLabel,
  getPopupProductOptions,
  popupPageOptions,
  popupStatusLabels,
} from './popupData'
import type { AdminPopup, PopupExposureAction } from './popupData'
import { usePopupTime } from './usePopupTime'
import './EbookPage.css'
import './PortfolioPage.css'
import './PopupPage.css'

export function PopupPage() {
  const [rows, setRows] = useState<AdminPopup[]>([])
  const [options, setOptions] = useState(popupPageOptions)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('전체')
  const [search, setSearch] = useState('')
  const [confirmRow, setConfirmRow] = useState<AdminPopup | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const now = usePopupTime(rows)

  useEffect(() => {
    let current = true
    void Promise.all([
      listAdminPopups(supabase),
      listPublishedProducts(supabase),
    ])
      .then(([popups, products]) => {
        if (!current) return
        setRows(popups)
        setOptions([...popupPageOptions, ...getPopupProductOptions(products)])
      })
      .catch(() => {
        if (!current) return
        setLoadError('팝업 목록을 불러오지 못했습니다.')
        toast.error('팝업 목록을 불러오지 못했습니다.')
      })
      .finally(() => {
        if (current) setIsLoading(false)
      })
    return () => {
      current = false
    }
  }, [])

  async function changeExposure(id: string, action: PopupExposureAction) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    const operation = action === 'end' ? endPopup : reopenPopup
    const errorMessage =
      action === 'end'
        ? '팝업 노출을 종료하지 못했습니다.'
        : '팝업을 다시 노출하지 못했습니다.'
    try {
      const updated = await operation(supabase, id)
      if (!updated) {
        toast.error(errorMessage)
        try {
          setRows(await listAdminPopups(supabase))
        } catch {
          toast.error('팝업 목록을 불러오지 못했습니다.')
        }
        return
      }
      setRows((current) =>
        current.map((row) => (row.id === updated.id ? updated : row)),
      )
      toast.success(
        action === 'end'
          ? '팝업 노출을 종료했습니다.'
          : '팝업을 다시 노출했습니다.',
      )
    } catch {
      toast.error(errorMessage)
    } finally {
      setConfirmRow(null)
      setPending(false)
      inFlight.current = false
    }
  }

  const columns: readonly AdminTableColumn<AdminPopup>[] = [
    {
      id: 'status',
      header: '상태',
      track: '112fr',
      renderCell: (row) => {
        const status = getPopupStatus(row, now)
        return (
          <span
            className={
              status === 'active'
                ? 'admin-data-table__status'
                : 'admin-data-table__status admin-data-table__status--draft'
            }
          >
            <span className="admin-data-table__status-dot" />
            <span>{popupStatusLabels[status]}</span>
          </span>
        )
      },
    },
    {
      id: 'name',
      header: '팝업명',
      track: '234fr',
      renderCell: (row) => (
        <span className="admin-data-table__title-cell">{row.name}</span>
      ),
    },
    {
      id: 'link',
      header: '이동 링크',
      track: '218fr',
      renderCell: (row) => (
        <span className="admin-data-table__summary-cell">
          {getPopupLinkLabel(row, options)}
        </span>
      ),
    },
    {
      id: 'placement',
      header: '노출 위치',
      track: '164fr',
      renderCell: getPopupPlacementLabel,
    },
    {
      id: 'period',
      header: '노출 기간',
      track: '280fr',
      renderCell: (row) => (
        <span className="popup-table-period">
          <span>{formatPopupKst(row.start_at, true)} ~</span>
          <span>{formatPopupKst(row.end_at, true)}</span>
        </span>
      ),
    },
    {
      id: 'date',
      header: '등록일자',
      track: '120fr',
      renderCell: (row) => formatPopupKst(row.created_at),
    },
    {
      id: 'exposure',
      header: '종료',
      track: '120fr',
      renderCell: (row) => {
        const action = getPopupExposureAction(row, now)
        if (!action) return '-'
        return (
          <button
            className="ebook-page__copy-button"
            disabled={pending}
            id={`popup-exposure-${row.id}`}
            onClick={() =>
              action === 'end'
                ? setConfirmRow(row)
                : void changeExposure(row.id, action)
            }
            type="button"
          >
            {action === 'end' ? '노출 종료' : '다시 노출'}
          </button>
        )
      },
    },
    {
      id: 'detail',
      header: '상세',
      track: '128fr',
      renderCell: (row) => (
        <Link className="admin-data-table__link" to={`/popups/${row.id}`}>
          상세
        </Link>
      ),
    },
  ]
  const query = search.trim().toLocaleLowerCase('ko-KR')
  const visible = rows.filter(
    (row) =>
      (filter === '전체' ||
        filter === popupStatusLabels[getPopupStatus(row, now)]) &&
      row.name.toLocaleLowerCase('ko-KR').includes(query),
  )

  return (
    <main className="portfolio-page popup-list-page" aria-label="팝업 관리">
      <AdminDataTableSection
        bottomAction={{ href: '/popups/new', label: '신규 팝업 등록' }}
        columns={columns}
        emptyMessage={
          loadError ||
          (isLoading
            ? '팝업을 불러오는 중입니다.'
            : '조회할 데이터가 없습니다.')
        }
        filters={[
          {
            id: 'status',
            label: '상태 필터',
            options: ['전체', ...Object.values(popupStatusLabels)],
          },
        ]}
        filterValues={{ status: filter }}
        getRowKey={(row) => row.id}
        onFilterValueChange={(_, value) => setFilter(value)}
        onSearchValueChange={setSearch}
        rows={visible}
        search={{ label: '검색', placeholder: '팝업명으로 검색해주세요.' }}
        searchValue={search}
        title="팝업 등록 현황"
      />
      <AdminDeleteDialog
        confirmLabel="노출 종료"
        description="종료일이 남아 있어도 지금 바로 노출이 종료됩니다."
        finalFocusId={
          confirmRow ? `popup-exposure-${confirmRow.id}` : undefined
        }
        isDeleting={pending}
        itemLabel="팝업"
        onConfirm={() => {
          if (confirmRow) return changeExposure(confirmRow.id, 'end')
        }}
        onOpenChange={(open) => {
          if (!open && !inFlight.current) setConfirmRow(null)
        }}
        open={confirmRow !== null}
        pendingLabel="종료 중"
        title="팝업 노출 종료"
      />
    </main>
  )
}
