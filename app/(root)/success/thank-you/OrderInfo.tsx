export const OrderInfo = ({
  orderNumber,
  createdAt,
}: {
  orderNumber: string
  createdAt?: string
}) => {
  const orderDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(createdAt ? new Date(createdAt) : new Date())
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-bold mb-1.5">Order Info</h2>
      <p className="text-sm font-medium text-neutral-500/80">
        Order number:{" "}
        <span className="text-black tracking-wide">#{orderNumber}</span>
      </p>
      <p className="text-sm font-medium text-neutral-500/80 mb-3">
        Date: <span className="text-black">{orderDate}</span>
      </p>
    </div>
  )
}
