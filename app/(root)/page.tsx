// "use client"
// import React, { useEffect, useState } from "react"
// import { useCustomerStore, useOrdersStore, useProductStore } from "@/store"
// import Head from "next/head"
// import CategoryCards from "@/components/cards/category/CategoryCards"
// import Testimonials from "@/components/Testimonials"
// import DeliveryCard from "@/components/cards/DeliveryCard"
// import OrganicCard from "@/components/cards/OrganicCard"
// import CategoryChevrons from "@/components/CategoryChevrons"
// import MiddleCardAds from "@/components/cards/middle-cards/MiddleCardAds"
// import HeroBanner from "./HeroBanner"
// import CustomersWants from "@/components/cards/product/CustomersWants"
// import PartnerLogos from "./PartnerLogos"

// export default function Home() {
//   const { setLoading } = useProductStore()
//   const { setOrderDetails } = useOrdersStore()
//   const { setCustomerLoading, setCustomerDetails } = useCustomerStore()

//   const [productList, setProductList] = useState([])
//   const [isLoading, setIsLoading] = useState(true)

//   useEffect(() => {
//     async function getProductList() {
//       try {
//         const res = await fetch("/api/products", {
//           method: "GET",
//           cache: "no-store",
//         })

//         if (res.ok) {
//           const products = await res.json()
//           setProductList(products)
//           setIsLoading(false)
//         }
//       } catch (error) {
//         console.log(error)
//       }
//     }
//     getProductList()
//   }, [])

//   React.useEffect(() => {
//     const OrdersData = async () => {
//       try {
//         const res = await fetch("/api/orders", {
//           method: "GET",
//           cache: "no-store",
//         })
//         if (res.ok) {
//           const orders = await res.json()
//           setOrderDetails(orders)
//           setLoading(false)
//         }
//       } catch (error) {
//         console.log(error)
//       }
//     }
//     OrdersData()
//   }, [setOrderDetails])

//   React.useEffect(() => {
//     const CustomerData = async () => {
//       try {
//         const res = await fetch("/api/address", {
//           method: "GET",
//           cache: "no-store",
//         })
//         if (res.ok) {
//           const address = await res.json()
//           setCustomerDetails(address)
//           setCustomerLoading(false)
//         }
//       } catch (error) {
//         console.log(error)
//       }
//     }
//     CustomerData()
//   }, [setCustomerDetails])

//   return (
//     <div className="bg-white">
//       <Head>
//         <title>Sowgreen Organic - Fresh Grocery Store</title>
//         <meta
//           name="description"
//           content="Fresh organic fruits and vegetables delivered to your doorstep"
//         />
//       </Head>

//       <HeroBanner />

//       <main className="container mx-auto px-4 sm:px-6 py-8 flex-1">
//         {/* Categories Section */}
//         <section className="my-12">
//           <div className="">
//             <CategoryChevrons>
//               <CategoryCards />
//             </CategoryChevrons>
//           </div>
//         </section>

//         {/* Promo Cards Section */}
//         <section className="my-12">
//           <MiddleCardAds />
//         </section>

//         {/* Featured Products */}
//         <section className="my-12 w-full">
//           <CustomersWants message="Fresh Farm Produce" />
//         </section>

//         {/* Delivery Info */}
//         <section className="my-12">
//           <DeliveryCard />
//         </section>

//         {/* Organic Info */}
//         <section className="my-12">
//           <OrganicCard />
//         </section>

//         {/* Partner Logos */}
//         <PartnerLogos />

//         {/* Testimonials */}
//         <section className="my-12 bg-white p-6 sm:p-8 rounded-xl shadow-sm">
//           <Testimonials />
//         </section>
//       </main>
//     </div>
//   )
// }

// NO "use client" here! This is the root Server Component for the page.

import React from "react"
import dynamicImport from "next/dynamic"
import {
  getCategories,
  getFreshProduceProducts,
  getPantryProducts,
  getPopularProducts,
} from "@/lib/data"
import { logDatabaseFailure } from "@/lib/api/database-errors"

