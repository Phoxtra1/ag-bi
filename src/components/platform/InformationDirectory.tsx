import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarDays,
  ClipboardList,
  Database,
  Factory,
  Filter,
  Globe2,
  LayoutDashboard,
  LineChart,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Ship,
  Snowflake,
  Sprout,
  X,
} from "lucide-react";
import { backend } from "@/lib/backend";
import { AppShellFrame } from "./AppShellFrame";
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

function productMeta(p: InformationProduct) {
  const preview = (p.preview_content && typeof p.preview_content === "object" ? p.preview_content : {}) as Record<
    string,
    any
  >;
  return {
    overview: String(preview.overview || p.description || "").trim(),
    included: String(preview.included || p.scope || "").trim(),
    subsector: String(preview.subsector || "").trim(),
    infoCategory: String(preview.information_category || p.information_category || "").trim(),
    businessType: String(preview.business_type || p.business_type || "").trim(),
    lastVerified: preview.last_verified_at || p.last_verified_at || p.published_at || p.updated_at || null,
    sample: preview.sample ?? preview,
  };
}

function purchaseTypeLabel(p: InformationProduct) {
  if (p.pricing_method === "subscription") {
    const days = p.access_duration_days || 90;
    return days === 90 ? "Quarterly Sector Subscription (90 days)" : `Sector Subscription (${days} days)`;
  }
  if (p.pricing_method === "quote") return "Quotation Required";
  return "One-Time Purchase";
}

