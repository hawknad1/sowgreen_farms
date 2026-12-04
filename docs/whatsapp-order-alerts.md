# New-order WhatsApp alerts

After checkout saves a new order, Sowgreen sends a short direct WhatsApp alert
to opted-in Admin and Manager entries in **Management → Staff**. It uses the
Staff role and saved WhatsApp phone number. Checkout retries for an existing
order do not schedule another alert.

## Enable alerts

1. Ask each intended recipient to opt in to Sowgreen new-order WhatsApp alerts.
   In **Management → Staff**, enable **WhatsApp new-order alerts** on their record.
   Turn it off if they opt out. Saving a changed number in the staff form clears
   the preference unless you confirm it again for the new number.
2. In Twilio Content Template Builder, create a text template and submit it
   for WhatsApp approval. Suggested text:

   ```text
   New Sowgreen order *_{{1}}_* is ready for review. Open Orders in the Sowgreen dashboard.
   ```

   Supply an example order reference such as `SG12345A99` for variable `1`.
3. Set these server-only environment variables, then restart or redeploy:

   - `TWILIO_NEW_ORDER_TEMPLATE_SID` is the approved template's Content SID.

The app checks staff roles and preferences when sending each alert. An opted-in
staff member starts receiving alerts on their next order after promotion to Admin
or Manager, and stops after moving to a different role. No restart is needed
for staff changes. The old `TWILIO_NEW_ORDER_ALERT_RECIPIENTS` setting can be
removed. Enable alerts on any existing recipient's staff record.

The feature reuses `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and
`TWILIO_WHATSAPP_SENDER`. Staff numbers saved in Ghanaian local format are
matched against their international equivalent. Each matching number receives
one alert per new order even if multiple staff records share it.

Alerts run after the checkout response. Delivery failures do not affect the
order and are not retried automatically. The app logs the order reference and
provider error code on send failures. Check Twilio Messaging Logs for delivery
status. Existing customer and staff confirmation notifications are separate.

## Customer cancellation messages

When a customer or staff member cancels an order, Sowgreen sends a direct
WhatsApp message to the phone number recorded with the customer's checkout
opt-in. The alert runs after the cancellation is saved, and repeated requests
for an already cancelled order do not send another message.

Create a Utility text template in Twilio Content Template Builder and submit it
for WhatsApp approval. Use `Ama` as the example for variable `1` (customer's
first name) and `SG12345A99` for variable `2` (order number). The greeting uses
`there` when the order has no saved customer name.

```text
Hello {{1}}, Your Sowgreen order *{{2}}* has been cancelled. If you have questions, please contact Sowgreen Organic.
```

Set `TWILIO_ORDER_CANCELLATION_TEMPLATE_SID` to the approved `HX...` Content SID
on the server and restart or redeploy. This feature uses the existing Twilio
credentials and WhatsApp sender. Check Twilio Messaging Logs for delivery
status. A send failure leaves the cancellation in place and is logged without
the customer's phone number. The app does not retry failed sends automatically.
