import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  ClipboardList,
  Factory,
  Filter,
  Globe2,
  Layers,
  MapPin,
  Package,
  Search,
  ShoppingCart,
  Sprout,
  Truck,
  X,
} from "lucide-react";
import {
  MATCH_ROLE_OPTIONS,
  MATERIAL_CATEGORIES,
  niceLabel,
  recordTypeLabels,
  type DirectoryRecord,
  type MaterialMatchMode,
  type Sector,
} from "./types";

type NormalizedTradeEntity = DirectoryRecord & {
  role: string;
  materialCategory: string;
  materialTags: string[];
  capacity: string;
  moq: string;
  certificationList: string[];
  direction: string;
};

type MatchPair = {
  key: string;
  left: NormalizedTradeEntity;
  right: NormalizedTradeEntity;
  sharedMaterials: string[];
  sameCategory: boolean;
  sameSector: boolean;
  sameCountry: boolean;
  score: number;
};

function normalizeMaterials(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeRecord(r: DirectoryRecord): NormalizedTradeEntity {
  const pub = (r.public_content && typeof r.public_content === "object" ? r.public_content : {}) as Record<string, any>;
  const matCategory = String(
    r.material_category || pub.material_category || r.product_category || pub.product_category || "",
  ).trim();
  const matTags = Array.from(
    new Set([
      ...normalizeMaterials(r.materials),
      ...normalizeMaterials(pub.materials),
      ...normalizeMaterials(pub.material_tags),
    ]),
  );
  const certs = Array.from(
    new Set([...normalizeMaterials(r.certifications), ...normalizeMaterials(pub.certifications)]),
  );
  const role = String(r.record_type || "business_profile").toLowerCase();
  return {
    ...r,
    role,
    materialCategory: matCategory,
    materialTags: matTags,
    capacity: String(r.capacity_note || pub.capacity_note || pub.capacity || "").trim(),
    moq: String(r.moq_note || pub.moq_note || pub.moq || "").trim(),
    certificationList: certs,
    direction: String(r.supply_direction || pub.supply_direction || "").trim(),
  };
}

const MATCH_MODES: Array<{
  id: MaterialMatchMode;
  label: string;
  desc: string;
  leftRoles: string[];
  rightRoles: string[];
  leftLabel: string;
  rightLabel: string;
}> = [
  {
    id: "all",
    label: "All Trade Entities",
    desc: "Filter suppliers, manufacturers, producers, exporters, importers & buyers",
    leftRoles: [],
    rightRoles: [],
    leftLabel: "",
    rightLabel: "",
  },
  {
    id: "supplier_manufacturer",
    label: "Supplier ↔ Manufacturer",
    desc: "Match raw-material & input suppliers with manufacturers",
    leftRoles: ["supplier"],
    rightRoles: ["manufacturer"],
    leftLabel: "Supplier",
    rightLabel: "Manufacturer",
  },
  {
    id: "supplier_producer",
    label: "Supplier ↔ Producer",
    desc: "Match equipment/input suppliers with producers & processors",
    leftRoles: ["supplier"],
    rightRoles: ["producer"],
    leftLabel: "Supplier",
    rightLabel: "Producer",
  },
  {
    id: "producer_buyer",
    label: "Producer ↔ Buyer",
    desc: "Match producers & manufacturers with commercial buyers & importers",
    leftRoles: ["producer", "manufacturer"],
    rightRoles: ["buyer", "importer", "exporter"],
    leftLabel: "Producer",
    rightLabel: "Buyer",
  },
];

function roleIcon(role: string) {
  if (role === "supplier") return Truck;
  if (role === "manufacturer") return Factory;
  if (role === "producer") return Sprout;
  if (role === "buyer" || role === "importer") return ShoppingCart;
  return Building2;
}

export function MaterialMatchView({
  records,
  sectors,
  onOpenServiceRequest,
}: {
  records: DirectoryRecord[];
  sectors: Sector[];
  onOpenServiceRequest: (topic?: string) => void;
}) {
  const [matchMode, setMatchMode] = useState<MaterialMatchMode>("all");
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set());
  const [materialCategory, setMaterialCategory] = useState<string>("all");
  const [specificMaterial, setSpecificMaterial] = useState<string>("all");
  const [sectorFilter, setSectorFilter] = useState<string>("all");
  const [countryFilter, setCountryFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [focusedEntityId, setFocusedEntityId] = useState<string | null>(null);

  const tradeEntities = useMemo(() => {
    const tradeRoles = new Set(["supplier", "manufacturer", "producer", "exporter", "importer", "buyer"]);
    return records
      .map(normalizeRecord)
      .filter((r) => tradeRoles.has(r.role) || r.materialCategory || r.materialTags.length > 0);
  }, [records]);

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of tradeEntities) {
      counts[r.role] = (counts[r.role] || 0) + 1;
    }
    return counts;
  }, [tradeEntities]);

  const allMaterialCategories = useMemo(() => {
    const set = new Set<string>(MATERIAL_CATEGORIES as readonly string[]);
    tradeEntities.forEach((e) => {
      if (e.materialCategory) set.add(e.materialCategory);
    });
    return Array.from(set).sort();
  }, [tradeEntities]);

  const allSpecificMaterials = useMemo(() => {
    const set = new Set<string>();
    tradeEntities.forEach((e) => {
      if (materialCategory !== "all" && e.materialCategory !== materialCategory) return;
      e.materialTags.forEach((t) => set.add(t));
    });
    return Array.from(set).sort();
  }, [tradeEntities, materialCategory]);

  const allCountries = useMemo(() => {
    const set = new Set<string>();
    tradeEntities.forEach((e) => {
      if (e.country) set.add(e.country);
    });
    return Array.from(set).sort();
  }, [tradeEntities]);

  const matchesBaseFilters = (e: NormalizedTradeEntity) => {
    if (materialCategory !== "all" && e.materialCategory.toLowerCase() !== materialCategory.toLowerCase()) {
      return false;
    }
    if (
      specificMaterial !== "all" &&
      !e.materialTags.some((t) => t.toLowerCase() === specificMaterial.toLowerCase())
    ) {
      return false;
    }
    if (sectorFilter !== "all" && e.sector_id !== sectorFilter) return false;
    if (countryFilter.trim()) {
      const c = countryFilter.trim().toLowerCase();
      if (![e.country, e.geography].filter(Boolean).join(" ").toLowerCase().includes(c)) return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        e.title,
        e.summary,
        e.role,
        e.sector_name,
        e.materialCategory,
        e.country,
        e.geography,
        e.capacity,
        e.moq,
        ...e.materialTags,
        ...e.certificationList,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredEntities = useMemo(() => {
    return tradeEntities.filter((e) => {
      if (selectedRoles.size > 0 && !selectedRoles.has(e.role)) return false;
      const modeObj = MATCH_MODES.find((m) => m.id === matchMode);
      if (modeObj && modeObj.id !== "all") {
        const allowed = new Set([...modeObj.leftRoles, ...modeObj.rightRoles]);
        if (!allowed.has(e.role)) return false;
      }
      return matchesBaseFilters(e);
    });
  }, [tradeEntities, selectedRoles, matchMode, materialCategory, specificMaterial, sectorFilter, countryFilter, search]);

  const matchedPairs = useMemo<MatchPair[]>(() => {
    const modeObj = MATCH_MODES.find((m) => m.id === matchMode);
    if (!modeObj || modeObj.id === "all") return [];

    const leftList = tradeEntities.filter((e) => modeObj.leftRoles.includes(e.role) && matchesBaseFilters(e));
    const rightList = tradeEntities.filter((e) => modeObj.rightRoles.includes(e.role) && matchesBaseFilters(e));

    const pairs: MatchPair[] = [];
    for (const left of leftList) {
      for (const right of rightList) {
        if (left.id === right.id) continue;
        const leftMats = new Map(left.materialTags.map((t) => [t.toLowerCase(), t]));
        const sharedMaterials: string[] = [];
        for (const rt of right.materialTags) {
          const hit = leftMats.get(rt.toLowerCase());
          if (hit) sharedMaterials.push(hit);
        }
        const sameCategory =
          Boolean(left.materialCategory && right.materialCategory) &&
          left.materialCategory.toLowerCase() === right.materialCategory.toLowerCase();
        const sameSector = Boolean(left.sector_id && right.sector_id && left.sector_id === right.sector_id);
        const sameCountry =
          Boolean(left.country && right.country) && left.country!.toLowerCase() === right.country!.toLowerCase();

        const score =
          (sharedMaterials.length > 0 ? 50 + Math.min(sharedMaterials.length * 10, 30) : 0) +
          (sameCategory ? 25 : 0) +
          (sameSector ? 15 : 0) +
          (sameCountry ? 10 : 0);

        if (score >= 25 || (focusedEntityId && (left.id === focusedEntityId || right.id === focusedEntityId))) {
          pairs.push({
            key: `${left.id}::${right.id}`,
            left,
            right,
            sharedMaterials,
            sameCategory,
            sameSector,
            sameCountry,
            score,
          });
        }
      }
    }

    const filtered = focusedEntityId
      ? pairs.filter((p) => p.left.id === focusedEntityId || p.right.id === focusedEntityId)
      : pairs;
    return filtered.sort((a, b) => b.score - a.score).slice(0, 60);
  }, [tradeEntities, matchMode, materialCategory, specificMaterial, sectorFilter, countryFilter, search, focusedEntityId]);

  const focusedEntity = useMemo(
    () => (focusedEntityId ? tradeEntities.find((e) => e.id === focusedEntityId) || null : null),
    [focusedEntityId, tradeEntities],
  );

  const focusedCounterparties = useMemo(() => {
    if (!focusedEntity || matchMode !== "all") return [];
    const targetRoles =
      focusedEntity.role === "supplier"
        ? ["manufacturer", "producer", "buyer", "importer"]
        : focusedEntity.role === "manufacturer"
          ? ["supplier", "buyer", "importer", "exporter"]
          : focusedEntity.role === "producer"
            ? ["supplier", "buyer", "exporter", "importer"]
            : ["producer", "manufacturer", "supplier", "exporter"];

    return tradeEntities
      .filter((e) => e.id !== focusedEntity.id && targetRoles.includes(e.role))
      .map((other) => {
        const leftMats = new Map(focusedEntity.materialTags.map((t) => [t.toLowerCase(), t]));
        const sharedMaterials = other.materialTags.filter((t) => leftMats.has(t.toLowerCase()));
        const sameCategory =
          Boolean(focusedEntity.materialCategory && other.materialCategory) &&
          focusedEntity.materialCategory.toLowerCase() === other.materialCategory.toLowerCase();
        const sameSector = focusedEntity.sector_id === other.sector_id;
        const score = (sharedMaterials.length ? 50 : 0) + (sameCategory ? 25 : 0) + (sameSector ? 15 : 0);
        return { entity: other, sharedMaterials, sameCategory, sameSector, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [focusedEntity, matchMode, tradeEntities]);

  function toggleRole(roleId: string) {
    setSelectedRoles((prev) => {
      const next = new Set(prev);
      if (next.has(roleId)) next.delete(roleId);
      else next.add(roleId);
      return next;
    });
  }

  function resetAll() {
    setMatchMode("all");
    setSelectedRoles(new Set());
    setMaterialCategory("all");
    setSpecificMaterial("all");
    setSectorFilter("all");
    setCountryFilter("");
    setSearch("");
    setFocusedEntityId(null);
  }

  const activeModeObj = MATCH_MODES.find((m) => m.id === matchMode)!;

  return (
    <div className="container py-8 space-y-6">
      {/* Header & Match Mode Switcher */}
      <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="eyebrow">TRADE &amp; MATERIAL MATCHMAKING</div>
            <h1 className="mt-1.5 text-2xl font-bold text-[#241638] sm:text-3xl">
              Supplier, Manufacturer, Producer &amp; Buyer Match
            </h1>
            <p className="mt-1.5 text-sm text-[#5c6270]">
              Filter verified suppliers, manufacturers, producers, exporters, importers, and buyers across all materials
              — and pair compatible counterparties instantly.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => onOpenServiceRequest("Custom Supplier / Manufacturer / Producer Match")}
          >
            <ClipboardList size={14} /> Request Custom Match
          </button>
        </div>

        {/* 4 Match Mode Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MATCH_MODES.map((mode) => {
            const active = matchMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setMatchMode(mode.id);
                  setFocusedEntityId(null);
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#5935a8] bg-[#f5f1fc] shadow-sm"
                    : "border-[#e7e0f0] bg-[#faf8fd] hover:border-[#cbb8f5]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${active ? "text-[#5935a8]" : "text-[#241638]"}`}>
                    {mode.label}
                  </span>
                  {mode.id !== "all" && (
                    <ArrowLeftRight size={14} className={active ? "text-[#5935a8]" : "text-[#6b7080]"} />
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#5c6270]">{mode.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Role Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#f0ebf6] pt-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#382052] mr-1">
            <Filter size={13} /> Role:
          </span>
          {MATCH_ROLE_OPTIONS.map((role) => {
            const active = selectedRoles.has(role.id);
            const count = roleCounts[role.id] || 0;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => toggleRole(role.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-[#241638] text-white"
                    : "border border-[#e2d9ee] bg-white text-[#382052] hover:bg-[#f5f1fc]"
                }`}
              >
                {role.label}
                <span className={`text-[10px] ${active ? "text-[#c9b8ff]" : "text-[#6b7080]"}`}>({count})</span>
              </button>
            );
          })}
          {(selectedRoles.size > 0 ||
            materialCategory !== "all" ||
            specificMaterial !== "all" ||
            sectorFilter !== "all" ||
            countryFilter ||
            search ||
            matchMode !== "all" ||
            focusedEntityId) && (
            <button
              type="button"
              onClick={resetAll}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline"
            >
              <X size={13} /> Reset all filters
            </button>
          )}
        </div>

        {/* Material, Industry & Geography Filters */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative flex items-center lg:col-span-1">
            <Search size={14} className="absolute left-3 text-[#6b7080]" />
            <input
              aria-label="Search entities or materials"
              className="h-9 w-full rounded-lg border border-[#d6d8e0] bg-[#faf8fd] pl-8 pr-3 text-xs"
              placeholder="Search material, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <select
            aria-label="Material category"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            value={materialCategory}
            onChange={(e) => {
              setMaterialCategory(e.target.value);
              setSpecificMaterial("all");
            }}
          >
            <option value="all">All Material Categories</option>
            {allMaterialCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Specific material"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            value={specificMaterial}
            onChange={(e) => setSpecificMaterial(e.target.value)}
          >
            <option value="all">All Materials ({allSpecificMaterials.length})</option>
            {allSpecificMaterials.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Industry sector"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
          >
            <option value="all">All Industries</option>
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            list="trade-match-countries"
            aria-label="Filter by country"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            placeholder="Country / region..."
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
          />
          <datalist id="trade-match-countries">
            {allCountries.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </section>

      {/* Focused Entity Counterparty Drawer (when clicking "Find Matches" in All Entities view) */}
      {focusedEntity && matchMode === "all" && (
        <section className="rounded-2xl border border-[#cbb8f5] bg-[#f5f1fc] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="eyebrow">COUNTERPARTY MATCHES FOR</div>
              <h2 className="text-base font-bold text-[#241638]">
                {focusedEntity.title} ({recordTypeLabels[focusedEntity.role] || niceLabel(focusedEntity.role)})
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setFocusedEntityId(null)}
            >
              <X size={13} /> Clear Selection
            </button>
          </div>

          {focusedCounterparties.length ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {focusedCounterparties.map(({ entity, sharedMaterials, sameCategory, sameSector }) => (
                <div key={entity.id} className="rounded-xl border border-[#e2d9ee] bg-white p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow">{recordTypeLabels[entity.role] || niceLabel(entity.role)}</span>
                    <span className="text-[10px] font-semibold text-[#166d46]">
                      {sharedMaterials.length
                        ? `Material: ${sharedMaterials.slice(0, 2).join(", ")}`
                        : sameCategory
                          ? "Same Material Category"
                          : sameSector
                            ? "Same Industry"
                            : "Compatible"}
                    </span>
                  </div>
                  <b className="block text-sm text-[#241638]">{entity.title}</b>
                  <span className="block text-[11px] text-[#6b7080]">
                    {[entity.country, entity.geography].filter(Boolean).join(" · ") || entity.sector_name}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-small mt-1"
                    onClick={() =>
                      onOpenServiceRequest(
                        `Match Intro: ${focusedEntity.title} ↔ ${entity.title}${
                          sharedMaterials.length ? ` (${sharedMaterials.join(", ")})` : ""
                        }`,
                      )
                    }
                  >
                    Request Introduction
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#4b3a5a]">
              No published counterparties currently overlap on the exact materials or sector. Submit a custom Service
              Request and our desk will source verified matches directly.
            </p>
          )}
        </section>
      )}

      {/* Match Mode Pair Results */}
      {matchMode !== "all" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#241638]">
              {activeModeObj.label} Matches ({matchedPairs.length})
            </h2>
            <span className="text-xs text-[#6b7080]">
              Ranked by exact material overlap, material category, industry, and geography
            </span>
          </div>

          {matchedPairs.length ? (
            <div className="space-y-3">
              {matchedPairs.map((pair) => (
                <div
                  key={pair.key}
                  className="grid gap-3 rounded-2xl border border-[#e7e0f0] bg-white p-4 shadow-sm lg:grid-cols-[1fr_auto_1fr] lg:items-center"
                >
                  <EntityMiniCard entity={pair.left} />
                  <div className="flex flex-col items-center justify-center gap-1.5 px-2 text-center">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#eee8fb] text-[#5935a8]">
                      <ArrowLeftRight size={15} />
                    </span>
                    {pair.sharedMaterials.length > 0 ? (
                      <span className="rounded-full bg-[#e9f8f1] px-2.5 py-0.5 text-[10px] font-semibold text-[#166d46]">
                        {pair.sharedMaterials.slice(0, 2).join(", ")}
                      </span>
                    ) : pair.sameCategory ? (
                      <span className="rounded-full bg-[#f5f1fc] px-2.5 py-0.5 text-[10px] font-semibold text-[#5935a8]">
                        Category Match
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#faf8fd] px-2.5 py-0.5 text-[10px] font-medium text-[#6b7080]">
                        Sector Match
                      </span>
                    )}
                    <span className="text-[10px] text-[#6b7080]">
                      {pair.sameCountry ? "Domestic" : "Cross-Border"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-small mt-1"
                      onClick={() =>
                        onOpenServiceRequest(
                          `${activeModeObj.label}: ${pair.left.title} ↔ ${pair.right.title}${
                            pair.sharedMaterials.length ? ` (${pair.sharedMaterials.join(", ")})` : ""
                          }`,
                        )
                      }
                    >
                      Request Match
                    </button>
                  </div>
                  <EntityMiniCard entity={pair.right} />
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <ArrowLeftRight size={24} />
              <p>
                No automatic <b>{activeModeObj.label}</b> pairs match the current material filters yet. Try broadening
                your material filter, browsing individual entities below, or submitting a Custom Match request.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-small mt-2"
                onClick={() =>
                  onOpenServiceRequest(
                    `Custom ${activeModeObj.label} Sourcing${materialCategory !== "all" ? ` — ${materialCategory}` : ""}`,
                  )
                }
              >
                Request Custom {activeModeObj.label} Match
              </button>
            </div>
          )}
        </section>
      )}

      {/* Filtered Directory Entities Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#241638]">
            Verified Entities Across Materials ({filteredEntities.length})
          </h2>
          <span className="text-xs text-[#6b7080]">
            Showing verified &amp; published suppliers, manufacturers, producers, exporters, importers &amp; buyers
          </span>
        </div>

        {filteredEntities.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredEntities.map((e) => {
              const Icon = roleIcon(e.role);
              return (
                <article
                  key={e.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#e7e0f0] bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eee8fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                        <Icon size={12} /> {recordTypeLabels[e.role] || niceLabel(e.role)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166d46]">
                        <BadgeCheck size={13} /> Verified
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-bold text-[#241638]">{e.title}</h3>
                    {e.summary && <p className="mt-1 text-xs leading-relaxed text-[#5c6270]">{e.summary}</p>}

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#4b3a5a]">
                      <span className="inline-flex items-center gap-1">
                        <Globe2 size={12} className="text-[#7650c8]" /> {e.sector_name}
                      </span>
                      {(e.country || e.geography) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-[#7650c8]" />
                          {[e.geography, e.country].filter(Boolean).join(", ")}
                        </span>
                      )}
                      {e.materialCategory && (
                        <span className="inline-flex items-center gap-1">
                          <Layers size={12} className="text-[#7650c8]" /> {e.materialCategory}
                        </span>
                      )}
                    </div>

                    {e.materialTags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {e.materialTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-md border border-[#e2d9ee] bg-[#faf8fd] px-2 py-0.5 text-[10px] font-medium text-[#382052]"
                          >
                            <Package size={10} /> {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {(e.capacity || e.moq || e.certificationList.length > 0) && (
                      <div className="mt-3 rounded-lg bg-[#faf8fd] p-2.5 text-[11px] text-[#4b3a5a] space-y-0.5">
                        {e.capacity && (
                          <div>
                            <b>Capacity:</b> {e.capacity}
                          </div>
                        )}
                        {e.moq && (
                          <div>
                            <b>MOQ / Order Volume:</b> {e.moq}
                          </div>
                        )}
                        {e.certificationList.length > 0 && (
                          <div>
                            <b>Certifications:</b> {e.certificationList.join(", ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebf6] pt-3">
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        setFocusedEntityId(e.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <ArrowLeftRight size={13} /> Find Matches
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() =>
                        onOpenServiceRequest(
                          `Verify / Connect: ${e.title} (${recordTypeLabels[e.role] || niceLabel(e.role)})`,
                        )
                      }
                    >
                      Request Introduction
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state large">
            <Package size={28} />
            <h2>No trade entities match your filters</h2>
            <p>
              Verified suppliers, manufacturers, producers, exporters, importers, and buyers added in System Manager
              appear here across all materials.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-small mt-3"
              onClick={() =>
                onOpenServiceRequest(
                  `Source Match: ${materialCategory !== "all" ? materialCategory : "Suppliers / Manufacturers / Producers"}`,
                )
              }
            >
              Submit Custom Sourcing Request
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function EntityMiniCard({ entity }: { entity: NormalizedTradeEntity }) {
  const Icon = roleIcon(entity.role);
  return (
    <div className="rounded-xl border border-[#f0ebf6] bg-[#faf8fd] p-3.5 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#5935a8]">
          <Icon size={12} /> {recordTypeLabels[entity.role] || niceLabel(entity.role)}
        </span>
        {entity.country && <span className="text-[10px] text-[#6b7080]">{entity.country}</span>}
      </div>
      <div className="text-sm font-bold text-[#241638]">{entity.title}</div>
      {entity.materialCategory && <div className="text-[11px] text-[#4b3a5a]">{entity.materialCategory}</div>}
      {entity.materialTags.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-1">
          {entity.materialTags.slice(0, 4).map((t) => (
            <span key={t} className="rounded bg-white border border-[#e2d9ee] px-1.5 py-0.5 text-[10px] text-[#382052]">
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
