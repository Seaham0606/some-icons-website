import { Reveal } from '@/components/home/Reveal'
import { useIcons } from '@/hooks/useIcons'
import { useVariableStore, VARIABLE_DEFAULTS } from '@/stores/variableStore'
import { isVariableStyle, type IconStyle } from '@/types/icon'
import { Chip, FeatureSwitch, InputField, Slider } from 'design-system'

type Setting = 'roundness' | 'smoothing' | 'stroke'

/** The snap points of each setting, by percentage. On one, its name shows instead of the number. */
const SNAP_NAMES: Record<Setting, Readonly<Record<number, string>>> = {
  roundness: { 0: 'Crisp', 100: 'Default', 200: 'Round' },
  smoothing: { 0: 'None', 60: 'iOS', 100: 'Max' },
  stroke: { 75: 'Light', 100: 'Regular', 125: 'Bold', 150: 'Heavy' },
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

interface VariableControlsProps {
  iconStyle: IconStyle
  onIconStyleChange: (style: IconStyle) => void
}

/**
 * Variable and Color are switches rather than styles of their own in the picker: Variable
 * width under Outline and Filled, where turning it on shows the settings, and Multicolor
 * under Filled.
 */
export function VariableControls({ iconStyle, onIconStyleChange }: VariableControlsProps) {
  const outline = iconStyle === 'outline' || iconStyle === 'variable'
  const variable = isVariableStyle(iconStyle)
  const { data: icons } = useIcons()
  // no switch until the index has filled drawings to show
  const hasFilled = icons?.some((icon) => icon.files.variableFilled) ?? false

  const variableSwitch = (on: IconStyle, off: IconStyle) => (
    <FeatureSwitch
      label="Variable width"
      tone="discovery"
      badge={<Chip variant="accent">Beta</Chip>}
      checked={iconStyle === on}
      expanded={iconStyle === on}
      onCheckedChange={(checked) => onIconStyleChange(checked ? on : off)}
    />
  )

  return (
    <>
      {outline ? variableSwitch('variable', 'outline') : null}
      {!outline && hasFilled ? variableSwitch('variableFilled', 'filled') : null}
      {!outline ? (
        <FeatureSwitch
          label="Multicolor"
          tone="highlight"
          badge={<Chip variant="accent">Beta</Chip>}
          checked={iconStyle === 'color'}
          expanded={false}
          onCheckedChange={(on) => onIconStyleChange(on ? 'color' : 'filled')}
        />
      ) : null}
      <Reveal open={variable}>
        <SettingField setting="stroke" label="Stroke" min={75} max={150} snapWithin={3} />
        <SettingField setting="roundness" label="Roundness" min={0} max={200} snapWithin={10} />
        <SettingField
          setting="smoothing"
          label="Corner smoothing"
          min={0}
          max={100}
          snapWithin={5}
        />
      </Reveal>
    </>
  )
}
