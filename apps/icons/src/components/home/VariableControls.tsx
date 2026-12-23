import { useVariableStore, VARIABLE_DEFAULTS } from '@/stores/variableStore'
import { Checkbox, InputField, Slider, type SliderMark } from 'design-system'

interface SettingProps {
  setting: 'roundness' | 'smoothing' | 'stroke'
  label: string
  min: number
  max: number
  marks: readonly SliderMark[]
  snapWithin: number
}

function ResetButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="label-xs homepage-infoPanel-labelReset"
      aria-label={`Reset ${label.toLowerCase()} to default`}
      onClick={onClick}
    >
      Reset
    </button>
  )
}

function SettingSlider({ setting, label, min, max, marks, snapWithin }: SettingProps) {
  const value = useVariableStore((s) => s[setting])
  const set = useVariableStore((s) => s.set)

  return (
    <Slider
      aria-label={label}
      aria-valuetext={`${value}%`}
      min={min}
      max={max}
      value={value}
      marks={marks}
      snapWithin={snapWithin}
      onValueChange={(next) => set({ [setting]: next })}
    />
  )
}

/** A label with the current value and, once changed, a way back to the default. */
function SettingField(props: SettingProps) {
  const { setting, label } = props
  const value = useVariableStore((s) => s[setting])
  const set = useVariableStore((s) => s.set)

  return (
    <InputField
      className="homepage-variableField"
      label={`${label} · ${value}%`}
      labelTrailingSlot={
        value !== VARIABLE_DEFAULTS[setting] ? (
          <ResetButton label={label} onClick={() => set({ [setting]: VARIABLE_DEFAULTS[setting] })} />
        ) : undefined
      }
      contentSlot={<SettingSlider {...props} />}
    />
  )
}

/** Squircle is switched on with a checkbox; the slider only shows while it is on. */
function SquircleField() {
  const squircle = useVariableStore((s) => s.squircle)
  const smoothing = useVariableStore((s) => s.smoothing)
  const set = useVariableStore((s) => s.set)
  const changed = squircle && smoothing !== VARIABLE_DEFAULTS.smoothing

  return (
    <InputField
      className="homepage-variableField"
      label={squircle ? `Squircle · ${smoothing}%` : 'Squircle'}
      labelTrailingSlot={
        <>
          {changed ? (
            <ResetButton
              label="Squircle"
              onClick={() => set({ smoothing: VARIABLE_DEFAULTS.smoothing })}
            />
          ) : null}
          <Checkbox
            aria-label="Squircle"
            checked={squircle}
            onChange={(e) => set({ squircle: e.target.checked })}
          />
        </>
      }
      showContentSlot={squircle}
      contentSlot={
        <SettingSlider
          setting="smoothing"
          label="Squircle"
          min={0}
          max={100}
          marks={[
            { value: 0, label: '0%' },
            { value: 60, label: '60%' },
            { value: 100, label: '100%' },
          ]}
          snapWithin={3}
        />
      }
    />
  )
}

export function VariableControls() {
  return (
    <>
      <SettingField
        setting="roundness"
        label="Roundness"
        min={0}
        max={200}
        marks={[
          { value: 0, label: '0%' },
          { value: 100, label: '100%' },
          { value: 200, label: '200%' },
        ]}
        snapWithin={6}
      />
      <SquircleField />
      <SettingField
        setting="stroke"
        label="Stroke"
        min={75}
        max={125}
        marks={[
          { value: 75, label: 'Light' },
          { value: 100, label: 'Regular' },
          { value: 125, label: 'Heavy' },
        ]}
        snapWithin={2}
      />
    </>
  )
}
