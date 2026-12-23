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
      label="Roundness"
      min={0}
      max={200}
      value={value}
      valueText={`${value}%`}
      onValueChange={setValue}
      marks={[0, 100, 200]}
      snapWithin={10}
      resetValue={100}
    />
  )
}

export const Default: Story = {
  render: () => <Demo />,
}
