"use client";

import Image from "next/image";
import Link from "next/link";
import type { FormEvent, KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import {
  addTenantProduct,
  deleteTenantProduct,
  PRODUCT_CATEGORIES,
  STORAGE_ERROR_COPY,
  updateTenantProduct,
  useTenantPreview,
  type TenantProduct,
} from "@/lib/tenant-preview";
import { validateProduct } from "@/lib/tenant-product";
import { TenantFeedbackDialog, type TenantFeedback } from "@/app/tenant/components/TenantFeedbackDialog";

interface ProductFormState {
  name: string;
  description: string;
  price: string;
  stock: string;
  category: string;
  active: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  description: "",
  price: "",
  stock: "",
  category: PRODUCT_CATEGORIES[0],
  active: false,
};

const PRODUCT_STATUSES = [
  { value: true, label: "Aktif" },
  { value: false, label: "Nonaktif" },
] as const;

function formatGroupedDigits(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function TenantProducts() {
  const { data: tenantData, isLoaded: tenantLoaded, storageError: tenantError } = useTenantPreview();
  const [products, setProducts] = useState<TenantProduct[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [productFilter, setProductFilter] = useState<"all" | "active" | "outOfStock">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState<TenantFeedback | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [statusOpen, setStatusOpen] = useState(false);
  const [activeStatusIndex, setActiveStatusIndex] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchProducts() {
      try {
        const response = await fetch("/api/tenant/products", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!response.ok) throw new Error("Gagal memuat produk.");
        const body = (await response.json()) as { products?: TenantProduct[] };
        if (cancelled) return;

        setProducts(Array.isArray(body.products) ? body.products : []);
        setIsLoaded(true);
        setStorageError(false);
      } catch {
        if (!cancelled) setStorageError(true);
      }
    }
    void fetchProducts();
    return () => { cancelled = true; };
  }, [refreshKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (formOpen && !dialog.open) showModalWithContainerFocus(dialog);
    if (!formOpen && dialog.open) dialog.close();
  }, [formOpen]);

  useEffect(() => {
    if (!categoryOpen && !statusOpen) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (categoryOpen && !categoryRef.current?.contains(event.target as Node)) setCategoryOpen(false);
      if (statusOpen && !statusRef.current?.contains(event.target as Node)) setStatusOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [categoryOpen, statusOpen]);

  const counts = useMemo(() => ({
    total: products.length,
    active: products.filter((product) => product.active && product.stock > 0).length,
    outOfStock: products.filter((product) => product.stock === 0).length,
  }), [products]);

  const filteredProducts = useMemo(() => products.filter((product) => {
    if (productFilter === "active") return product.active && product.stock > 0;
    if (productFilter === "outOfStock") return product.stock === 0;
    return true;
  }), [products, productFilter]);

  function openAddForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setCategoryOpen(false);
    setStatusOpen(false);
    setActiveCategoryIndex(0);
    setFormOpen(true);
  }

  function openEditForm(product: TenantProduct) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      price: formatGroupedDigits(String(product.price)),
      stock: String(product.stock),
      category: product.category,
      active: product.active,
    });
    setCategoryOpen(false);
    setStatusOpen(false);
    setActiveCategoryIndex(Math.max(0, PRODUCT_CATEGORIES.indexOf(product.category as (typeof PRODUCT_CATEGORIES)[number])));
    setActiveStatusIndex(product.active ? 0 : 1);
    setFormError("");
    setFormOpen(true);
  }

  function selectCategory(category: string) {
    setForm((current) => ({ ...current, category }));
    setActiveCategoryIndex(PRODUCT_CATEGORIES.indexOf(category as (typeof PRODUCT_CATEGORIES)[number]));
    setCategoryOpen(false);
  }

  function handleCategoryKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCategoryOpen(true);
      setActiveCategoryIndex((index) => Math.min(index + 1, PRODUCT_CATEGORIES.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCategoryOpen(true);
      setActiveCategoryIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home" && categoryOpen) {
      event.preventDefault();
      setActiveCategoryIndex(0);
    } else if (event.key === "End" && categoryOpen) {
      event.preventDefault();
      setActiveCategoryIndex(PRODUCT_CATEGORIES.length - 1);
    } else if ((event.key === "Enter" || event.key === " ") && categoryOpen) {
      event.preventDefault();
      selectCategory(PRODUCT_CATEGORIES[activeCategoryIndex]);
    } else if ((event.key === "Enter" || event.key === " ") && !categoryOpen) {
      event.preventDefault();
      setActiveCategoryIndex(PRODUCT_CATEGORIES.indexOf(form.category as (typeof PRODUCT_CATEGORIES)[number]));
      setCategoryOpen(true);
    } else if (event.key === "Escape" && categoryOpen) {
      event.preventDefault();
      setCategoryOpen(false);
    }
  }

  function selectStatus(index: number) {
    const status = PRODUCT_STATUSES[index];
    setForm((current) => ({ ...current, active: status.value }));
    setActiveStatusIndex(index);
    setStatusOpen(false);
    setFormError("");
  }

  function handleStatusKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!statusOpen) {
        setActiveStatusIndex(form.active ? 0 : 1);
        setStatusOpen(true);
      } else {
        setActiveStatusIndex((index) => event.key === "ArrowDown"
          ? Math.min(index + 1, PRODUCT_STATUSES.length - 1)
          : Math.max(index - 1, 0));
      }
    } else if (event.key === "Home" && statusOpen) {
      event.preventDefault();
      setActiveStatusIndex(0);
    } else if (event.key === "End" && statusOpen) {
      event.preventDefault();
      setActiveStatusIndex(PRODUCT_STATUSES.length - 1);
    } else if ((event.key === "Enter" || event.key === " ") && statusOpen) {
      event.preventDefault();
      selectStatus(activeStatusIndex);
    } else if ((event.key === "Enter" || event.key === " ") && !statusOpen) {
      event.preventDefault();
      setActiveStatusIndex(form.active ? 0 : 1);
      setStatusOpen(true);
    } else if (event.key === "Escape" && statusOpen) {
      event.preventDefault();
      setStatusOpen(false);
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.price.trim()) {
      setFormError("Masukkan harga produk.");
      return;
    }
    if (!form.stock.trim()) {
      setFormError("Masukkan jumlah stok.");
      return;
    }
    const input = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price.replace(/\D/g, "")),
      stock: Number(form.stock),
      category: form.category,
      active: form.active,
    };

    const existing = editingId ? products.find((item) => item.id === editingId) : undefined;
    const error = validateProduct(input, existing);
    if (error) {
      setFormError(error);
      return;
    }

    setFeedback({
      tone: "progress",
      title: editingId ? "Memperbarui produk…" : "Menambahkan produk…",
      message: "Perubahan sedang disimpan ke katalog.",
    });
    try {
      if (editingId) await updateTenantProduct(editingId, input);
      else await addTenantProduct(input);
      setRefreshKey((k) => k + 1);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Perubahan gagal disimpan.";
      setFormError(message);
      setFeedback({ tone: "error", title: "Produk gagal disimpan", message });
      return;
    }

    setFormOpen(false);
    setFeedback({
      tone: "success",
      title: editingId ? "Produk diperbarui" : "Produk ditambahkan",
      message: `“${input.name}” berhasil ${editingId ? "diperbarui" : "ditambahkan"} ke katalog.`,
    });
  }

  function removeProduct(product: TenantProduct) {
    setFeedback({
      tone: "warning",
      title: "Hapus produk?",
      message: `“${product.name}” akan dihapus dari katalog. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Hapus produk",
      onConfirm: async () => {
        setFeedback({ tone: "progress", title: "Menghapus produk…", message: "Produk sedang dihapus dari katalog." });
        try {
          await deleteTenantProduct(product.id);
          setRefreshKey((k) => k + 1);
        } catch (deleteError) {
          setFeedback({
            tone: "error",
            title: "Produk gagal dihapus",
            message: deleteError instanceof Error ? deleteError.message : "Coba lagi.",
          });
          return;
        }
        setFeedback({ tone: "success", title: "Produk dihapus", message: `“${product.name}” telah dihapus dari katalog.` });
      },
    });
  }

  if (!isLoaded || !tenantLoaded) {
    return (
      <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:px-8 lg:py-6">
          <RoleLoadingSkeleton layout="table" label="Data produk" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
      <a href="#products-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke konten utama
      </a>

      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:justify-end lg:px-8">
          <Link href="/tenant" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg lg:hidden">
            <Image src="/logo/growpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span>
              <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
              <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
            </span>
          </Link>
        </div>
      </header>

      <main id="products-main" className="mx-auto w-full max-w-7xl space-y-5 px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6 md:px-6 lg:px-8 lg:pb-8">
        {(storageError || tenantError) && <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">{STORAGE_ERROR_COPY}</p>}
        <section aria-labelledby="products-title" className="relative isolate w-full overflow-hidden rounded-2xl bg-terracotta p-5 text-white sm:p-6">
          <Image src="/motif/motif2.png" alt="" width={200} height={200} className="pointer-events-none absolute -right-8 -top-8 -z-10 h-36 w-36 object-contain opacity-20" />
          <div className="relative">
            <h1 id="products-title" className="mt-1 text-2xl font-semibold tracking-tight">Produk</h1>
            <p className="mt-2 max-w-sm text-sm leading-5 text-white/90">Atur nama, harga, stok, dan status jual produk yang tampil di menu tenant.</p>
          </div>
          <div role="group" aria-label="Filter daftar produk" className="relative mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-pressed={productFilter === "all"}
              onClick={() => setProductFilter("all")}
              className={`min-h-[68px] rounded-xl border px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${productFilter === "all" ? "border-soft-ivory bg-soft-ivory text-royal-navy" : "border-white/35 bg-white/10 text-white hover:bg-white/20 active:bg-white/25"}`}
            >
              <span className="block text-lg font-semibold leading-5 tabular-nums">{counts.total}</span>
              <span className="mt-1 block text-xs leading-4">Semua produk</span>
            </button>
            <button
              type="button"
              aria-pressed={productFilter === "active"}
              onClick={() => setProductFilter("active")}
              className={`min-h-[68px] rounded-xl border px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${productFilter === "active" ? "border-soft-ivory bg-soft-ivory text-royal-navy" : "border-white/35 bg-white/10 text-white hover:bg-white/20 active:bg-white/25"}`}
            >
              <span className="block text-lg font-semibold leading-5 tabular-nums">{counts.active}</span>
              <span className="mt-1 block text-xs leading-4">Siap dijual</span>
            </button>
            <button
              type="button"
              aria-pressed={productFilter === "outOfStock"}
              onClick={() => setProductFilter("outOfStock")}
              className={`min-h-[68px] rounded-xl border px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${productFilter === "outOfStock" ? "border-soft-ivory bg-soft-ivory text-royal-navy" : "border-white/35 bg-white/10 text-white hover:bg-white/20 active:bg-white/25"}`}
            >
              <span className="block text-lg font-semibold leading-5 tabular-nums">{counts.outOfStock}</span>
              <span className="mt-1 block text-xs leading-4">Stok habis</span>
            </button>
          </div>
        </section>

        <section aria-labelledby="catalog-title" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="catalog-title" className="text-base font-semibold text-royal-navy">Daftar produk</h2>
              <p className="mt-0.5 text-xs text-descriptive">{productFilter === "all" ? `Katalog ${tenantData.tenantName}` : productFilter === "active" ? "Produk yang siap dijual" : "Produk tanpa stok tersedia"}</p>
            </div>
            <button type="button" onClick={openAddForm} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-terracotta px-3 text-sm font-medium text-white hover:bg-terracotta-hover">
              <span aria-hidden="true" className="text-lg leading-none">+</span>Tambah produk
            </button>
          </div>

          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => (
              <li key={product.id} className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h3 className="break-words text-base font-semibold leading-6 text-royal-navy">{product.name}</h3>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${product.active && product.stock > 0 ? "bg-terracotta/10 text-terracotta" : "bg-warm-cream text-descriptive"}`}>
                      {product.active && product.stock > 0 ? "Aktif" : product.stock === 0 ? "Stok habis" : "Nonaktif"}
                    </span>
                  </div>
                  <div className="-mr-2 -mt-2 flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => openEditForm(product)} aria-label={`Edit ${product.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-royal-navy hover:bg-warm-cream active:bg-warm-cream">
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>
                    </button>
                    <button type="button" onClick={() => removeProduct(product)} aria-label={`Hapus ${product.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-terracotta hover:bg-terracotta/10 active:bg-terracotta/10">
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></svg>
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-sm text-descriptive">{product.category}</p>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <p className="text-base font-semibold tabular-nums text-terracotta">{formatIDR(product.price)}</p>
                  <p className="text-sm text-royal-navy">Stok: {product.stock}</p>
                </div>
                {product.description && <p className="mt-2 text-sm leading-5 text-descriptive">{product.description}</p>}
              </li>
            ))}
            {filteredProducts.length === 0 && (
              <li className="rounded-2xl border border-dashed border-warm-border bg-soft-ivory px-4 py-8 text-center md:col-span-2 xl:col-span-3">
                {products.length === 0 && (
                  <span aria-hidden="true" className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
                    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="M12 12v9m7.5-13.2L12 12 4.5 7.8" /></svg>
                  </span>
                )}
                <p className="text-sm font-medium text-royal-navy">{products.length === 0 ? "Katalog produk masih kosong" : productFilter === "active" ? "Belum ada produk siap dijual" : "Tidak ada produk yang stoknya habis"}</p>
                <p className="mt-1 text-sm text-descriptive">{products.length === 0 ? "Tambahkan menu agar pembeli dapat mulai memesan." : "Coba filter lain untuk melihat produk di katalog."}</p>
                {products.length === 0 ? (
                  <button type="button" onClick={openAddForm} className="mt-4 min-h-11 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover">Tambah produk pertama</button>
                ) : (
                  <button type="button" onClick={() => setProductFilter("all")} className="mt-3 min-h-11 rounded-xl px-3 text-sm font-semibold text-terracotta hover:bg-terracotta/10 active:bg-terracotta/15">Tampilkan semua produk</button>
                )}
              </li>
            )}
          </ul>
        </section>
      </main>

      <dialog
        ref={dialogRef}
        aria-labelledby="product-form-title"
        onClose={() => { setFormOpen(false); setCategoryOpen(false); setStatusOpen(false); }}
        onClick={(event) => {
          if (event.target === event.currentTarget) { setFormOpen(false); setCategoryOpen(false); setStatusOpen(false); }
        }}
        className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-charcoal backdrop:bg-charcoal/55"
      >
        <section className="fixed inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-warm-border bg-soft-ivory shadow-xl">
          <header className="flex min-h-14 shrink-0 items-center justify-between border-b border-warm-border px-4 sm:px-5">
            <h2 id="product-form-title" className="text-base font-semibold text-royal-navy">{editingId ? "Edit Produk" : "Tambah Produk"}</h2>
            <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup form produk" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-descriptive hover:bg-warm-cream active:bg-warm-cream">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <form noValidate onSubmit={saveProduct} className="flex min-h-0 flex-1 flex-col">
            <div className="mobile-scroll-region min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 pb-6 sm:px-5">
              <div>
                <label htmlFor="product-name" className="mb-1 block text-sm font-medium text-charcoal">Nama produk <span aria-hidden="true" className="text-terracotta">*</span></label>
                <input id="product-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={80} autoComplete="off" placeholder="Nama produk" className="min-h-11 w-full rounded-xl border border-warm-border bg-white px-3 text-sm text-charcoal placeholder:text-descriptive/75" />
              </div>
              <div>
                <label htmlFor="product-description" className="mb-1 block text-sm font-medium text-charcoal">Deskripsi <span className="font-normal text-descriptive">(opsional)</span></label>
                <textarea id="product-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={3} maxLength={240} placeholder="Deskripsi produk (opsional)" className="w-full resize-y rounded-xl border border-warm-border bg-white px-3 py-2.5 text-sm text-charcoal placeholder:text-descriptive/75" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="product-price" className="mb-1 block text-sm font-medium text-charcoal">Harga (Rp) <span aria-hidden="true" className="text-terracotta">*</span></label>
                  <div className="price-input-field flex min-h-11 items-center gap-2 rounded-xl border border-warm-border bg-white px-3">
                    <span aria-hidden="true" className="shrink-0 text-sm font-medium text-descriptive">Rp</span>
                    <input id="product-price" type="text" inputMode="numeric" pattern="[0-9.]*" maxLength={21} value={form.price} onChange={(event) => setForm({ ...form, price: formatGroupedDigits(event.target.value) })} required placeholder="15.000" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-charcoal placeholder:text-descriptive/75" />
                  </div>
                </div>
                <div>
                  <label htmlFor="product-stock" className="mb-1 block text-sm font-medium text-charcoal">Stok <span aria-hidden="true" className="text-terracotta">*</span></label>
                  <input id="product-stock" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={16} value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value.replace(/\D/g, "").slice(0, 16) })} required placeholder="50" className="min-h-11 w-full rounded-xl border border-warm-border bg-white px-3 text-sm text-charcoal placeholder:text-descriptive/75" />
                </div>
              </div>
              <div>
                <label id="product-category-label" htmlFor="product-category" className="mb-1 block text-sm font-medium text-charcoal">Kategori <span aria-hidden="true" className="text-terracotta">*</span></label>
                <div ref={categoryRef} className="relative">
                  <button
                    id="product-category"
                    type="button"
                    role="combobox"
                    aria-labelledby="product-category-label"
                    aria-required="true"
                    aria-haspopup="listbox"
                    aria-expanded={categoryOpen}
                    aria-controls="product-category-options"
                    aria-activedescendant={categoryOpen ? `product-category-option-${activeCategoryIndex}` : undefined}
                    onClick={() => {
                      if (categoryOpen) {
                        setCategoryOpen(false);
                      } else {
                        setActiveCategoryIndex(PRODUCT_CATEGORIES.indexOf(form.category as (typeof PRODUCT_CATEGORIES)[number]));
                        setCategoryOpen(true);
                      }
                    }}
                    onKeyDown={handleCategoryKeyDown}
                    className="flex min-h-11 w-full items-center justify-between rounded-xl border border-warm-border bg-white px-3 text-left text-sm text-charcoal hover:border-royal-navy"
                  >
                    <span>{form.category}</span>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 text-descriptive transition-transform ${categoryOpen ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  {categoryOpen && (
                    <div id="product-category-options" role="listbox" aria-labelledby="product-category-label" className="mt-1 rounded-xl border border-warm-border bg-soft-ivory p-1">
                      {PRODUCT_CATEGORIES.map((category, index) => (
                        <div
                          key={category}
                          id={`product-category-option-${index}`}
                          role="option"
                          aria-selected={form.category === category}
                          onMouseEnter={() => setActiveCategoryIndex(index)}
                          onClick={() => selectCategory(category)}
                          className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm ${activeCategoryIndex === index ? "bg-warm-cream text-royal-navy" : "text-charcoal hover:bg-warm-cream"}`}
                        >
                          <span>{category}</span>
                          {form.category === category && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-terracotta"><path d="m5 12 4 4L19 6" /></svg>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {editingId ? (
                <div>
                  <label id="product-status-label" htmlFor="product-status" className="mb-1 block text-sm font-medium text-charcoal">Status penjualan</label>
                  <div ref={statusRef} className="relative">
                    <button
                      id="product-status"
                      type="button"
                      role="combobox"
                      aria-labelledby="product-status-label"
                      aria-haspopup="listbox"
                      aria-expanded={statusOpen}
                      aria-controls="product-status-options"
                      aria-activedescendant={statusOpen ? `product-status-option-${activeStatusIndex}` : undefined}
                      onClick={() => {
                        if (statusOpen) {
                          setStatusOpen(false);
                        } else {
                          setActiveStatusIndex(form.active ? 0 : 1);
                          setStatusOpen(true);
                        }
                      }}
                      onKeyDown={handleStatusKeyDown}
                      className="flex min-h-11 w-full items-center justify-between rounded-xl border border-warm-border bg-white px-3 text-left text-sm text-charcoal hover:border-royal-navy"
                    >
                      <span>{PRODUCT_STATUSES[form.active ? 0 : 1].label}</span>
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 text-descriptive transition-transform ${statusOpen ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    {statusOpen && (
                      <div id="product-status-options" role="listbox" aria-labelledby="product-status-label" className="mt-1 rounded-xl border border-warm-border bg-soft-ivory p-1">
                        {PRODUCT_STATUSES.map((status, index) => (
                          <div
                            key={status.label}
                            id={`product-status-option-${index}`}
                            role="option"
                            aria-selected={form.active === status.value}
                            onMouseEnter={() => setActiveStatusIndex(index)}
                            onClick={() => selectStatus(index)}
                            className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm ${activeStatusIndex === index ? "bg-warm-cream text-royal-navy" : "text-charcoal hover:bg-warm-cream"}`}
                          >
                            <span>{status.label}</span>
                            {form.active === status.value && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-terracotta"><path d="m5 12 4 4L19 6" /></svg>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-4 text-descriptive">Produk nonaktif tidak ditampilkan untuk dijual.</p>
                </div>
              ) : (
                <label className="flex min-h-12 items-start gap-3 rounded-xl border border-warm-border bg-white px-3 py-3 text-sm text-charcoal">
                  <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} required className="mt-0.5 h-4 w-4 accent-terracotta" />
                  <span><span className="block font-medium">Produk aktif dan bisa dijual</span><span className="mt-0.5 block text-xs leading-5 text-descriptive">Stok harus tersedia agar produk dapat dijual.</span></span>
                </label>
              )}
              {formError && <p role="alert" className="text-sm text-terracotta">{formError}</p>}
            </div>

            <div className="flex shrink-0 gap-3 border-t border-warm-border bg-soft-ivory px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
              <button type="button" onClick={() => setFormOpen(false)} className="min-h-12 flex-1 rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
              <button type="submit" disabled={!editingId && !form.active} className="min-h-12 flex-1 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-50">{editingId ? "Simpan perubahan" : "Tambah"}</button>
            </div>
          </form>
        </section>
      </dialog>

      <TenantFeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
