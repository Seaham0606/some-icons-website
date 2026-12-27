import type { Meta, StoryObj } from "@storybook/react"
import { Switch } from "design-system"

const meta: Meta<typeof Switch> = {
  title: "Switch",
  component: Switch,
  tags: ["autodocs"],
  args: {
    "aria-label": "Setting",
    defaultChecked: false,
    disabled: false,
  },
}

export default meta

type Story = StoryObj<typeof Switch>

export const Default: Story = {}

export const Checked: Story = {
  args: { defaultChecked: true },
}

export const Disabled: Story = {
  args: { disabled: true },
}

export const Tinted: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
      <Switch defaultChecked aria-label="Accent" />
      <div style={{ "--ds-switch-on": "var(--color-intent-discovery-strong)" } as React.CSSProperties}>
        <Switch defaultChecked aria-label="Discovery" />
      </div>
      <div style={{ "--ds-switch-on": "var(--color-intent-highlight-strong)" } as React.CSSProperties}>
        <Switch defaultChecked aria-label="Highlight" />
      </div>
    </div>
  ),
}
