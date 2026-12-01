import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Download, Eye, EyeOff, FileUp, Globe2, Package, PenLine, Search, Tag, X } from "lucide-react";
import {
  Button, Card, EmptyState, IconButton, Input, Money, OwnerFill, PageHeader, Select, StatTile, Table, TableSkeleton, TBody, Td, Th, THead, Tr, useToast
} from "@/components/ui";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { sizeInches } from "@/lib/format";
import { useRegisterCommands } from "@/lib/commands";
import { entranceDelay } from "@/lib/entrance";
import { riseIn, useReducedMotion } from "@/lib/motion";
import {
  PRODUCT_CATEGORIES, catalogueKeys, errText, productCategoryLabel, updateProduct, useProductCosts, useProducts,
  type Product, type ProductCategory
} from "@/features/catalogue/api";
import { CatalogueNav, Chips, FinishSwatches, Switch } from "@/features/catalogue/bits";
import { ProductPhoto } from "@/features/catalogue/ProductPhoto";
import { ProductDrawer } from "@/features/catalogue/ProductDrawer";
import { ProductImportDrawer, exportProductsCsv } from "@/features/catalogue/ProductCsv";

type Show = "all" | "website" | "hidden" | "priced" | "request";

/** Catalogue & stock → Website products (DASHBOARD-BRIEF §4): the 36 products the website lists. */
export default function CataloguePage() {
  const { role } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const reduced = useReducedMotion();
  const canEdit = can(role, "catalogue.edit");
  const canCost = can(role, "cost.view");
  const products = useProducts();
  const costs = useProductCosts(canCost);
  const [params, setParams] = useSearchParams();
  const cat = (params.get("cat") ?? "all") as ProductCategory | "all";
  const show = (params.get("show") ?? "all") as Show;
  const q = params.get("q") ?? "";
  const editId = params.get("edit");
  const [importing, setImporting] = useState(false);
  const setParam = (k: string, v: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (v && v !== "all") n.set(k, v); else n.delete(k); return n; }, { replace: true });

  const all = useMemo(() => products.data ?? [], [products.data]);
  const costBy = useMemo(() => new Map((costs.data ?? []).map((c) => [c.product_id, c])), [costs.data]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter((p) => (cat === "all" || p.category === cat)
      && (show === "all" || (show === "website" ? onSite(p) : show === "hidden" ? !onSite(p) : show === "priced" ? p.sell_price !== null : p.sell_price === null))
      && (!t || [p.name, p.slug, p.material ?? "", p.spec ?? ""].some((s) => s.toLowerCase().includes(t))));
  }, [all, cat, show, q]);
  const editing = all.find((p) => p.id === editId) ?? null;

  useRegisterCommands(() => [
    ...(canEdit ? all.map((p) => ({
      id: `catalogue.edit:${p.slug}`, label: `Edit product: ${p.name}`, group: "Catalogue", icon: PenLine, requires: "catalogue.edit" as const,
      keywords: ["price", "product", p.slug, p.material ?? ""], perform: ({ navigate }: { navigate: (to: string) => void }) => navigate(`/catalogue?edit=${p.id}`)
    })) : []),
    { id: "catalogue.export", label: "Export products CSV", group: "Catalogue", icon: Download, requires: "screen.catalogue", keywords: ["csv", "excel", "download"],
      perform: () => exportProductsCsv(all, costs.data, canCost) }
  ], [all, canEdit, canCost, costs.data]);

  const toggleShow = async (p: Product, v: boolean) => {
    try {
      await updateProduct(p.id, { show_on_website: v });
      await qc.invalidateQueries({ queryKey: catalogueKeys.products });
      toast.show({
        title: v ? `${p.name} is on the website` : `${p.name} is hidden from the website`, description: "Visitors see it after a reload.",
        action: { label: "Undo", onClick: () => void updateProduct(p.id, { show_on_website: !v }).then(() => qc.invalidateQueries({ queryKey: catalogueKeys.products }), (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) }
      });
    } catch (e) { toast.show({ title: "Couldn't change it", description: errText(e), tone: "error" }); }
  };

  const stats = products.data ? {
    total: all.length, site: all.filter(onSite).length, priced: all.filter((p) => p.sell_price !== null).length,
    costed: (costs.data ?? []).filter((c) => c.unit_cost !== null).length
  } : null;
  const tiles = [
    { label: "Website products", value: stats?.total ?? null, icon: Package, hint: "Windows, doors, showers, railings, blinds, commercial" },
    { label: "Shown on the website", value: stats?.site ?? null, icon: Globe2, hint: "Active and switched on" },
    { label: "With a price", value: stats?.priced ?? null, icon: Tag, hint: "The rest show “Price on request”" },
    ...(canCost ? [{ label: "Cost prices set", value: costs.data ? stats?.costed ?? null : null, icon: PenLine, hint: "Staff-only" }]
      : [{ label: "Hidden or inactive", value: stats ? stats.total - stats.site : null, icon: EyeOff, hint: "Not on the website" }])
  ];

  const counts = Object.fromEntries(PRODUCT_CATEGORIES.map((c) => [c.id, all.filter((p) => p.category === c.id).length]));
  const anyFilter = cat !== "all" || show !== "all" || q;

  return (
    <>
      <PageHeader eyebrow="Catalogue & stock" title="Website products"
        description="The products on the website. Changes to a name, spec, finish, price, photo or “Show on the website” appear on the site after a reload."
        actions={canEdit ? <Button icon={FileUp} onClick={() => setImporting(true)} disabled={!all.length}>Import CSV</Button> : undefined}
        primary={<Button variant="primary" icon={Download} disabled={!all.length} onClick={() => exportProductsCsv(all, costs.data, canCost)}>Export CSV</Button>} />
      <CatalogueNav />

      <div className="mb-6 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} variants={riseIn(reduced, entranceDelay())} initial="hidden" animate="show" custom={i}>
            <StatTile label={t.label} value={t.value} icon={t.icon} hint={t.hint} loading={products.isPending} />
          </motion.div>
        ))}
      </div>
      {canCost && costs.data && stats && stats.costed === 0 ? (
        <p className="-mt-3 mb-5 text-[14px] text-muted"><OwnerFill>cost prices</OwnerFill> Open a product to add its cost. Sales reps never see costs.</p>
      ) : null}

      <motion.div variants={riseIn(reduced, entranceDelay())} initial="hidden" animate="show" custom={4}>
        <Card>
          <div className="grid gap-3 border-b border-line p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
                <Input type="search" value={q} onChange={(e) => setParam("q", e.target.value)} placeholder="Name, material or slug" aria-label="Search products" className="pl-10" />
              </div>
              <div className="w-full sm:w-56">
                <Select aria-label="Show" value={show} onChange={(e) => setParam("show", e.target.value)}>
                  <option value="all">All products</option>
                  <option value="website">Shown on the website</option>
                  <option value="hidden">Hidden or inactive</option>
                  <option value="priced">With a price</option>
                  <option value="request">Price on request</option>
                </Select>
              </div>
              {anyFilter ? <Button variant="ghost" size="sm" icon={X} onClick={() => setParams({}, { replace: true })}>Clear filters</Button> : null}
            </div>
            <Chips label="Category" value={cat} onChange={(v) => setParam("cat", v)}
              items={[{ id: "all" as const, label: "All", count: all.length }, ...PRODUCT_CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: counts[c.id] }))]} />
          </div>

          {products.isPending ? <TableSkeleton rows={8} cols={5} /> : products.isError ? (
            <EmptyState icon={Package} title="Couldn't load the products">{errText(products.error)} Check the connection, then reload the page.</EmptyState>
          ) : !all.length ? (
            <EmptyState icon={Package} title="No products in the database yet">Load the website catalogue with the seed (supabase/seed.sql), then reload this page.</EmptyState>
          ) : !list.length ? (
            <EmptyState icon={Search} title="No products match" action={<Button onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}>Try another word or category.</EmptyState>
          ) : (
            <>
              {/* phone: cards */}
              <ul className="divide-y divide-line md:hidden">
                {list.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setParam("edit", p.id)}>
                      <ProductPhoto path={p.image_path} name={p.name} size={52} />
                      <span className="grid min-w-0 gap-0.5">
                        <span className="truncate font-semibold text-ink">{p.name}</span>
                        <span className="truncate text-[13px] text-muted">{productCategoryLabel(p.category)}{p.material ? ` · ${p.material}` : ""}</span>
                        <Money value={p.sell_price} className="text-[14px]" />
                      </span>
                    </button>
                    <Switch checked={p.show_on_website} disabled={!canEdit} label={`Show ${p.name} on the website`} onChange={(v) => void toggleShow(p, v)} />
                  </li>
                ))}
              </ul>
              {/* tablet / desktop: table */}
              <Table caption="Website products" className="hidden md:block">
                <THead>
                  <tr>
                    <Th>Product</Th><Th>Category</Th><Th>Size</Th><Th>Finishes</Th><Th numeric>Price</Th>
                    {canCost ? <Th numeric>Cost</Th> : null}
                    <Th>On website</Th><Th><span className="visually-hidden">Edit</span></Th>
                  </tr>
                </THead>
                <TBody>
                  {list.map((p) => {
                    const c = costBy.get(p.id);
                    return (
                      <Tr key={p.id} interactive onClick={() => setParam("edit", p.id)}>
                        <Td>
                          <span className="flex items-center gap-3">
                            <ProductPhoto path={p.image_path} name={p.name} size={44} />
                            <span className="grid min-w-0">
                              <span className="font-semibold text-ink">{p.name}</span>
                              <span className="text-[13px] text-muted">{p.material ?? "—"}{p.spec ? ` · ${p.spec}` : ""}</span>
                            </span>
                          </span>
                        </Td>
                        <Td>{productCategoryLabel(p.category)}</Td>
                        <Td className="whitespace-nowrap tnum">{p.size_mode === "fixed" && p.fixed_width_in && p.fixed_height_in ? sizeInches(Number(p.fixed_width_in), Number(p.fixed_height_in)) : "Made to measure"}</Td>
                        <Td><FinishSwatches finishes={p.finishes_allowed} /></Td>
                        <Td numeric><Money value={p.sell_price} /></Td>
                        {canCost ? <Td numeric><Money value={c?.unit_cost ?? null} empty="dash" /></Td> : null}
                        <Td>
                          <span className="flex items-center gap-1">
                            <Switch checked={p.show_on_website} disabled={!canEdit} label={`Show ${p.name} on the website`} onChange={(v) => void toggleShow(p, v)} />
                            {!p.active ? <span className="text-[12.5px] font-semibold text-warning dark:text-[#F0B44C]">Inactive</span> : null}
                          </span>
                        </Td>
                        <Td className="w-12 text-right">
                          <IconButton icon={canEdit ? PenLine : Eye} label={`${canEdit ? "Edit" : "View"} ${p.name}`} onClick={(e) => { e.stopPropagation(); setParam("edit", p.id); }} />
                        </Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
              <p className="border-t border-line px-4 py-3 text-[13.5px] text-muted">
                Showing {list.length} of {all.length}. {canEdit ? "Click a product to edit it." : "Only the owner or a manager can change website products."}
              </p>
            </>
          )}
        </Card>
      </motion.div>

      <ProductDrawer product={editing} cost={editing ? costBy.get(editing.id) : undefined} canEdit={canEdit} canCost={canCost} onClose={() => setParam("edit", null)} />
      {canEdit ? <ProductImportDrawer open={importing} onClose={() => setImporting(false)} products={all} costs={costs.data} canCost={canCost} /> : null}
    </>
  );
}

const onSite = (p: Product) => p.active && p.show_on_website;
