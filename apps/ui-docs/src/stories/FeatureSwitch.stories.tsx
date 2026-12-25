import type { Meta, StoryObj } from "@storybook/react"
import { Chip, FeatureSwitch } from "design-system"

const meta: Meta<typeof FeatureSwitch> = {
  title: "FeatureSwitch",
  component: FeatureSwitch,
  tags: ["autodocs"],
  args: {
    label: "Variable width",
    tone: "discovery",
    badge: <Chip variant="accent">Beta</Chip>,
    checked: false,
  },
}

export default meta

type Story = StoryObj<typeof FeatureSwitch>

export const Off: Story = {}

export const On: Story = {
  args: { checked: true },
}

export const Highlight: Story = {
  args: {
    label: "Multicolor",
    tone: "highlight",
    badge: <Chip variant="accent">Beta</Chip>,
    checked: true,
  },
}
