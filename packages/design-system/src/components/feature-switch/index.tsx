"use client"

import * as React from "react"
import { cn } from "../../utils"
import { Switch } from "../switch"

export type FeatureSwitchTone = "discovery" | "highlight"

export interface FeatureSwitchProps {
  className?: string
  /** The feature's name; also the switch's accessible name. */
  label: string
  /** Sits right after the name, such as a "New" chip. */
  badge?: React.ReactNode
  /** The colour the switch takes while on. The name stays neutral. */
  tone?: FeatureSwitchTone
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Set while settings are open under it: the row drops the space it keeps below when alone. */
  expanded?: boolean
}

/** FeatureSwitch — a feature's name with its switch, at the foot of a settings panel. */
export function FeatureSwitch({
  className,
  label,
  badge,
  tone = "discovery",
  checked,
  onCheckedChange,
  expanded = false,
}: FeatureSwitchProps) {
  return (
    <div
      className={cn(
        "ds-featureSwitch",
        `ds-featureSwitch--${tone}`,
        expanded && "ds-featureSwitch--expanded",
        className,
      )}
      data-component="feature-switch"
    >
      {/* the switch is placed against this row, which the space below never resizes */}
      <div className="ds-featureSwitch__row">
        <span className="ds-featureSwitch__label">
          {label}
          {badge}
        </span>
        <Switch
          className="ds-featureSwitch__control"
          aria-label={label}
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
        />
      </div>
    </div>
  )
}
