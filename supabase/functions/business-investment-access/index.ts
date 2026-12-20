import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const CONTINENTS = [
  { id: "Africa", label: "Africa", available: true, note: "Active continent" },
  { id: "Asia", label: "Asia", available: false, note: "Unavailable — Coming later" },
  { id: "Europe", label: "Europe", available: false, note: "Unavailable — Coming later" },
  { id: "North America", label: "North America", available: false, note: "Unavailable — Coming later" },
  { id: "South America", label: "South America", available: false, note: "Unavailable — Coming later" },
  { id: "Oceania", label: "Oceania", available: false, note: "Unavailable — Coming later" },
];

async function resolveUser(url: string, anon: string, authHeader: string) {
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token === anon) return null;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!url || !anon || !service) {
      return json({ error: "Backend configuration is incomplete." }, 503);
    }

    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const authHeader = req.headers.get("Authorization") || "";
    const user = await resolveUser(url, anon, authHeader);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "list_catalog");

    if (action === "list_catalog") {
      const [{ data: profiles }, { data: products }, { data: contactRows }] = await Promise.all([
        admin
          .from("business_investment_profiles")
          .select(
            "id,continent,country_code,country_name,availability_status,research_status,verification_status,publication_status,is_premium,linked_product_id,preview_data,government_agencies_public,direct_assistance_public,sources_summary,last_verified_at,published_at,updated_at",
          )
          .eq("publication_status", "published")
          .eq("verification_status", "verified")
          .order("country_name", { ascending: true }),
        admin
          .from("information_products")
          .select(
            "id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,last_verified_at,published_at,updated_at,product_status",
          )
          .eq("product_status", "published")
          .order("published_at", { ascending: false }),
        admin.from("platform_contact_settings").select("*").eq("key", "ghana_direct_assistance").limit(1),
      ]);

      let ownedProductIds: string[] = [];
      if (user?.id) {
        const { data: ents } = await admin
          .from("information_product_entitlements")
          .select("product_id,access_status,expires_at")
          .eq("user_id", user.id)
          .eq("access_status", "active");
        ownedProductIds = (ents || [])
          .filter((e: any) => !e.expires_at || new Date(e.expires_at).getTime() > Date.now())
          .map((e: any) => String(e.product_id));
      }

      const activeContinents = new Set((profiles || []).map((p: any) => p.continent));
      const continents = CONTINENTS.map((c) => ({
        ...c,
        available: c.id === "Africa" || activeContinents.has(c.id),
        note: c.id === "Africa" || activeContinents.has(c.id) ? "Active" : "Unavailable — Coming later",
      }));

      return json({
        continents,
        profiles: profiles || [],
        products: (products || []).filter((p: any) =>
          ["country_profile", "sector_report", "regulatory_update", "report", "subscription"].includes(p.product_type),
        ),
        owned_product_ids: ownedProductIds,
        ghana_contact: contactRows?.[0] || null,
      });
    }

    if (action === "get_country_profile") {
      const profileId = String(body.profile_id || "").trim();
      const countryCode = String(body.country_code || "").trim().toUpperCase();
      if (!profileId && !countryCode) {
        return json({ error: "Select a country profile." }, 400);
      }

      let query = admin
        .from("business_investment_profiles")
        .select("*")
        .eq("publication_status", "published")
        .eq("verification_status", "verified");

      if (profileId) query = query.eq("id", profileId);
      else query = query.eq("country_code", countryCode);

      const { data: profile, error: profErr } = await query.maybeSingle();
      if (profErr || !profile) {
        return json({ error: "Verified country investment profile not found." }, 404);
      }

      let entitled = !profile.is_premium;
      let ownedProductIds: string[] = [];

      if (user?.id) {
        const { data: ents } = await admin
          .from("information_product_entitlements")
          .select("product_id,access_status,expires_at")
          .eq("user_id", user.id)
          .eq("access_status", "active");
        ownedProductIds = (ents || [])
          .filter((e: any) => !e.expires_at || new Date(e.expires_at).getTime() > Date.now())
          .map((e: any) => String(e.product_id));

        if (profile.linked_product_id && ownedProductIds.includes(String(profile.linked_product_id))) {
          entitled = true;
        }
      }

      const [{ data: relatedProducts }, { data: contactRows }] = await Promise.all([
        admin
          .from("information_products")
          .select(
            "id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,last_verified_at,published_at,updated_at",
          )
          .eq("product_status", "published")
          .ilike("geography", `%${profile.country_name}%`)
          .order("published_at", { ascending: false }),
        admin.from("platform_contact_settings").select("*").eq("key", "ghana_direct_assistance").limit(1),
      ]);

      return json({
        entitled,
        owned_product_ids: ownedProductIds,
        ghana_contact: profile.country_code === "GH" ? contactRows?.[0] || null : null,
        related_products: relatedProducts || [],
        profile: {
          id: profile.id,
          continent: profile.continent,
          country_code: profile.country_code,
          country_name: profile.country_name,
          availability_status: profile.availability_status,
          research_status: profile.research_status,
          verification_status: profile.verification_status,
          publication_status: profile.publication_status,
          is_premium: profile.is_premium,
          linked_product_id: profile.linked_product_id,
          preview_data: profile.preview_data,
          government_agencies_public: profile.government_agencies_public,
          direct_assistance_public: profile.direct_assistance_public,
          sources_summary: profile.sources_summary,
          last_verified_at: profile.last_verified_at,
          published_at: profile.published_at,
          updated_at: profile.updated_at,
          full_profile_data: entitled ? profile.full_profile_data : null,
        },
      });
    }

    if (action === "submit_signal") {
      if (!user) return json({ error: "Sign in to submit a market signal." }, 401);
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim();
      if (title.length < 4 || summary.length < 15) {
        return json({ error: "Provide a clear signal title and summary (at least 15 characters)." }, 400);
      }

      const { data, error } = await admin
        .from("market_signals")
        .insert({
          title: title.slice(0, 200),
          signal_type: "voluntary_contribution",
          continent: String(body.continent || "").trim() || null,
          country: String(body.country || "").trim() || null,
          industry: String(body.industry || "").trim() || null,
          source_url: String(body.source_url || "").trim() || null,
          summary: summary.slice(0, 3000),
          origin: "voluntary_contribution",
          verification_status: "incoming",
          submitted_by: user.id,
        })
        .select("id,title,verification_status,created_at")
        .single();

      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, signal: data });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Business & Investment request failed." }, 500);
  }
});
