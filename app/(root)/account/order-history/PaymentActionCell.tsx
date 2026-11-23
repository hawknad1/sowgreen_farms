import PaystackPayNow from "./[orderNumber]/PaystackPayNow"
import type { OrderHistoryItem } from "@/types/order-history"

interface PaymentActionCellProps {
  order: OrderHistoryItem
  publicKey: string
}

const PaymentActionCell = ({ order, publicKey }: PaymentActionCellProps) => {
  return (
    <div className="flex justify-center">
      {order?.paymentMode === "cash" &&
      order?.paymentAction === "pending" &&
      order?.status === "confirmed" &&
      order.updatedOrderTotal > 0 ? (
        <PaystackPayNow order={order} publicKey={publicKey} />
      ) : order?.paymentAction === "pending" &&
        order.updatedOrderTotal <= 0 ? (
        <p className="rounded-full bg-blue-500/15 px-3 py-0.5 text-sm font-medium text-blue-700">
          Credit applied
        </p>
      ) : order?.paymentAction === "paid" ? (
        <p className="bg-emerald-500/15 text-emerald-500 rounded-full px-4 py-0.5 w-20 font-medium tracking-wide">
          Paid
        </p>
      ) : (
        <p className="bg-red-500/15 rounded-full px-4 py-0.5 font-medium tracking-wide text-red-500">
          Pending
        </p>
      )}
    </div>
  )
}

export default PaymentActionCell
