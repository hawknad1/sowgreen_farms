import styles from "./OrderProgress.module.css"

export default function OrderProgress({ stage = "placing" }: {
  stage?: "placing" | "receipt"
}) {
  const isReceipt = stage === "receipt"

  return (
    <section
      aria-label="Checkout progress"
      className="grid min-h-[65svh] place-items-center bg-[#f7f8f4] px-6 py-20"
    >
      <div className="w-full max-w-xs text-center">
        <div role="status" aria-live="polite" aria-atomic="true">
          <h1 className="text-2xl font-semibold tracking-tight text-[#184532] sm:text-3xl">
            {isReceipt ? "Opening your receipt" : "Placing your order"}
          </h1>
          {!isReceipt && (
            <p className="mt-2 text-sm leading-relaxed text-[#56645a]">
              We’re saving your order details.
            </p>
          )}
        </div>
        <div className={styles.track} aria-hidden="true">
          <div className={styles.indicator} />
        </div>
      </div>
    </section>
  )
}
