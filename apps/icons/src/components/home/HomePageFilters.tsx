import { ScrollEdge } from '@/components/overlay/ScrollEdge'
import { getCategoryIcon, getCategoryLabel } from '@/lib/category-icons'
import { getCategories, getCategoryCounts, useIcons } from '@/hooks/useIcons'
import { useFilterStore } from '@/stores/filterStore'
import { stylePath, type IconStyle } from '@/types/icon'
import { VariableControls } from '@/components/home/VariableControls'
import {
  DropdownMenu,
  DropdownOption,
  Input,
  InputField,
  InputSection,
  SegmentedControl,
  SomeIcon,
} from 'design-system'
import { useEffect, useRef } from 'react'
import { STYLES } from '../../lib/icon-core/styles'

export function HomeCategoryList({
  listClassName,
}: {
  listClassName?: string
}) {
  const { data: allIcons } = useIcons()
  const style = useFilterStore((s) => s.style)
  // only what exists in the style on screen: its categories, and counts to match
  const icons = allIcons?.filter((icon) => stylePath(icon, style))
  const categories = getCategories(icons)
  const counts = getCategoryCounts(icons)
  const category = useFilterStore((s) => s.category)
  const setCategory = useFilterStore((s) => s.setCategory)
  const selectedRowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const selected = selectedRowRef.current
    if (!selected) return
    const id = window.setTimeout(() => {
      selected.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }, 0)
    return () => window.clearTimeout(id)
  }, [category])

  // the chosen category may have nothing in the style just switched to
  const gone = icons != null && category !== 'all' && !categories.includes(category)
  useEffect(() => {
    if (gone) setCategory('all')
  }, [gone, setCategory])

  const allCategories = ['all', ...categories]
  // Filled and Multicolor draw the rows' icons filled, like the grid
  const rowIconStyle = styleSegment(style) === 'fill' ? 'fill' : 'line'

  return (
    <DropdownMenu
      className={listClassName ?? 'homepage-categoryList'}
      role="listbox"
      aria-label="Categories"
      slidingSelection
    >
      {allCategories.map((cat) => (
        <div
          key={cat}
          className="homepage-categoryRow"
          ref={category === cat ? selectedRowRef : null}
        >
          <DropdownOption
            role="option"
            selected={category === cat}
            leadingSlot={
              <SomeIcon
                iconName={getCategoryIcon(cat)}
                iconStyle={rowIconStyle}
                iconSize="sm"
                padding="050"
              />
            }
            trailingSlot={
              <span className="ds-dropdownOption__iconCount">
                {icons == null ? '—' : (counts[cat] ?? 0)}
              </span>
            }
            onClick={() => setCategory(cat)}
          >
            {getCategoryLabel(cat)}
          </DropdownOption>
        </div>
      ))}
    </DropdownMenu>
  )
}

export const STYLE_SEGMENT_OPTIONS = [
  { value: 'line' as const, label: STYLES.line.name },
  { value: 'fill' as const, label: STYLES.fill.name },
] satisfies ReadonlyArray<{ value: IconStyle; label: string }>

/** The picker's segment for a style: Variable and Color are switches under Line and Fill. */
export const styleSegment = (style: IconStyle): IconStyle =>
  style === 'variableLine' ? 'line' : style === 'color' || style === 'variableFill' ? 'fill' : style

export interface HomePageFilterStackProps {
  showSearch?: boolean
  searchQuery: string
  onSearchChange: (value: string) => void
  iconStyle: IconStyle
  onIconStyleChange: (style: IconStyle) => void
  categoryListClassName?: string
  categorySectionClassName?: string
}

export function HomePageFilterStack({
  showSearch = true,
  searchQuery,
  onSearchChange,
  iconStyle,
  onIconStyleChange,
  categoryListClassName,
  categorySectionClassName,
}: HomePageFilterStackProps) {
  return (
    <>
      <InputSection
        showLabel={false}
        className="homepage-sidebarSection--hug"
        contentSlot={
          <>
            {showSearch ? (
              <InputField
                showLabel={false}
                contentSlot={
                  <Input
                    type="text"
                    placeholder="Search icons..."
                    autoComplete="off"
                    aria-label="Search icons"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    leadingSlot={
                      <SomeIcon
                        iconName="search"
                        iconStyle="line"
                        iconSize="md"
                        padding="2"
                      />
                    }
                    trailingSlot={
                      searchQuery.length > 0 ? (
                        <button
                          type="button"
                          className="ds-input__trailingAction"
                          aria-label="Clear search"
                          onMouseDown={(e) => {
                            e.preventDefault()
                          }}
                          onClick={() => {
                            onSearchChange('')
                          }}
                        >
                          <SomeIcon
                            iconName="multiply"
                            iconStyle="line"
                            iconSize="sm"
                            padding="050"
                            color="var(--color-main-quaternary)"
                          />
                        </button>
                      ) : undefined
                    }
                  />
                }
              />
            ) : null}
            <InputField
              label="Style"
              contentSlot={
                <SegmentedControl<IconStyle>
                  options={STYLE_SEGMENT_OPTIONS}
                  value={styleSegment(iconStyle)}
                  onChange={(next) => {
                    // pressing the segment already shown keeps its switch as it is
                    if (next !== styleSegment(iconStyle)) onIconStyleChange(next)
                  }}
                />
              }
            />
            <VariableControls iconStyle={iconStyle} onIconStyleChange={onIconStyleChange} />
          </>
        }
      />
      <InputSection
        showLabel={false}
        contentScrollable
        className={
          categorySectionClassName ?? 'homepage-sidebarCategorySection'
        }
        contentSlot={
          <>
            <HomeCategoryList listClassName={categoryListClassName} />
            <ScrollEdge />
          </>
        }
      />
    </>
  )
}
