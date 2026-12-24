import { useVariableStore, VARIABLE_DEFAULTS } from '@/stores/variableStore'
import { Checkbox, InputField, Slider } from 'design-system'

interface SettingProps {
  setting: 'roundness' | 'smoothing' | 'stroke'
  label: string
  min: number
  max: number
  marks: readonly number[]
  snapWithin: number
}

/** One percentage setting; double-click returns it to the default. */
function SettingSlider({ setting, ...props }: SettingProps) {
  const value = useVariableStore((s) => s[setting])
  const set = useVariableStore((s) => s.set)

  return (
    <Slider
      {...props}
      value={value}
      valueText={`${value}%`}
      resetValue={VARIABLE_DEFAULTS[setting]}
      onValueChange={(next) => set({ [setting]: next })}
    />
  )
}

/** A slider under its label, laid out as the Style field is. */
function SettingField(props: SettingProps) {
  return <InputField label={props.label} contentSlot={<SettingSlider {...props} />} />
}

/** Squircle is switched on with a checkbox; the slider only shows while it is on. */
function SquircleField() {
  const squircle = useVariableStore((s) => s.squircle)
  const set = useVariableStore((s) => s.set)

  return (
    <InputField
      className="homepage-variableField"
      label="Squircle"
      labelTrailingSlot={
        <Checkbox
          aria-label="Squircle"
          checked={squircle}
          onChange={(e) => set({ squircle: e.target.checked })}
        />
      }
      showContentSlot={squircle}
      contentSlot={
        <SettingSlider
          setting="smoothing"
          label="Smoothing"
          min={0}
          max={100}
          marks={[0, 60, 100]}
          snapWithin={5}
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
        marks={[0, 100, 200]}
        snapWithin={10}
      />
      <SquircleField />
      <SettingField
        setting="stroke"
        label="Stroke"
        min={75}
        max={150}
        marks={[75, 100, 125, 150]}
        snapWithin={3}
      />
    </>
  )
}
