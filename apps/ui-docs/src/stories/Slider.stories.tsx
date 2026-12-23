import type { Meta, StoryObj } from "@storybook/react"
import { Slider } from "design-system"
import { useState } from "react"

const meta: Meta<typeof Slider> = {
  title: "Slider",
  component: Slider,
  tags: ["autodocs"],
}

export default meta

type Story = StoryObj<typeof Slider>

function Demo() {
  const [value, setValue] = useState(100)
  return (
    <Slider
      aria-label="Roundness"
      min={0}
      max={200}
      value={value}
      onValueChange={setValue}
      marks={[
        { value: 0, label: "0%" },
        { value: 100, label: "100%" },
        { value: 200, label: "200%" },
      ]}
      snapWithin={6}
    />
  )
}

export const Default: Story = {
  render: () => <Demo />,
}
