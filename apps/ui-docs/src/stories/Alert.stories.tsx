import type { Meta, StoryObj } from "@storybook/react"
import { Alert } from "design-system"

const meta: Meta<typeof Alert> = {
  title: "Alert",
  component: Alert,
  tags: ["autodocs"],
  args: {
    variant: "neutral",
    children: "Variable width icons are only available as SVG files.",
  },
}

export default meta

type Story = StoryObj<typeof Alert>

export const Neutral: Story = {}
