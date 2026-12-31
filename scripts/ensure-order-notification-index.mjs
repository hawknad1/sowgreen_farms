import { PrismaClient } from "@prisma/client"

// Run once per deployment database before enabling order confirmation traffic.
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in the deployment environment.")
const prisma = new PrismaClient()
try {
  const result = await prisma.$runCommandRaw({
    createIndexes: "OrderNotification",
    indexes: [{ key: { orderId: 1 }, name: "OrderNotification_orderId_idx" }],
  })
  if (result.ok !== 1) throw new Error("Index creation failed")
  console.log("OrderNotification_orderId_idx is ready.")
} catch {
  console.error("Could not ensure the notification index. Check database access and existing indexes.")
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