// Import components that are ALWAYS visible (above the fold)
import HeroBanner from "./HeroBanner"
import CategoryChevrons from "@/components/CategoryChevrons"
import MiddleCardAds from "@/components/cards/middle-cards/MiddleCardAds"
import CustomersWants from "@/components/cards/product/CustomersWants"
import DeliveryCard from "@/components/cards/DeliveryCard"
import CategoryCards from "@/components/cards/category/CategoryCards"

// LAZY LOAD components that are below the fold
const OrganicCard = dynamicImport(
  () => import("@/components/cards/OrganicCard"),
)
const PartnerLogos = dynamicImport(() => import("./PartnerLogos"))
const Testimonials = dynamicImport(() => import("@/components/Testimonials"))

// Use the 'metadata' export for SEO instead of next/head in the App Router
export const metadata = {
  title: "Sowgreen Organic Farms - Fresh Grocery Store",
  description:
    "Fresh organic fruits and vegetables delivered to your doorstep.",
}

export const dynamic = "force-dynamic"

const HOMEPAGE_DATA_TIMEOUT_MS = 8_000

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>
  const deadline = new Promise<never>((_, reject) => {
    timeout = setTimeout(
      () => reject(new Error(`${label} timed out`)),
      HOMEPAGE_DATA_TIMEOUT_MS,
    )
  })

  return Promise.race([promise, deadline]).finally(() => clearTimeout(timeout))
}

export default async function Home() {
  const [productsResult, categoriesResult, freshResult, pantryResult] =
    await Promise.allSettled([
      withTimeout(getPopularProducts(), "Popular products query"),
      withTimeout(getCategories(), "Categories query"),
      withTimeout(getFreshProduceProducts(), "Fresh produce query"),
      withTimeout(getPantryProducts(), "Pantry products query"),
    ])

  if (productsResult.status === "rejected") {
    logDatabaseFailure("Homepage products query", productsResult.reason)
  }
  if (categoriesResult.status === "rejected") {
    logDatabaseFailure("Homepage categories query", categoriesResult.reason)
  }
  if (freshResult.status === "rejected") {
    logDatabaseFailure("Homepage fresh produce query", freshResult.reason)
  }
  if (pantryResult.status === "rejected") {
    logDatabaseFailure("Homepage pantry products query", pantryResult.reason)
  }

  const popularProducts =
    productsResult.status === "fulfilled" ? productsResult.value : []
  const categories =
    categoriesResult.status === "fulfilled" ? categoriesResult.value : []
  const freshProduce =
    freshResult.status === "fulfilled" ? freshResult.value : []
  const pantryProducts =
    pantryResult.status === "fulfilled" ? pantryResult.value : []

  return (
    <div className="bg-white">
      <HeroBanner />

      <main className="container mx-auto flex-1 px-4 py-8 sm:px-6">
        <section className="my-8">
          <CategoryChevrons>
            {/* We pass the fetched categories as a prop */}
            <CategoryCards categories={categories} />
          </CategoryChevrons>
        </section>

        <section className="my-12">
          <MiddleCardAds />
        </section>

        <section className="my-8 w-full">
          {/* We pass the fetched products as a prop */}
          <CustomersWants
            message="Popular Organic Picks"
            initialProducts={popularProducts}
            viewAllHref="/products?sort=popularity"
          />
        </section>

        {freshProduce.length > 0 && (
          <section className="my-8 w-full" aria-label="Fresh organic produce">
            <CustomersWants
              message="Fresh Fruits, Vegetables & Herbs"
              initialProducts={freshProduce}
              viewAllHref="/products?collection=fresh&sort=popularity"
            />
          </section>
        )}

        {pantryProducts.length > 0 && (
          <section
            className="my-8 w-full"
            aria-label="Organic pantry essentials"
          >
            <CustomersWants
              message="Organic Pantry & Drinks"
              initialProducts={pantryProducts}
              viewAllHref="/products?collection=pantry&sort=popularity"
            />
          </section>
        )}

        <section className="my-8">
          <DeliveryCard />
        </section>

        {/* These components will only load when they are about to be viewed */}
        <section className="my-8">
          <OrganicCard />
        </section>

        <PartnerLogos />

        <section className="my-12 rounded-xl bg-white p-6 shadow-sm sm:p-8">
          <Testimonials />
        </section>
      </main>
    </div>
  )
}
