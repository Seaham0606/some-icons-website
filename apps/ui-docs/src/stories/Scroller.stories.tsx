import type { Meta, StoryObj } from "@storybook/react"
import { Scroller } from "design-system"

const meta: Meta<typeof Scroller> = {
  title: "Scroller",
  component: Scroller,
  tags: ["autodocs"],
  args: { visible: true, onClick: () => {} },
}

export default meta

type Story = StoryObj<typeof Scroller>

export const Default: Story = {}
