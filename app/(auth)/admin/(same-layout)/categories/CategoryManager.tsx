"use client"

import * as React from "react"
import Image from "next/image"
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export type AdminCategory = {
  id: string
  categoryName: string
  imageUrl: string
  link: string
  href: string | null
  productCount: number
}

function CategoryForm({ category }: { category?: AdminCategory }) {
  const router = useRouter()
  const uploadInputId = React.useId()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState(category?.categoryName ?? "")
  const [imageUrl, setImageUrl] = React.useState(category?.imageUrl ?? "")
  const [uploading, setUploading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  async function uploadImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Choose a valid image file")
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Category images must be smaller than 8 MB")
      return
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
    if (!cloudName || !uploadPreset) {
      toast.error("Cloudinary upload is not configured")
      return
    }

    setUploading(true)
    try {
      const body = new FormData()
      body.append("file", file)
      body.append("upload_preset", uploadPreset)
      body.append("folder", "sowgreen/categories")

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: "POST", body }
      )
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.secure_url) {
        throw new Error(result.error?.message || "Image upload failed")
      }
      setImageUrl(result.secure_url)
      toast.success("Image uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed")
    } finally {
      setUploading(false)
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!imageUrl) return toast.error("Upload a category image")
    setSaving(true)
    try {
      const url = category
        ? `/api/categories/${encodeURIComponent(category.categoryName)}`
        : "/api/categories"
      const response = await fetch(url, {
        method: category ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryName: name, imageUrl }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || "Couldn't save category")
      toast.success(category ? "Category updated" : "Category created")
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save category")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {category ? <Button variant="outline" size="sm"><Pencil className="mr-2 h-4 w-4" />Edit</Button> : <Button><Plus className="mr-2 h-4 w-4" />Add category</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={save} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{category ? "Edit category" : "Add category"}</DialogTitle>
            <DialogDescription>Category names and images appear throughout the storefront.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`category-name-${category?.id ?? "new"}`}>Name</Label>
            <Input id={`category-name-${category?.id ?? "new"}`} value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required />
          </div>
          <div className="space-y-2">
            <Label>Image</Label>
            <div className="flex items-center gap-4 rounded-lg border p-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
                {imageUrl ? <Image src={imageUrl} alt="Category preview" fill sizes="80px" className="object-cover" /> : <ImagePlus className="absolute inset-0 m-auto h-7 w-7 text-muted-foreground" />}
              </div>
              <div className="space-y-2">
                <input
                  id={uploadInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="sr-only"
                  onChange={uploadImage}
                  disabled={uploading}
                />
                <label
                  htmlFor={uploadInputId}
                  aria-disabled={uploading}
                  className="inline-flex h-9 cursor-pointer items-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50"
                >
                  <ImagePlus className="mr-2 h-4 w-4" />
                  {uploading ? "Uploading…" : imageUrl ? "Replace image" : "Upload image"}
                </label>
                <p className="text-xs text-muted-foreground">Use a square WebP or JPEG for the best storefront result.</p>
              </div>
            </div>
          </div>
          <DialogFooter><Button type="submit" disabled={saving || uploading || !name.trim() || !imageUrl}>{saving ? "Saving…" : "Save category"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteCategory({ category }: { category: AdminCategory }) {
  const router = useRouter()
  const [deleting, setDeleting] = React.useState(false)

  async function remove() {
    setDeleting(true)
    try {
      const response = await fetch(`/api/categories/${encodeURIComponent(category.categoryName)}`, { method: "DELETE" })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || "Couldn't delete category")
      toast.success("Category deleted")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete category")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Delete {category.categoryName}?</AlertDialogTitle><AlertDialogDescription>This cannot be undone. Categories containing products must be emptied first.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={remove} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? "Deleting…" : "Delete category"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default function CategoryManager({ categories }: { categories: AdminCategory[] }) {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight">Categories</h1><p className="text-sm text-muted-foreground">Manage the categories and images customers see in the store.</p></div>
        <CategoryForm />
      </div>
      {categories.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <article key={category.id} className="flex gap-4 rounded-xl border bg-white p-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-muted"><Image src={category.imageUrl} alt={category.categoryName} fill sizes="96px" className="object-cover" /></div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold">{category.categoryName}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{category.productCount.toLocaleString()} {category.productCount === 1 ? "product" : "products"}</p>
                <div className="mt-4 flex flex-wrap gap-1"><CategoryForm category={category} /><DeleteCategory category={category} /></div>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">No categories yet. Add the first category to begin.</div>}
    </div>
  )
}
