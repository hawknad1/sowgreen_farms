import { formatCurrency } from "@/lib/utils"
import type { AdminProduct } from "@/types/admin-product"
import { Badge } from "../ui/badge"
import { Separator } from "../ui/separator"
import EditProduct from "./products/EditProduct"
import DeleteProductDialog from "./products/DeleteProductDialog"
import AddImage from "./AddImage"
import ViewProductHistoryDialog from "./ViewProductHistory"
import AdminProductGallery from "./AdminProductGallery"

export default function AdminProductDetailCard({ product }: { product: AdminProduct }) {
  const inStock = product.isInStock === "in-stock"
  const price = product.variants[0]?.price ?? product.price
  const imageUrls = Array.from(new Set(product.images?.map(({ url }) => url)))
  if (!imageUrls.length && product.imageUrl?.trim()) imageUrls.push(product.imageUrl.trim())

  return (
    <article className="container mx-auto grid gap-8 px-4 py-6 sm:px-6 lg:grid-cols-2 lg:px-8">
      <AdminProductGallery title={product.title} images={imageUrls} />
      <div className="space-y-6">
        <div className="space-y-3">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{product.title}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xl font-semibold text-gray-900 md:text-2xl">
              {price == null ? "—" : formatCurrency(price, "GHS")}
            </p>
            <Badge variant="secondary" className={inStock ? "bg-green-100 text-green-800" : ""}>
              {inStock ? "In Stock" : "Out of Stock"}
            </Badge>
            {product.discount > 0 && <Badge>{product.discount}% Off</Badge>}
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4">
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Quantity</dt>
              <dd className="mt-1 text-lg font-semibold">{product.quantity}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Total Value</dt>
              <dd className="mt-1 text-lg font-semibold">
                {price == null ? "—" : formatCurrency(price * product.quantity, "GHS")}
              </dd>
            </div>
          </dl>
          {product.variants.length > 0 && (
            <>
              <Separator className="my-4" />
              <details>
                <summary className="cursor-pointer text-lg font-semibold">Product Variants</summary>
                <ul className="mt-3 space-y-3">
                  {product.variants.map((variant) => (
                    <li key={variant.id} className="grid grid-cols-2 gap-4 rounded-md border p-3">
                      <div>
                        <p className="text-sm text-muted-foreground">Price</p>
                        <p>{variant.price == null ? "—" : formatCurrency(variant.price, "GHS")}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Weight</p>
                        <p>{variant.weight == null ? "—" : `${variant.weight} ${variant.unit ?? ""}`}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>

        {product.description && (
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 text-lg font-semibold">Description</h2>
            <p className="text-muted-foreground">{product.description}</p>
          </section>
        )}

        <div className="space-y-3">
          <EditProduct product={product} />
          <div className="grid gap-3 sm:grid-cols-3">
            <AddImage product={product} />
            <ViewProductHistoryDialog product={product} />
            <DeleteProductDialog product={product} />
          </div>
        </div>
      </div>
    </article>
  )
}
