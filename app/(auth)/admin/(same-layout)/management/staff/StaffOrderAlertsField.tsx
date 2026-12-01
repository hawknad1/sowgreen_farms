import { Checkbox } from "@/components/ui/checkbox"
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form"

export default function StaffOrderAlertsField() {
  return (
    <FormField
      name="newOrderAlerts"
      render={({ field }) => (
        <FormItem className="flex items-start gap-3 space-y-0">
          <FormControl>
            <Checkbox
              ref={field.ref}
              checked={field.value === true}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          </FormControl>
          <div className="space-y-1">
            <FormLabel>WhatsApp new-order alerts</FormLabel>
            <FormDescription>
              Enable after this staff member agrees to receive alerts at the number above.
              Alerts go to Admins and Managers.
            </FormDescription>
          </div>
        </FormItem>
      )}
    />
  )
}
