import { Product } from "@/types"
import prisma from "./prismadb"
import { revalidateTag, unstable_cache } from "next/cache"

// const taxRate = 0.12

// export const calculatePriceWithTax = (price: number) => {
//   return price + price * taxRate
// }

// export const applyTaxToProduct = (productData: Product) => {
//   return {
//     ...productData,
//     variants:
//       productData.variants?.map((variant) => ({
//         ...variant,
//         originalPrice: variant.price,
//         price: calculatePriceWithTax(variant.price),
//         discountedPrice: variant.discountedPrice
//           ? calculatePriceWithTax(variant.discountedPrice)
//           : null,
//       })) || [],
//   }
// }

// export const applyTaxToProducts = (products: Product[]) => {
//   return products.map(applyTaxToProduct)
// }

// services/taxService.ts
export class TaxService {
  private static getCachedTaxState = unstable_cache(
    async () => {
      const taxRate = await prisma.taxRate.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
        select: { id: true, rate: true, updatedAt: true },
      })

      return taxRate
        ? {
            id: taxRate.id,
            rate: taxRate.rate,
            updatedAt: taxRate.updatedAt.toISOString(),
          }
        : { id: null, rate: 0, updatedAt: null }
    },
    ["active-tax-rate"],
    { revalidate: 60 * 60, tags: ["tax-rate"] }
  )

  static roundCurrency(value: number) {
    return Math.round((value + Number.EPSILON) * 100) / 100
  }

  static calculatePriceWithRate(price: number, rate: number) {
    return this.roundCurrency(price * (1 + rate))
  }

  static async getCurrentTaxState() {
    return this.getCachedTaxState()
  }

  static async getCurrentTaxRate(): Promise<number> {
    return (await this.getCurrentTaxState()).rate
  }

  static async calculatePriceWithTax(price: number): Promise<number> {
    const taxRate = await this.getCurrentTaxRate()
    return this.calculatePriceWithRate(price, taxRate)
  }

  static async applyTaxToProduct(productData: Product): Promise<Product> {
    const taxRate = await this.getCurrentTaxRate()

    return {
      ...productData,
      originalPrice: productData.price,
      price:
        typeof productData.price === "number"
          ? this.calculatePriceWithRate(productData.price, taxRate)
          : productData.price,
      variants:
        productData.variants?.map((variant) => ({
          ...variant,
          originalPrice: variant.price,
          originalDiscountedPrice: variant.discountedPrice,
          price: this.calculatePriceWithRate(variant.price, taxRate),
          discountedPrice: variant.discountedPrice
            ? this.calculatePriceWithRate(variant.discountedPrice, taxRate)
            : null,
        })) || [],
    }
  }

  static async applyTaxToProducts(products: Product[]): Promise<Product[]> {
    const taxRate = await this.getCurrentTaxRate()
    return products.map((product) => ({
      ...product,
      originalPrice: product.price,
      price:
        typeof product.price === "number"
          ? this.calculatePriceWithRate(product.price, taxRate)
          : product.price,
      variants:
        product.variants?.map((variant) => ({
          ...variant,
          originalPrice: variant.price,
          originalDiscountedPrice: variant.discountedPrice,
          price: this.calculatePriceWithRate(variant.price, taxRate),
          discountedPrice: variant.discountedPrice
            ? this.calculatePriceWithRate(variant.discountedPrice, taxRate)
            : null,
        })) || [],
    }))
  }

  // Invalidate cache when tax rate changes
  static invalidateCache() {
    revalidateTag("tax-rate", { expire: 0 })
  }
}
