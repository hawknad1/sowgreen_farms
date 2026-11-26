"use client"

import { useEffect, useId, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import type { z } from "zod"
import { CheckCircle2 } from "lucide-react"
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Badge } from "@/components/ui/badge"
import { deliveryMethods } from "@/constants"
import { getUpcomingDeliveryDates } from "@/lib/getUpcomingDeliveryDates"
import { formatDeliveryDate } from "@/lib/formateDeliveryDate"
import type { CheckoutSchema } from "@/schemas"

interface DeliveryMethodProps {
  form: UseFormReturn<z.infer<typeof CheckoutSchema>>
  setSelectedDeliveryDate: (date: string) => void
}

export function DeliveryMethod({ form, setSelectedDeliveryDate }: DeliveryMethodProps) {
  const id = useId()
  const selectedMethod = form.watch("deliveryMethod")
  const [pickupOptions, setPickupOptions] = useState<string[] | null>(null)
  const [wednesday, saturday] = getUpcomingDeliveryDates()

  useEffect(() => {
    const controller = new AbortController()
    async function loadPickupOptions() {
      try {
        const response = await fetch("/api/pickup-options", {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("Pickup options unavailable")
        const options: { location: string }[] = await response.json()
        setPickupOptions(options.map(({ location }) => location.trim()).filter(Boolean))
      } catch {
        if (!controller.signal.aborted) setPickupOptions([])
      }
    }
    void loadPickupOptions()
    return () => controller.abort()
  }, [])

  function pickupDate(location: string) {
    const normalized = location.toUpperCase()
    if (normalized === "DZORWULU") return formatDeliveryDate(wednesday)
    if (["WEB DUBOIS CENTER", "PARKS & GARDENS"].includes(normalized)) {
      return formatDeliveryDate(saturday)
    }
    return ""
  }

  return (
    <div className="space-y-3">
      <FormField
        control={form.control}
        name="deliveryMethod"
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <RadioGroup
                aria-label="Delivery method"
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  form.clearErrors("deliveryMethod")
                  if (value !== "schedule-pickup") {
                    form.setValue("pickupOption", "")
                    form.clearErrors("pickupOption")
                  }
                  setSelectedDeliveryDate(deliveryMethods.find((option) => option.value === value)?.date ?? "")
                }}
                className="space-y-4"
              >
                {deliveryMethods.map((option, index) => {
                  const optionId = `${id}-delivery-${index}`
                  const selected = field.value === option.value
                  return (
                    <div
                      key={option.value}
                      className={`flex items-start space-x-3 rounded-lg border p-4 transition-all ${
                        selected ? "border-gray-200 bg-gray-100" : "border-gray-200 hover:border-primary/50"
                      }`}
                    >
                      <div className="flex items-center">
                        <RadioGroupItem id={optionId} value={option.value} className="mt-0.5" />
                        {selected && <CheckCircle2 aria-hidden="true" className="ml-2 h-4 w-4 text-green-500" />}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={optionId} className="cursor-pointer text-base font-semibold">
                          {option.label}
                          {option.tag && <Badge variant="secondary" className="ml-2">{option.tag}</Badge>}
                        </Label>
                        {option.date && <p className="text-sm text-gray-600">Delivery date: {option.date}</p>}
                      </div>
                    </div>
                  )
                })}
              </RadioGroup>
            </FormControl>
            <FormMessage role="alert" />
          </FormItem>
        )}
      />

      {selectedMethod === "schedule-pickup" && (
        <FormField
          control={form.control}
          name="pickupOption"
          render={({ field }) => (
            <FormItem className="ml-8 mt-3 space-y-3">
              <p id={`${id}-pickup-label`} className="font-medium text-gray-700">
                Select pickup location:
              </p>
              {pickupOptions?.length ? (
                <FormControl>
                  <RadioGroup
                    aria-labelledby={`${id}-pickup-label`}
                    value={field.value ?? ""}
                    onValueChange={(value) => {
                      field.onChange(value)
                      form.clearErrors("pickupOption")
                      setSelectedDeliveryDate(pickupDate(value))
                    }}
                    className="space-y-2"
                  >
                    {pickupOptions.map((location, index) => {
                      const optionId = `${id}-pickup-${index}`
                      const selected = field.value === location
                      const date = pickupDate(location)
                      return (
                        <div
                          key={optionId}
                          className={`flex items-start space-x-3 rounded-lg border p-3 transition-all ${
                            selected ? "border-primary bg-primary/5" : "border-gray-200 hover:border-primary/50"
                          }`}
                        >
                          <div className="flex items-center">
                            <RadioGroupItem id={optionId} value={location} className="mt-0.5" />
                            {selected && <CheckCircle2 aria-hidden="true" className="ml-2 h-4 w-4 text-green-500" />}
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={optionId} className="cursor-pointer text-sm font-medium">{location}</Label>
                            {date && <p className="text-xs text-gray-500">Available: {date} (11AM - 5PM)</p>}
                          </div>
                        </div>
                      )
                    })}
                  </RadioGroup>
                </FormControl>
              ) : (
                <p role="status" className="text-sm text-gray-600">
                  {pickupOptions === null ? "Loading pickup locations…" : "Pickup locations are unavailable. Choose home delivery or try again."}
                </p>
              )}
              <FormMessage role="alert" />
            </FormItem>
          )}
        />
      )}
    </div>
  )
}
