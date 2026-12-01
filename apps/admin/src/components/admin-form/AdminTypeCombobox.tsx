import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { AdminIcon } from '../AdminIcon'
import './AdminTypeCombobox.css'

type ComboboxOption = {
  readonly value: string
  readonly label: string
  readonly meta?: string
}

type ComboboxItem = ComboboxOption & { readonly isCustom: boolean }

type AdminTypeComboboxProps = {
  readonly allowCustomValue?: boolean
  readonly errorMessage?: string
  readonly getCustomOption?: (query: string) => ComboboxOption | null
  readonly inputId: string
  readonly name: string
  readonly onClear?: (query: string) => void
  readonly onCommit: (value: string, signal?: AbortSignal) => void | Promise<void>
  readonly onDelete?: (value: string) => void
  readonly onInvalid?: () => void
  readonly options: readonly (string | ComboboxOption)[]
  readonly placeholder: string
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly value: string
}

function normalizeValue(value: string) {
  return value.trim().replace(/\s+/g, ' ')
}

export function AdminTypeCombobox({
  allowCustomValue = false,
  errorMessage,
  getCustomOption,
  inputId,
  name,
  onClear,
  onCommit,
  onDelete,
  onInvalid,
  options,
  placeholder,
  readOnly = false,
  required = true,
  value,
}: AdminTypeComboboxProps) {
  const listboxId = `${inputId}-options`
  const errorId = `${inputId}-error`
  const items = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option,
  )
  const selectedLabel = items.find((option) => option.value === value)?.label ?? value
  const [query, setQuery] = useState(selectedLabel)
  const [isOpen, setIsOpen] = useState(false)
  const [isFiltering, setIsFiltering] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const pendingCommit = useRef<AbortController | null>(null)
  useEffect(() => () => pendingCommit.current?.abort(), [])
  const normalizedQuery = normalizeValue(isFiltering ? query : selectedLabel)
  const comparableQuery = normalizedQuery.toLocaleLowerCase('ko-KR')
  const exactOptions = items.filter(
    (option) => normalizeValue(option.label).toLocaleLowerCase('ko-KR') === comparableQuery,
  )
  const exactOption = getCustomOption && exactOptions.length > 1 ? undefined : exactOptions[0]
  const filterQuery = isFiltering ? comparableQuery : ''
  const filteredOptions = items.filter((option) =>
    normalizeValue(option.label).toLocaleLowerCase('ko-KR').includes(filterQuery) ||
    option.meta?.toLocaleLowerCase('ko-KR').includes(filterQuery),
  )
  const customOption = normalizedQuery && !exactOption
    ? getCustomOption
      ? getCustomOption(query.trim())
      : allowCustomValue
        ? { value: normalizedQuery, label: normalizedQuery, meta: '새 유형 추가 · Enter' }
        : null
    : null
  const menuItems: ComboboxItem[] = [
    ...filteredOptions.map((option) => ({ ...option, isCustom: false })),
    ...(isFiltering && customOption
      ? [{ ...customOption, isCustom: true }]
      : []),
  ]
  const activeItemId =
    activeIndex >= 0 && activeIndex < menuItems.length ? `${listboxId}-${activeIndex}` : undefined

  function closeAndRestore() {
    pendingCommit.current?.abort()
    setIsOpen(false)
    setIsFiltering(false)
    setActiveIndex(-1)
    setQuery(selectedLabel)
  }

  async function commit(item: ComboboxItem) {
    pendingCommit.current?.abort()
    const controller = new AbortController()
    pendingCommit.current = controller
    try {
      const result = onCommit(item.value, controller.signal)
      if (result) await result
      if (controller.signal.aborted) return
      setQuery(item.label)
      setIsOpen(false)
      setIsFiltering(false)
      setActiveIndex(-1)
    } catch (error) {
      console.error('Failed to commit a content type.', error)
    }
  }

  function openMenu() {
    if (isOpen) return
    setQuery(selectedLabel)
    setIsOpen(true)
    setIsFiltering(false)
    setActiveIndex(-1)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((current) =>
        menuItems.length === 0 || current >= menuItems.length - 1 ? 0 : current + 1,
      )
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((current) =>
        menuItems.length === 0 || current <= 0 ? menuItems.length - 1 : current - 1,
      )
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      closeAndRestore()
      return
    }

    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return

    const activeItem = menuItems[activeIndex]
    if (!activeItem && !normalizedQuery) return
    event.preventDefault()

    if (activeItem) {
      commit(activeItem)
      return
    }

    if (exactOption) commit({ ...exactOption, isCustom: false })
    else if (customOption) commit({ ...customOption, isCustom: true })
  }

  return (
    <span
      className="admin-type-combobox"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeAndRestore()
      }}
    >
      <input
        aria-activedescendant={activeItemId}
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-describedby={errorMessage ? errorId : undefined}
        aria-expanded={isOpen}
        aria-haspopup={onDelete ? 'grid' : 'listbox'}
        aria-invalid={errorMessage ? true : undefined}
        autoComplete="off"
        className="admin-type-combobox__input"
        id={inputId}
        name={name}
        onChange={(event) => {
          pendingCommit.current?.abort()
          const nextQuery = event.currentTarget.value

          setQuery(nextQuery)
          setIsOpen(true)
          setIsFiltering(true)
          setActiveIndex(-1)

          if (normalizeValue(nextQuery) !== normalizeValue(selectedLabel)) onClear?.(nextQuery)
        }}
        onClick={openMenu}
        onFocus={openMenu}
        onInvalid={onInvalid}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        role="combobox"
        spellCheck={false}
        type="text"
        value={isOpen && isFiltering ? query : selectedLabel}
      />
      <span
        className={
          isOpen
            ? 'admin-type-combobox__icon admin-type-combobox__icon--open'
            : 'admin-type-combobox__icon'
        }
      >
        <AdminIcon name="chevron-down" />
      </span>

      {isOpen ? (
        <span
          className="admin-type-combobox__menu"
          id={listboxId}
          role={onDelete ? 'grid' : 'listbox'}
        >
          {menuItems.map((item, index) => {
            const option = (
              <button
                aria-selected={!item.isCustom && item.value === value}
                className={
                  index === activeIndex
                    ? 'admin-type-combobox__option admin-type-combobox__option--active'
                    : 'admin-type-combobox__option'
                }
                id={`${listboxId}-${index}`}
                key={`${item.isCustom}-${item.value}`}
                onClick={() => void commit(item)}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                role={onDelete ? 'gridcell' : 'option'}
                tabIndex={onDelete ? -1 : undefined}
                type="button"
              >
                <span>{item.label}</span>
                {item.meta ? (
                  <span className="admin-type-combobox__option-meta">{item.meta}</span>
                ) : null}
              </button>
            )

            return onDelete ? (
              <span
                className="admin-type-combobox__row"
                key={`${item.isCustom}-${item.value}`}
                role="row"
              >
                {option}
                {!item.isCustom ? (
                  <span role="gridcell">
                    <button
                      aria-label={`${item.label} 유형 삭제`}
                      className="admin-type-combobox__delete"
                      onClick={() => onDelete(item.value)}
                      onMouseDown={(event) => event.preventDefault()}
                      type="button"
                    >
                      <AdminIcon name="x-close" size={12} />
                    </button>
                  </span>
                ) : null}
              </span>
            ) : (
              option
            )
          })}
        </span>
      ) : null}
    </span>
  )
}
