import {
  DEFAULT_ICON_SHAPE,
  SMOOTHING_SNAP,
  STROKE_WEIGHTS,
} from '@/lib/icon-shape'
import { useShapeStore } from '@/stores/shapeStore'
import { InputField } from 'design-system'

interface ShapeSliderProps {
  label: string
  valueLabel: string
  value: number
  min: number
  max: number
  step: number
  /** Values marked under the track. */
  marks?: readonly number[]
  onChange: (value: number) => void
  onReset?: () => void
}

function ShapeSlider({
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  marks,
  onChange,
  onReset,
}: ShapeSliderProps) {
  return (
    <InputField
      className="homepage-shapeField"
      label={`${label} · ${valueLabel}`}
      labelTrailingSlot={
        onReset ? (
          <button
            type="button"
            className="label-xs homepage-infoPanel-labelReset"
            aria-label={`Reset ${label.toLowerCase()} to default`}
            onClick={onReset}
          >
            Reset
          </button>
        ) : undefined
      }
      contentSlot={
        <div className="homepage-shapeSlider">
          <input
            type="range"
            aria-label={label}
            aria-valuetext={valueLabel}
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
          />
          {marks ? (
            <div className="homepage-shapeSlider__marks label-xs" aria-hidden>
              {marks.map((mark) => (
                <span key={mark} style={{ '--at': (mark - min) / (max - min) } as React.CSSProperties}>
                  {mark}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      }
    />
  )
}

/** Shape settings. `corners` adds roundness and squircle, which need round data. */
export function IconShapeControls({ corners }: { corners: boolean }) {
  const roundness = useShapeStore((s) => s.roundness)
  const smoothing = useShapeStore((s) => s.smoothing)
  const weight = useShapeStore((s) => s.weight)
  const setShape = useShapeStore((s) => s.setShape)

  const snap = SMOOTHING_SNAP * 100
  const resetter = (key: keyof typeof DEFAULT_ICON_SHAPE, current: number) =>
    current === DEFAULT_ICON_SHAPE[key]
      ? undefined
      : () => setShape({ [key]: DEFAULT_ICON_SHAPE[key] })

  return (
    <>
      {corners && (
        <>
          <ShapeSlider
            label="Roundness"
            valueLabel={`${Math.round(roundness * 100)}%`}
            value={Math.round(roundness * 100)}
            min={0}
            max={100}
            step={1}
            onChange={(v) => setShape({ roundness: v / 100 })}
            onReset={resetter('roundness', roundness)}
          />
          <ShapeSlider
            label="Squircle"
            valueLabel={`${Math.round(smoothing * 100)}%`}
            value={Math.round(smoothing * 100)}
            min={0}
            max={100}
            step={1}
            marks={[snap]}
            onChange={(v) => setShape({ smoothing: (Math.abs(v - snap) <= 4 ? snap : v) / 100 })}
            onReset={resetter('smoothing', smoothing)}
          />
        </>
      )}
      <ShapeSlider
        label="Stroke"
        valueLabel={String(weight)}
        value={weight}
        min={STROKE_WEIGHTS[0]}
        max={STROKE_WEIGHTS[STROKE_WEIGHTS.length - 1]}
        step={100}
        marks={STROKE_WEIGHTS}
        onChange={(v) => setShape({ weight: v })}
        onReset={resetter('weight', weight)}
      />
    </>
  )
}
