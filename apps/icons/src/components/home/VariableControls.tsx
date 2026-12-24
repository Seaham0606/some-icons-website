import { useVariableStore, VARIABLE_DEFAULTS } from '@/stores/variableStore'
import { Checkbox, InputField, Slider } from 'design-system'

type Setting = 'roundness' | 'smoothing' | 'stroke'

/** The snap points of each setting, by percentage. On one, its name shows instead of the number. */
const SNAP_NAMES: Record<Setting, Readonly<Record<number, string>>> = {
  roundness: { 0: 'Crisp', 100: 'Default', 200: 'Round' },
  smoothing: { 0: 'None', 60: 'iOS', 100: 'Max' },
  stroke: { 75: 'Light', 100: 'Regular', 125: 'Heavy', 150: 'Extra heavy' },
}

const readout = (setting: Setting, value: number) => SNAP_NAMES[setting][value] ?? `${value}%`

interface SettingProps {
  setting: Setting
  label: string
  min: number
  max: number
  snapWithin: number
}

/** One percentage setting; double-click returns it to the default. */
function SettingSlider({ setting, ...props }: SettingProps) {
  const value = useVariableStore((s) => s[setting])
  const set = useVariableStore((s) => s.set)

  return (
    <Slider
      {...props}
      marks={Object.keys(SNAP_NAMES[setting]).map(Number)}
      value={value}
      valueText={readout(setting, value)}
      resetValue={VARIABLE_DEFAULTS[setting]}
      onValueChange={(next) => set({ [setting]: next })}
    />
  )
}

/** A slider under its label, laid out as the Style field is. */
function SettingField(props: SettingProps) {
  return (
    <InputField
      className="homepage-variableField"
      label={props.label}
      contentSlot={<SettingSlider {...props} />}
    />
  )
}

/** Squircle is switched on with a checkbox; the slider only shows while it is on. */
function SquircleField() {
  const squircle = useVariableStore((s) => s.squircle)
  const set = useVariableStore((s) => s.set)

  return (
    <InputField
      className="homepage-variableField"
      label="Corner smoothing"
      labelTrailingSlot={
        <Checkbox
          aria-label="Corner smoothing"
          checked={squircle}
          onChange={(e) => set({ squircle: e.target.checked })}
        />
      }
      showContentSlot={squircle}
      contentSlot={
        <SettingSlider
          setting="smoothing"
          label="Corner smoothing"
          min={0}
          max={100}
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
        snapWithin={10}
      />
      <SquircleField />
      <SettingField
        setting="stroke"
        label="Stroke"
        min={75}
        max={150}
        snapWithin={3}
      />
    </>
  )
}
