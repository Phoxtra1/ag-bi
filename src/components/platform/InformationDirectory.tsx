import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Building2,
  ClipboardList,
  Database,
  Factory,
  Filter,
  Globe2,
  LayoutDashboard,
  LineChart,
  LoaderCircle,
  LogOut,
  MapPin,
  PackageCheck,
  Search,
  Ship,
  Snowflake,
  Sprout,
  X,
} from "lucide-react";
import { backend } from "@/lib/backend";
import { Brand } from "./HomePage";
import { ServiceRequestPanel } from "./ServiceRequestPanel";
import {
  formatMoney,
  niceLabel,
  recordTypeLabels,
  type DirectoryRecord,
  type InformationProduct,
  type Notice,
  type Sector,
  type Subsector,
} from "./types";

const SECTOR_ICONS = [Snowflake, Building2, Sprout, Factory, Ship, LineChart, Globe2];

export function InformationDirectory({
  user,
  setUser,
  setNotice,
}: {
  user: any;
  setUser: (u: any) => void;
  setNotice: (n: Notice) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<"self-service" | "service-request">(
    new URLSearchParams(location.search).get("tab") === "service-request" ? "service-request" : "self-service",
  );
  const [prefillTopic, setPrefillTopic] = useState("");

  // Live database state
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [subsectors, setSubsectors] = useState<Subsector[]>([]);
  const [records, setRecords] = useState<DirectoryRecord[]>([]);
  const [products, setProducts] = useState<InformationProduct[]>([]);
  const [ownedProductIds, setOwnedProductIds] = useState<Set<string>>(new Set());
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<InformationProduct | null>(null);
  const [previewRecord, setPreviewRecord] = useState<DirectoryRecord | null>(null);

  // Search & filters
  const [search, setSearch] = useState("");
  const [place, setPlace] = useState("");
  const [sectorId, setSectorId] = useState("all");
  const [subsectorId, setSubsectorId] = useState("all");
  const [recordTypeFilter, setRecordTypeFilter] = useState("all");
  const [productTypeFilter, setProductTypeFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "purchase" | "quote">("all");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("tab");
    if (requested === "service-request") setChannel("service-request");
    else if (requested === "self-service") setChannel("self-service");
  }, [location.search]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const loadDirectory = async () => {
      try {
        const [sec, sub, rec, prod] = await Promise.all([
          backend.table<Sector>("published_intelligence_sectors", "select=*&order=display_order.asc"),
          backend
            .table<Subsector>("published_intelligence_subsectors", "select=*&order=display_order.asc")
            .catch(() => [] as Subsector[]),
          backend.table<DirectoryRecord>(
            "published_intelligence_directory",
            "select=*&order=published_at.desc&limit=500",
          ),
          backend.table<InformationProduct>(
            "information_products",
            "select=id,intelligence_record_id,title,slug,product_type,description,scope,sector_id,subsector_id,information_category,business_type,product_category,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,last_verified_at,published_at,updated_at,product_status&product_status=eq.published&order=published_at.desc",
          ),
        ]);

        let owned = new Set<string>();
        let saved: any[] = [];
        if (user?.id) {
          const [entRows, savedRows] = await Promise.all([
            backend
              .table<any>(
                "information_product_entitlements",
                `select=product_id,access_status,expires_at&user_id=eq.${user.id}&access_status=eq.active`,
              )
              .catch(() => []),
            backend
              .table<any>("customer_saved_items", `select=*&user_id=eq.${user.id}&order=created_at.desc`)
              .catch(() => []),
          ]);
          owned = new Set(
            (entRows || [])
              .filter((e: any) => !e.expires_at || new Date(e.expires_at).getTime() > Date.now())
              .map((e: any) => String(e.product_id)),
          );
          saved = savedRows || [];
        }

        if (active) {
          setSectors(sec || []);
          setSubsectors(sub || []);
          setRecords(rec || []);
          setProducts(prod || []);
          setOwnedProductIds(owned);
          setSavedItems(saved);
        }
      } catch (e: any) {
        if (active) {
          setNotice({
            kind: "error",
            text: e.message || "The Information Directory could not be loaded. Please refresh.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadDirectory();
    return () => {
      active = false;
    };
  }, [user?.id, setNotice]);

  const availableSubsectors = useMemo(
    () => (sectorId === "all" ? subsectors : subsectors.filter((s) => s.sector_id === sectorId)),
    [subsectors, sectorId],
  );

  const sectorNameFor = (id: string | null) => sectors.find((s) => s.id === id)?.name || "Multi-sector";
  const subsectorNameFor = (id: string | null | undefined) => subsectors.find((s) => s.id === id)?.name || null;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = place.trim().toLowerCase();
    return products.filter((p) => {
      if (sectorId !== "all" && p.sector_id !== sectorId) return false;
      if (subsectorId !== "all" && p.subsector_id !== subsectorId) return false;
      if (productTypeFilter !== "all" && p.product_type !== productTypeFilter) return false;
      if (availabilityFilter === "purchase" && p.pricing_method === "quote") return false;
      if (availabilityFilter === "quote" && p.pricing_method !== "quote") return false;
      if (loc && !(p.geography || "").toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = [
          p.title,
          p.description,
          p.scope,
          p.geography,
          p.product_type,
          p.information_category,
          p.business_type,
          p.product_category,
          sectorNameFor(p.sector_id),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, sectorId, subsectorId, productTypeFilter, availabilityFilter, place, search, sectors]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = place.trim().toLowerCase();
    return records.filter((r) => {
      if (sectorId !== "all" && r.sector_id !== sectorId) return false;
      if (subsectorId !== "all" && r.subsector_id !== subsectorId) return false;
      if (recordTypeFilter !== "all" && r.record_type !== recordTypeFilter) return false;
      if (availabilityFilter === "purchase") return false; // Individual records are directory intelligence, not standalone priced SKUs unless linked to a product
      if (loc && ![r.geography, r.country].filter(Boolean).join(" ").toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = [
          r.title,
          r.summary,
          r.sector_name,
          r.subsector_name,
          r.geography,
          r.country,
          r.record_type,
          r.business_type,
          r.product_category,
          r.information_category,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, sectorId, subsectorId, recordTypeFilter, availabilityFilter, place, search]);

  const countForSector = (id: string) =>
    records.filter((r) => r.sector_id === id).length + products.filter((p) => p.sector_id === id).length;

  async function purchaseProduct(productId: string) {
    if (!user) {
      navigate("/login?next=/directory");
      return;
    }
    if (ownedProductIds.has(productId)) {
      navigate("/dashboard?tab=my-information");
      return;
    }
    setBuying(productId);
    try {
      const result = await backend.invoke<any>("information-product-checkout", { product_id: productId });
      if (result?.already_owned) {
        navigate("/dashboard?tab=my-information");
        return;
      }
      if (!result?.checkout_url) {
        throw new Error("Stripe checkout did not return a payment URL.");
      }
      location.assign(result.checkout_url);
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not initiate Stripe Checkout." });
    } finally {
      setBuying(null);
    }
  }

  function isSavedProduct(productId: string) {
    return savedItems.find((s) => s.item_type === "product" && s.product_id === productId);
  }

  function isSavedRecord(recordId: string) {
    return savedItems.find((s) => s.item_type === "record" && s.record_id === recordId);
  }

  async function toggleSaveProduct(product: InformationProduct) {
    if (!user?.id) return;
    const existing = isSavedProduct(product.id);
    setSavingId(product.id);
    try {
      if (existing) {
        await backend.remove("customer_saved_items", `id=eq.${existing.id}`);
        setSavedItems((prev) => prev.filter((x) => x.id !== existing.id));
        setNotice({ kind: "info", text: "Removed from Saved Information." });
      } else {
        const [inserted] = await backend.insert<any>("customer_saved_items", {
          user_id: user.id,
          item_type: "product",
          product_id: product.id,
          title: product.title,
        });
        if (inserted) setSavedItems((prev) => [inserted, ...prev]);
        setNotice({ kind: "success", text: "Saved to your Customer Dashboard bookmarks." });
      }
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not update Saved Information." });
    } finally {
      setSavingId(null);
    }
  }

  async function toggleSaveRecord(record: DirectoryRecord) {
    if (!user?.id) return;
    const existing = isSavedRecord(record.id);
    setSavingId(record.id);
    try {
      if (existing) {
        await backend.remove("customer_saved_items", `id=eq.${existing.id}`);
        setSavedItems((prev) => prev.filter((x) => x.id !== existing.id));
        setNotice({ kind: "info", text: "Removed from Saved Information." });
      } else {
        const [inserted] = await backend.insert<any>("customer_saved_items", {
          user_id: user.id,
          item_type: "record",
          record_id: record.id,
          title: record.title,
        });
        if (inserted) setSavedItems((prev) => [inserted, ...prev]);
        setNotice({ kind: "success", text: "Saved to your Customer Dashboard bookmarks." });
      }
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not update Saved Information." });
    } finally {
      setSavingId(null);
    }
  }

  async function handleSignOut() {
    await backend.signOut();
    setUser(null);
    navigate("/", { replace: true });
  }

  function clearFilters() {
    setSearch("");
    setPlace("");
    setSectorId("all");
    setSubsectorId("all");
    setRecordTypeFilter("all");
    setProductTypeFilter("all");
    setAvailabilityFilter("all");
  }

  function openServiceRequestWithTopic(topic?: string) {
    setPrefillTopic(topic || search || "");
    setChannel("service-request");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hasActiveFilters =
    search || place || sectorId !== "all" || subsectorId !== "all" || recordTypeFilter !== "all" || productTypeFilter !== "all" || availabilityFilter !== "all";

  return (
    <div className="dir-page min-h-screen">
      {/* Clean product bar: NO menu tabs, only Brand + Customer Dashboard link + Service Request + Account */}
      <header className="site-header simple-site-header">
        <div className="container header-inner">
          <Brand to="/directory" />
          <div className="header-actions" style={{ gap: 10 }}>
            <button
              type="button"
              className={`btn btn-small ${channel === "service-request" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setChannel(channel === "service-request" ? "self-service" : "service-request")}
            >
              <ClipboardList size={15} />
              <span>{channel === "service-request" ? "Browse Directory" : "Service Request"}</span>
            </button>
            <Link className="btn btn-primary btn-small" to="/dashboard">
              <LayoutDashboard size={15} />
              <span>Customer Dashboard</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="avatar-btn"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {channel === "service-request" ? (
        <ServiceRequestPanel
          user={user}
          setNotice={setNotice}
          prefillTopic={prefillTopic}
          onBackToDirectory={() => setChannel("self-service")}
        />
      ) : (
        <>
          {/* Hero matching the attached Constellation Directory visual architecture */}
          <section className="dir-hero">
            <div className="dir-stars" />
            <div className="container dir-hero-inner">
              <div className="dir-kicker">AMINEVA INFO SOLUTION DIRECTORY</div>
              <h1>Discover verified businesses, suppliers, and industry intelligence</h1>
              <p>
                Search verified datasets, manufacturers, exporters and market reports across industries — or submit a
                Service Request when specialised research is required.
              </p>

              <form
                className="dir-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  document.getElementById("dir-results")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <label className="dir-field">
                  <Search size={16} />
                  <input
                    aria-label="Keyword or information"
                    placeholder="Keyword, business, product or service"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <label className="dir-field dir-field-sm">
                  <MapPin size={16} />
                  <input
                    aria-label="Location"
                    placeholder="Country or location"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                  />
                </label>
                <select
                  aria-label="All industries"
                  className="dir-select"
                  value={sectorId}
                  onChange={(e) => {
                    setSectorId(e.target.value);
                    setSubsectorId("all");
                  }}
                >
                  <option value="all">All industries</option>
                  {sectors.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <button className="dir-btn" type="submit">
                  Search
                </button>
              </form>

              <div className="dir-popular">
                <span>Popular searches:</span>
                {["Exporters", "Manufacturers", "Suppliers", "Cold Chain", "Construction", "Agriculture"].map((term) => (
                  <button
                    type="button"
                    key={term}
                    onClick={() => {
                      setSearch(term.toLowerCase());
                      document.getElementById("dir-results")?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Popular Categories / Industries section matching the reference layout */}
          <section className="dir-cats">
            <div className="container">
              <div className="dir-cats-head">
                <h2>Popular Industries</h2>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    className="dir-link font-semibold"
                    onClick={() => {
                      clearFilters();
                      document.getElementById("dir-results")?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    View all
                  </button>
                </div>
              </div>

              {sectors.length ? (
                <div className="dir-cat-grid">
                  {sectors.map((x, n) => {
                    const Icon = SECTOR_ICONS[n % SECTOR_ICONS.length];
                    const count = countForSector(x.id);
                    return (
                      <button
                        type="button"
                        key={x.id}
                        className={"dir-cat" + (sectorId === x.id ? " active" : "")}
                        onClick={() => {
                          setSectorId(sectorId === x.id ? "all" : x.id);
                          setSubsectorId("all");
                        }}
                      >
                        <span className={"dir-cat-icon c" + (n % 5)}>
                          <Icon size={22} />
                        </span>
                        <b>{x.name}</b>
                        <small>
                          {count} listing{count === 1 ? "" : "s"}
                        </small>
                      </button>
                    );
                  })}
                </div>
              ) : (
                !loading && (
                  <div className="empty-state">
                    <Database size={22} />
                    <p>Industries will appear here once configured in System Manager.</p>
                  </div>
                )
              )}
            </div>
          </section>

          {/* Cross-Industry Filters + Self-Service Catalog & Verified Directory */}
          <div className="container pb-16" id="dir-results">
            <div className="mb-6 rounded-xl border border-[#e7e0f0] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFilters(!showFilters)}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#e2d9ee] bg-[#faf8fd] px-3 py-2 text-xs font-semibold text-[#382052]"
                  >
                    <Filter size={14} /> {showFilters ? "Hide Filters" : "Refine Results"}
                  </button>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-semibold text-[#5935a8] underline"
                    >
                      Reset filters
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6b7080]">
                  <span>
                    Channel 1: <b className="text-[#20283a]">Self-Service</b> ({filteredProducts.length} products ·{" "}
                    {filteredRecords.length} records)
                  </span>
                  <button
                    type="button"
                    onClick={() => openServiceRequestWithTopic()}
                    className="font-semibold text-[#5935a8] hover:underline"
                  >
                    Need custom research? Submit Service Request →
                  </button>
                </div>
              </div>

              {showFilters && (
                <div className="mt-4 grid gap-3 border-t border-[#f0ebf6] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold text-[#4b3a5a]">
                    Subsector
                    <select
                      className="mt-1 h-9 w-full rounded-md border border-[#d6d8e0] bg-white px-2 text-xs font-normal"
                      value={subsectorId}
                      onChange={(e) => setSubsectorId(e.target.value)}
                    >
                      <option value="all">All subsectors</option>
                      {availableSubsectors.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-semibold text-[#4b3a5a]">
                    Record / Business Type
                    <select
                      className="mt-1 h-9 w-full rounded-md border border-[#d6d8e0] bg-white px-2 text-xs font-normal"
                      value={recordTypeFilter}
                      onChange={(e) => setRecordTypeFilter(e.target.value)}
                    >
                      <option value="all">All business &amp; info types</option>
                      {Object.entries(recordTypeLabels).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-semibold text-[#4b3a5a]">
                    Information Product Format
                    <select
                      className="mt-1 h-9 w-full rounded-md border border-[#d6d8e0] bg-white px-2 text-xs font-normal"
                      value={productTypeFilter}
                      onChange={(e) => setProductTypeFilter(e.target.value)}
                    >
                      <option value="all">All formats</option>
                      <option value="directory">Verified Directory</option>
                      <option value="dataset">Structured Dataset</option>
                      <option value="report">Industry / Market Report</option>
                      <option value="market_brief">Market Brief</option>
                      <option value="subscription">Subscription Feed</option>
                    </select>
                  </label>

                  <label className="text-xs font-semibold text-[#4b3a5a]">
                    Availability
                    <select
                      className="mt-1 h-9 w-full rounded-md border border-[#d6d8e0] bg-white px-2 text-xs font-normal"
                      value={availabilityFilter}
                      onChange={(e) => setAvailabilityFilter(e.target.value as any)}
                    >
                      <option value="all">All available intelligence</option>
                      <option value="purchase">Immediate Purchase (Self-Service)</option>
                      <option value="quote">Quotation / Service Request</option>
                    </select>
                  </label>
                </div>
              )}
            </div>

            {/* Section 1: Commercial Information Products */}
            <div className="section-row">
              <div>
                <h3>Commercial Information Products</h3>
                <p className="text-xs text-[#6b7080]">
                  Approved datasets, exporter/supplier directories and intelligence reports ready for Self-Service purchase.
                </p>
              </div>
              <span className="text-sm text-muted-foreground">
                {loading ? "Loading…" : `${filteredProducts.length} product${filteredProducts.length === 1 ? "" : "s"}`}
              </span>
            </div>

            {loading ? (
              <div className="loading">
                <LoaderCircle className="spin" /> Loading Information Directory…
              </div>
            ) : filteredProducts.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredProducts.map((p) => {
                  const owned = ownedProductIds.has(p.id);
                  const saved = Boolean(isSavedProduct(p.id));
                  const subName = subsectorNameFor(p.subsector_id);
                  return (
                    <article
                      key={p.id}
                      className="flex flex-col justify-between rounded-xl border border-[#e7e0f0] bg-white p-5 shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="eyebrow">
                            {niceLabel(p.product_type)} · {sectorNameFor(p.sector_id)}
                            {subName ? ` / ${subName}` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleSaveProduct(p)}
                            disabled={savingId === p.id}
                            className="inline-flex items-center gap-1 rounded-md border border-[#e7e0f0] px-2 py-1 text-xs font-medium text-[#4b2d7f] hover:bg-[#f5f1fc]"
                            title={saved ? "Saved" : "Save for later"}
                          >
                            {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                            {saved ? "Saved" : "Save"}
                          </button>
                        </div>

                        <h4 className="mt-2 text-lg font-semibold text-[#20283a]">{p.title}</h4>
                        <p className="mt-2 text-sm leading-relaxed text-[#5c6270]">{p.description}</p>

                        <div className="mt-3 grid gap-1.5 rounded-lg bg-[#faf8fd] p-3 text-xs text-[#4b3a5a]">
                          {p.scope && (
                            <div>
                              <b>What you receive:</b> {p.scope}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              <b>Coverage:</b> {p.geography || "Multi-market"}
                            </span>
                            <span>
                              <b>Delivery:</b> {niceLabel(p.delivery_format)}
                            </span>
                            {p.access_duration_days ? (
                              <span>
                                <b>Access:</b> {p.access_duration_days} days
                              </span>
                            ) : null}
                            <span>
                              <b>Updated:</b>{" "}
                              {p.last_verified_at
                                ? new Date(p.last_verified_at).toLocaleDateString()
                                : p.published_at
                                  ? new Date(p.published_at).toLocaleDateString()
                                  : "Verified"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0ebf6] pt-3">
                        <div>
                          <b className="text-base text-[#20283a]">
                            {p.pricing_method === "quote"
                              ? "Quotation required"
                              : `${formatMoney(p.price, p.currency)}${p.pricing_method === "subscription" ? " / term" : ""}`}
                          </b>
                          <span className="block text-[11px] text-[#6b7080]">
                            {p.pricing_method === "quote" ? "Channel 2 · Service Request" : "Channel 1 · Immediate Purchase"}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => setPreviewProduct(p)}
                          >
                            Preview Sample
                          </button>

                          {owned ? (
                            <Link className="btn btn-primary btn-small" to="/dashboard?tab=my-information">
                              Open in Dashboard
                            </Link>
                          ) : p.pricing_method === "quote" ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => openServiceRequestWithTopic(p.title)}
                            >
                              Request Quote
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              disabled={buying === p.id}
                              onClick={() => void purchaseProduct(p.id)}
                            >
                              {buying === p.id ? "Connecting to Stripe…" : "Purchase Information"}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <PackageCheck size={24} />
                <p>
                  {products.length === 0
                    ? "No commercial information products have been published yet."
                    : "No information products match your current search or filter."}
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-small mt-2"
                  onClick={() => openServiceRequestWithTopic()}
                >
                  Request this information via Service Request
                </button>
              </div>
            )}

            {/* Section 2: Published Intelligence Directory Records */}
            <div className="section-row mt-10">
              <div>
                <h3>Verified Intelligence Records</h3>
                <p className="text-xs text-[#6b7080]">
                  Approved business profiles, supplier leads and industry records verified in the Central Intelligence Database.
                </p>
              </div>
              <span className="text-sm text-muted-foreground">
                {loading ? "Loading…" : `${filteredRecords.length} record${filteredRecords.length === 1 ? "" : "s"}`}
              </span>
            </div>

            {loading ? (
              <div className="loading">
                <LoaderCircle className="spin" /> Loading verified records…
              </div>
            ) : filteredRecords.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredRecords.map((r) => {
                  const saved = Boolean(isSavedRecord(r.id));
                  return (
                    <article key={r.id} className="rounded-xl border border-[#e7e0f0] bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="eyebrow">
                          {r.sector_name}
                          {r.subsector_name ? ` / ${r.subsector_name}` : ""} ·{" "}
                          {recordTypeLabels[r.record_type] || niceLabel(r.record_type)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#eee8fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                          <BadgeCheck size={13} /> Verified
                        </span>
                      </div>

                      <h4 className="mt-2 text-base font-semibold text-[#20283a]">{r.title}</h4>
                      {r.summary && <p className="mt-1.5 text-sm text-[#5c6270]">{r.summary}</p>}

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6b7080]">
                        <span>
                          <b>Coverage:</b> {[r.geography, r.country].filter(Boolean).join(", ") || "Market-wide"}
                        </span>
                        {r.business_type && (
                          <span>
                            <b>Type:</b> {r.business_type}
                          </span>
                        )}
                        <span>
                          <b>Last verified:</b>{" "}
                          {r.last_verified_at
                            ? new Date(r.last_verified_at).toLocaleDateString()
                            : r.published_at
                              ? new Date(r.published_at).toLocaleDateString()
                              : "Current"}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebf6] pt-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => setPreviewRecord(r)}
                          >
                            View Public Details
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleSaveRecord(r)}
                            disabled={savingId === r.id}
                            className="btn btn-secondary btn-small"
                          >
                            {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                            {saved ? "Saved" : "Save"}
                          </button>
                        </div>
                        <button
                          type="button"
                          className="text-xs font-semibold text-[#5935a8] hover:underline"
                          onClick={() => openServiceRequestWithTopic(`Deep check: ${r.title}`)}
                        >
                          Request deeper verification →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <Database size={24} />
                <p>
                  {records.length === 0
                    ? "No verified intelligence records have been published yet."
                    : "No published records match this search."}
                </p>
              </div>
            )}

            {/* Service Request Banner at bottom of Self-Service Directory */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2d9ee] bg-[#f5f1fc] p-6">
              <div className="max-w-2xl">
                <div className="eyebrow">CHANNEL 02 · NEED SPECIALISED WORK?</div>
                <h3 className="mt-1 text-xl font-bold text-[#241638]">
                  Can’t find the exact supplier, manufacturer, or intelligence you need?
                </h3>
                <p className="mt-1 text-sm text-[#5c6270]">
                  Submit a Service Request for custom supplier discovery, overseas manufacturer identification, company
                  or document verification, feasibility studies, or bespoke field research.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openServiceRequestWithTopic()}
              >
                <ClipboardList size={16} /> Submit Service Request
              </button>
            </div>
          </div>
        </>
      )}

      {/* Product Preview Modal (Sample ONLY — never exposes deliverable_content) */}
      {previewProduct && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Product preview">
          <div className="pricing-modal" style={{ width: "min(100%, 620px)", maxHeight: "88vh", overflow: "auto" }}>
            <button className="modal-close" onClick={() => setPreviewProduct(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="eyebrow">
              {niceLabel(previewProduct.product_type)} · {sectorNameFor(previewProduct.sector_id)}
            </div>
            <h2>{previewProduct.title}</h2>
            <p className="mt-2 text-sm">{previewProduct.description}</p>
            {previewProduct.scope && (
              <div className="mt-3 rounded-lg bg-[#faf8fd] p-3 text-xs text-[#4b3a5a]">
                <b>Scope &amp; Deliverables:</b> {previewProduct.scope}
              </div>
            )}
            <div className="mt-4">
              <b className="text-xs uppercase tracking-wider text-[#6b7080]">Public Sample Preview</b>
              {previewProduct.preview_content && Object.keys(previewProduct.preview_content).length > 0 ? (
                <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border border-[#e7e0f0] bg-[#fbfaf7] p-3 text-xs text-[#20283a]">
                  {JSON.stringify(previewProduct.preview_content, null, 2)}
                </pre>
              ) : (
                <p className="mt-2 text-xs text-[#6b7080]">
                  No sample excerpt attached. Full verified dataset/report content is delivered to your Customer
                  Dashboard after purchase confirmation.
                </p>
              )}
            </div>
            <div className="modal-price">
              {previewProduct.pricing_method === "quote"
                ? "Quotation required"
                : formatMoney(previewProduct.price, previewProduct.currency)}
              <small>
                Delivery: {niceLabel(previewProduct.delivery_format)} · Coverage:{" "}
                {previewProduct.geography || "Multi-market"}
              </small>
            </div>
            <div className="modal-actions">
              {ownedProductIds.has(previewProduct.id) ? (
                <Link className="btn btn-primary" to="/dashboard?tab=my-information">
                  Open in Customer Dashboard
                </Link>
              ) : previewProduct.pricing_method === "quote" ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const title = previewProduct.title;
                    setPreviewProduct(null);
                    openServiceRequestWithTopic(title);
                  }}
                >
                  Request Quotation
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={buying === previewProduct.id}
                  onClick={() => void purchaseProduct(previewProduct.id)}
                >
                  {buying === previewProduct.id ? "Connecting to Stripe…" : "Purchase & Unlock in Dashboard"}
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setPreviewProduct(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Public Details Modal */}
      {previewRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Record details">
          <div className="pricing-modal" style={{ width: "min(100%, 600px)", maxHeight: "88vh", overflow: "auto" }}>
            <button className="modal-close" onClick={() => setPreviewRecord(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="eyebrow">
              {previewRecord.sector_name} · {recordTypeLabels[previewRecord.record_type] || niceLabel(previewRecord.record_type)}
            </div>
            <h2>{previewRecord.title}</h2>
            {previewRecord.summary && <p className="mt-2 text-sm">{previewRecord.summary}</p>}
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#6b7080]">
              <span>
                <b>Location:</b> {[previewRecord.geography, previewRecord.country].filter(Boolean).join(", ") || "—"}
              </span>
              <span>
                <b>Verification:</b> Verified
              </span>
              <span>
                <b>Last verified:</b>{" "}
                {previewRecord.last_verified_at
                  ? new Date(previewRecord.last_verified_at).toLocaleDateString()
                  : "Current"}
              </span>
            </div>
            <div className="mt-4">
              <b className="text-xs uppercase tracking-wider text-[#6b7080]">Published Intelligence Summary</b>
              {previewRecord.public_content && Object.keys(previewRecord.public_content).length > 0 ? (
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-[#e7e0f0] bg-[#fbfaf7] p-3 text-xs text-[#20283a]">
                  {JSON.stringify(previewRecord.public_content, null, 2)}
                </pre>
              ) : (
                <p className="mt-2 text-xs text-[#6b7080]">
                  Detailed internal records and verified contact dossiers are available only through approved commercial
                  products or commissioned Service Requests.
                </p>
              )}
            </div>
            <div className="modal-actions mt-5">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const t = `Full dossier: ${previewRecord.title}`;
                  setPreviewRecord(null);
                  openServiceRequestWithTopic(t);
                }}
              >
                Request Full Verification / Dossier
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setPreviewRecord(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