function accessPermissionLabel(format: string) {
  if (format === "dashboard") return "View in Customer Dashboard";
  if (format === "download") return "Downloadable from Customer Dashboard";
  return "View & Download in Customer Dashboard";
}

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
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const initialParams = new URLSearchParams(location.search);
  const [channel, setChannel] = useState<"self-service" | "service-request">(
    initialParams.get("tab") === "service-request" ? "service-request" : "self-service",
  );
  const [requestMode, setRequestMode] = useState<"direct" | "appointment">(
    initialParams.get("mode") === "appointment" ? "appointment" : "direct",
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
  const [confirmProduct, setConfirmProduct] = useState<InformationProduct | null>(null);
  const [previewRecord, setPreviewRecord] = useState<DirectoryRecord | null>(null);

  // Search & filters
  const [search, setSearch] = useState(initialParams.get("q") || "");
  const [place, setPlace] = useState("");
  const [sectorId, setSectorId] = useState("all");
  const [subsectorId, setSubsectorId] = useState("all");
  const [recordTypeFilter, setRecordTypeFilter] = useState("all");
  const [productTypeFilter, setProductTypeFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "purchase" | "subscription" | "quote">("all");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requested = params.get("tab");
    const modeParam = params.get("mode");
    const queryParam = params.get("q");
    if (queryParam !== null) setSearch(queryParam);
    if (requested === "service-request") setChannel("service-request");
    else if (requested === "self-service") setChannel("self-service");
    if (modeParam === "appointment") {
      setChannel("service-request");
      setRequestMode("appointment");
    } else if (modeParam === "direct") {
      setRequestMode("direct");
    }
  }, [location.search]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const loadDirectory = async () => {
      try {
        // Query guaranteed base columns on information_products so unmigrated environments never throw missing-column errors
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
            "select=id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,published_at,updated_at,product_status&product_status=eq.published&order=published_at.desc",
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
          noticeRef.current({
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
  }, [user?.id]);

  const availableSubsectors = useMemo(
    () => (sectorId === "all" ? subsectors : subsectors.filter((s) => s.sector_id === sectorId)),
    [subsectors, sectorId],
  );

  const sectorNameFor = (id: string | null) => sectors.find((s) => s.id === id)?.name || "Multi-sector";

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = place.trim().toLowerCase();
    return products.filter((p) => {
      const meta = productMeta(p);
      if (sectorId !== "all" && p.sector_id !== sectorId) return false;
      if (subsectorId !== "all") {
        const subObj = subsectors.find((s) => s.id === subsectorId);
        if (p.subsector_id !== subsectorId && (!subObj || meta.subsector.toLowerCase() !== subObj.name.toLowerCase())) {
          return false;
        }
      }
      if (productTypeFilter !== "all" && p.product_type !== productTypeFilter) return false;
      if (availabilityFilter === "purchase" && p.pricing_method !== "one_time") return false;
      if (availabilityFilter === "subscription" && p.pricing_method !== "subscription") return false;
      if (availabilityFilter === "quote" && p.pricing_method !== "quote") return false;
      if (loc && !(p.geography || "").toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = [
          p.title,
          p.description,
          p.scope,
          meta.overview,
          meta.included,
          meta.subsector,
          meta.infoCategory,
          meta.businessType,
          p.geography,
          p.product_type,
          sectorNameFor(p.sector_id),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, sectorId, subsectorId, subsectors, productTypeFilter, availabilityFilter, place, search, sectors]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = place.trim().toLowerCase();
    return records.filter((r) => {
      if (sectorId !== "all" && r.sector_id !== sectorId) return false;
      if (subsectorId !== "all" && r.subsector_id !== subsectorId) return false;
      if (recordTypeFilter !== "all" && r.record_type !== recordTypeFilter) return false;
      if (availabilityFilter === "purchase" || availabilityFilter === "subscription") return false;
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

  async function executeStripePurchase(productId: string) {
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
        navigate("/dashboard?tab=my-information&open=" + encodeURIComponent(productId));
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
      setNotice({ kind: "error", text: e.message || "Bookmark saving requires the latest database migration." });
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
      setNotice({ kind: "error", text: e.message || "Bookmark saving requires the latest database migration." });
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

  function openServiceRequestWithTopic(topic?: string, mode: "direct" | "appointment" = "direct") {
    setPrefillTopic(topic || search || "");
    setRequestMode(mode);
    setChannel("service-request");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hasActiveFilters =
    search ||
    place ||
    sectorId !== "all" ||
    subsectorId !== "all" ||
    recordTypeFilter !== "all" ||
    productTypeFilter !== "all" ||
    availabilityFilter !== "all";

  const accountDisplayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Customer";

  return (
    <AppShellFrame
      homeTo="/directory"
      headerTitle={
        channel === "service-request"
          ? requestMode === "appointment"
            ? "Appointment Booking"
            : "Service Request"
          : "Information Directory"
      }
      headerSubtitle={channel === "service-request" ? "Channel 2 · Commissioned" : "Channel 1 · Self-Service"}
      headerActions={
        <>
          <button
            type="button"
            className={`btn btn-small ${channel === "service-request" && requestMode === "appointment" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => openServiceRequestWithTopic("", "appointment")}
          >
            <CalendarDays size={14} />
            <span>Appointment</span>
          </button>
          <button
            type="button"
            className={`btn btn-small ${channel === "service-request" && requestMode === "direct" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => {
              if (channel === "service-request" && requestMode === "direct") {
                setChannel("self-service");
              } else {
                openServiceRequestWithTopic("", "direct");
              }
            }}
          >
            <ClipboardList size={14} />
            <span>{channel === "service-request" && requestMode === "direct" ? "Directory" : "Service Request"}</span>
          </button>
          <Link className="btn btn-primary btn-small" to="/dashboard">
            <LayoutDashboard size={14} />
            <span>Customer Dashboard</span>
          </Link>
        </>
      }
      topAction={
        <button
          type="button"
          onClick={() => {
            clearFilters();
            setChannel("self-service");
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7650c8] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5935a8]"
        >
          <Plus size={15} /> New Search
        </button>
      }
      sidebarBody={
        <div className="space-y-4">
          <div>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c9b8ff]/75">
              Service Channels
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setChannel("self-service")}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition ${
                  channel === "self-service"
                    ? "bg-[#7650c8] font-semibold text-white"
                    : "text-[#e5dcfa] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Search size={15} /> Information Directory
              </button>
              <button
                type="button"
                onClick={() => openServiceRequestWithTopic("", "direct")}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition ${
                  channel === "service-request" && requestMode === "direct"
                    ? "bg-[#7650c8] font-semibold text-white"
                    : "text-[#e5dcfa] hover:bg-white/10 hover:text-white"
                }`}
              >
                <ClipboardList size={15} /> Service Request
              </button>
              <button
                type="button"
                onClick={() => openServiceRequestWithTopic("", "appointment")}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition ${
                  channel === "service-request" && requestMode === "appointment"
                    ? "bg-[#7650c8] font-semibold text-white"
                    : "text-[#e5dcfa] hover:bg-white/10 hover:text-white"
                }`}
              >
                <CalendarDays size={15} /> Appointment
              </button>
            </div>
          </div>

          {sectors.length > 0 && (
            <div>
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c9b8ff]/75">
                Industries
              </p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setChannel("self-service");
                    setSectorId("all");
                    setSubsectorId("all");
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                    channel === "self-service" && sectorId === "all"
                      ? "bg-white/15 font-semibold text-white"
                      : "text-[#d6cde8] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>All Industries</span>
                </button>
                {sectors.map((x, n) => {
                  const Icon = SECTOR_ICONS[n % SECTOR_ICONS.length];
                  const active = channel === "self-service" && sectorId === x.id;
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => {
                        setChannel("self-service");
                        setSectorId(x.id);
                        setSubsectorId("all");
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                        active ? "bg-white/15 font-semibold text-white" : "text-[#d6cde8] hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon size={14} className="shrink-0 text-[#c9b8ff]" />
                        <span className="truncate">{x.name}</span>
                      </span>
                      <span className="text-[10px] text-[#c9b8ff]">{countForSector(x.id)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="border-t border-white/10 pt-3">
            <Link
              to="/dashboard"
              className="flex w-full items-center gap-2.5 rounded-lg bg-[#382052] px-3 py-2.5 text-xs font-semibold text-[#e9e2ff] transition hover:bg-[#492b6b]"
            >
              <LayoutDashboard size={15} className="text-[#c9b8ff]" /> Open Customer Dashboard
            </Link>
          </div>
        </div>
      }
      bottomAccount={{
        name: accountDisplayName,
        subtitle: user?.email || "Account Settings",
        settingsTo: "/dashboard?tab=account",
        onSignOut: handleSignOut,
      }}
    >
      <div className="dir-page min-h-full">

      {channel === "service-request" ? (
        <ServiceRequestPanel
          user={user}
          setNotice={setNotice}
          prefillTopic={prefillTopic}
          initialMode={requestMode}
          onBackToDirectory={() => setChannel("self-service")}
        />
      ) : (
        <>
          {/* Hero with animated cosmic particles */}
          <section className="dir-hero">
            <div className="dir-stars" />
            <div className="container dir-hero-inner">
              <div className="dir-kicker">AMINEVA INFO SOLUTION DIRECTORY</div>
              <h1>Discover verified businesses, suppliers, and industry intelligence</h1>
              <p>
                Search verified datasets, manufacturers, exporters and market reports across industries — or submit a
                Service Request or book an Appointment when specialised research is required.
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

          {/* Popular Categories / Industries section */}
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
                    onClick={() => openServiceRequestWithTopic("", "direct")}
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
                      <option value="subscription">Quarterly Sector Subscription</option>
                    </select>
                  </label>

                  <label className="text-xs font-semibold text-[#4b3a5a]">
                    Purchase Type
                    <select
                      className="mt-1 h-9 w-full rounded-md border border-[#d6d8e0] bg-white px-2 text-xs font-normal"
                      value={availabilityFilter}
                      onChange={(e) => setAvailabilityFilter(e.target.value as any)}
                    >
                      <option value="all">All available intelligence</option>
                      <option value="purchase">One-Time Purchase (Self-Service)</option>
                      <option value="subscription">Quarterly Sector Subscription</option>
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
                  Managed in System Manager. Review each product’s scope and USD pricing before Stripe payment.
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
                  const meta = productMeta(p);
                  const currencyCode = (p.currency || "USD").toUpperCase();
                  return (
                    <article
                      key={p.id}
                      className="flex flex-col justify-between rounded-xl border border-[#e7e0f0] bg-white p-5 shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="eyebrow">
                            {niceLabel(p.product_type)} · {sectorNameFor(p.sector_id)}
                            {meta.subsector ? ` / ${meta.subsector}` : ""}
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
                        <p className="mt-2 text-sm leading-relaxed text-[#5c6270]">{meta.overview || p.description}</p>

                        <div className="mt-3 grid gap-1.5 rounded-lg bg-[#faf8fd] p-3 text-xs text-[#4b3a5a]">
                          {meta.included && (
                            <div>
                              <b>Scope &amp; what you receive:</b> {meta.included}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              <b>Coverage:</b> {p.geography || "Multi-market"}
                            </span>
                            <span>
                              <b>Purchase type:</b> {purchaseTypeLabel(p)}
                            </span>
                            <span>
                              <b>Access:</b> {accessPermissionLabel(p.delivery_format)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0ebf6] pt-3">
                        <div>
                          <b className="text-base text-[#20283a]">
                            {p.pricing_method === "quote"
                              ? "Quotation required"
                              : `${formatMoney(p.price, currencyCode)}${
                                  p.pricing_method === "subscription" ? " / quarter" : ""
                                }`}
                          </b>
                          <span className="block text-[11px] text-[#6b7080]">
                            {p.pricing_method === "quote"
                              ? "Channel 2 · Service Request"
                              : p.pricing_method === "subscription"
                                ? "Quarterly Sector Subscription (USD)"
                                : "One-Time Purchase (USD)"}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => setPreviewProduct(p)}
                          >
                            Preview Overview
                          </button>

                          {owned ? (
                            <Link
                              className="btn btn-primary btn-small"
                              to={`/dashboard?tab=my-information&open=${encodeURIComponent(p.id)}`}
                            >
                              Open in Dashboard
                            </Link>
                          ) : p.pricing_method === "quote" ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => openServiceRequestWithTopic(p.title, "direct")}
                            >
                              Request Quote
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              disabled={buying === p.id}
                              onClick={() => setConfirmProduct(p)}
                            >
                              {p.pricing_method === "subscription" ? "Subscribe Quarterly" : "Select & Purchase"}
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
                  onClick={() => openServiceRequestWithTopic("", "direct")}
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
                  Approved business profiles, supplier leads and industry records verified in the Central Intelligence
                  Database.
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
                          onClick={() => openServiceRequestWithTopic(`Deep check: ${r.title}`, "direct")}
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

            {/* Service Request & Appointment Banner */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2d9ee] bg-[#f5f1fc] p-6">
              <div className="max-w-2xl">
                <div className="eyebrow">CHANNEL 02 · NEED SPECIALISED WORK?</div>
                <h3 className="mt-1 text-xl font-bold text-[#241638]">
                  Can’t find the exact supplier, manufacturer, or intelligence you need?
                </h3>
                <p className="mt-1 text-sm text-[#5c6270]">
                  Submit a Service Request for custom supplier discovery, overseas manufacturer identification, company
                  or document verification, feasibility studies — or book an Appointment with our team.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => openServiceRequestWithTopic("", "appointment")}
                >
                  <CalendarDays size={16} /> Book Appointment
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openServiceRequestWithTopic("", "direct")}
                >
                  <ClipboardList size={16} /> Submit Service Request
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Purchase Confirmation Modal (Mandatory prompt before Stripe redirect) */}
      {confirmProduct && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm purchase">
          <div className="pricing-modal" style={{ width: "min(100%, 540px)" }}>
            <button className="modal-close" onClick={() => setConfirmProduct(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="eyebrow">PURCHASE CONFIRMATION</div>
            <h2>{confirmProduct.title}</h2>
            <p className="mt-2 text-sm text-[#5c6270]">
              {productMeta(confirmProduct).overview || confirmProduct.description}
            </p>

            <div className="mt-4 space-y-2 rounded-xl border border-[#e7e0f0] bg-[#faf8fd] p-4 text-xs text-[#382052]">
              <div className="flex justify-between gap-3">
                <span className="text-[#6b7080]">Purchase type</span>
                <b>{purchaseTypeLabel(confirmProduct)}</b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#6b7080]">Price (USD)</span>
                <b className="text-sm text-[#5935a8]">
                  {formatMoney(confirmProduct.price, (confirmProduct.currency || "USD").toUpperCase())}
                </b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#6b7080]">Access permissions</span>
                <b>{accessPermissionLabel(confirmProduct.delivery_format)}</b>
              </div>
              {productMeta(confirmProduct).included && (
                <div className="border-t border-[#e7e0f0] pt-2">
                  <span className="block font-semibold text-[#6b7080]">What is included:</span>
                  <p className="mt-1 text-xs leading-relaxed text-[#241638]">{productMeta(confirmProduct).included}</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#d8c8ee] bg-[#f5f1fc] p-3 text-xs text-[#4b2d7f]">
              <LockKeyhole size={16} className="mt-0.5 shrink-0" />
              <span>
                <b>Stripe Payment Required:</b> Full access to the complete paid information product is granted only
                after successful Stripe payment confirmation. Upon confirmation, the product automatically unlocks and
                opens in your Customer Dashboard.
              </span>
            </div>

            <div className="modal-actions mt-5">
              <button
                type="button"
                className="btn btn-primary"
                disabled={buying === confirmProduct.id}
                onClick={() => void executeStripePurchase(confirmProduct.id)}
              >
                {buying === confirmProduct.id ? (
                  <>
                    <LoaderCircle size={15} className="spin" /> Connecting to Stripe…
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} /> Confirm &amp; Pay{" "}
                    {formatMoney(confirmProduct.price, (confirmProduct.currency || "USD").toUpperCase())}
                  </>
                )}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmProduct(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Overview & Sample Preview Modal (Never exposes full deliverable_content) */}
      {previewProduct && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Product overview">
          <div className="pricing-modal" style={{ width: "min(100%, 620px)", maxHeight: "88vh", overflow: "auto" }}>
            <button className="modal-close" onClick={() => setPreviewProduct(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="eyebrow">
              {niceLabel(previewProduct.product_type)} · {sectorNameFor(previewProduct.sector_id)}
            </div>
            <h2>{previewProduct.title}</h2>
            <p className="mt-2 text-sm">{productMeta(previewProduct).overview || previewProduct.description}</p>
            {productMeta(previewProduct).included && (
              <div className="mt-3 rounded-lg bg-[#faf8fd] p-3 text-xs text-[#4b3a5a]">
                <b>Scope &amp; What You Receive:</b> {productMeta(previewProduct).included}
              </div>
            )}
            <div className="mt-4">
              <b className="text-xs uppercase tracking-wider text-[#6b7080]">Public Sample Preview</b>
              {productMeta(previewProduct).sample &&
              typeof productMeta(previewProduct).sample === "object" &&
              Object.keys(productMeta(previewProduct).sample).length > 0 ? (
                <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border border-[#e7e0f0] bg-[#fbfaf7] p-3 text-xs text-[#20283a]">
                  {JSON.stringify(productMeta(previewProduct).sample, null, 2)}
                </pre>
              ) : (
                <p className="mt-2 text-xs text-[#6b7080]">
                  The full verified deliverable is strictly protected and unlocked in your Customer Dashboard only after
                  confirmed payment.
                </p>
              )}
            </div>
            <div className="modal-price">
              {previewProduct.pricing_method === "quote"
                ? "Quotation required"
                : formatMoney(previewProduct.price, (previewProduct.currency || "USD").toUpperCase())}
              <small>
                {purchaseTypeLabel(previewProduct)} · {accessPermissionLabel(previewProduct.delivery_format)}
              </small>
            </div>
            <div className="modal-actions">
              {ownedProductIds.has(previewProduct.id) ? (
                <Link
                  className="btn btn-primary"
                  to={`/dashboard?tab=my-information&open=${encodeURIComponent(previewProduct.id)}`}
                >
                  Open in Customer Dashboard
                </Link>
              ) : previewProduct.pricing_method === "quote" ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const title = previewProduct.title;
                    setPreviewProduct(null);
                    openServiceRequestWithTopic(title, "direct");
                  }}
                >
                  Request Quotation
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const chosen = previewProduct;
                    setPreviewProduct(null);
                    setConfirmProduct(chosen);
                  }}
                >
                  Select &amp; Purchase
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
              {previewRecord.sector_name} ·{" "}
              {recordTypeLabels[previewRecord.record_type] || niceLabel(previewRecord.record_type)}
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
                  Detailed internal records and verified dossiers are available through approved commercial products or
                  commissioned Service Requests.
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
                  openServiceRequestWithTopic(t, "direct");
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
    </AppShellFrame>
  );
}
