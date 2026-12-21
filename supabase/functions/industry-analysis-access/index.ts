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

const PUBLIC_COLS =
  "id,slug,title,industry_name,sector_id,subsector,report_type,geography,country,executive_summary,is_premium,linked_product_id,preview_highlights,author_name,sources_summary,publication_status,last_verified_at,published_at,updated_at";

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
    const action = String(body.action || "list_reports");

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

    if (action === "list_reports") {
      const { data: reports, error } = await admin
        .from("industry_analysis_reports")
        .select(PUBLIC_COLS)
        .eq("publication_status", "published")
        .order("published_at", { ascending: false })
        .limit(200);

      if (error) return json({ error: error.message }, 400);

      const { data: products } = await admin
        .from("information_products")
        .select(
          "id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,last_verified_at,published_at,updated_at,product_status",
        )
        .eq("product_status", "published")
        .in("product_type", ["industry_analysis", "sector_report", "report", "market_brief"]);

      return json({
        reports: (reports || []).map((r: any) => ({
          ...r,
          unlocked: !r.is_premium || (r.linked_product_id && ownedProductIds.includes(String(r.linked_product_id))),
        })),
        products: products || [],
        owned_product_ids: ownedProductIds,
      });
    }

    if (action === "get_report") {
      const reportId = String(body.report_id || "").trim();
      const slug = String(body.slug || "").trim();
      if (!reportId && !slug) return json({ error: "Report identifier required." }, 400);

      let q = admin
        .from("industry_analysis_reports")
        .select("*")
        .eq("publication_status", "published");
      if (reportId) q = q.eq("id", reportId);
      else q = q.eq("slug", slug);

      const { data: report, error } = await q.maybeSingle();
      if (error || !report) return json({ error: "Published report not found." }, 404);

      const entitled =
        !report.is_premium ||
        Boolean(report.linked_product_id && ownedProductIds.includes(String(report.linked_product_id)));

      let linkedProduct: any = null;
      if (report.linked_product_id) {
        const { data: prod } = await admin
          .from("information_products")
          .select(
            "id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,preview_content,last_verified_at,published_at,updated_at,product_status",
          )
          .eq("id", report.linked_product_id)
          .maybeSingle();
        linkedProduct = prod || null;
      }

      return json({
        entitled,
        owned_product_ids: ownedProductIds,
        linked_product: linkedProduct,
        report: {
          id: report.id,
          slug: report.slug,
          title: report.title,
          industry_name: report.industry_name,
          sector_id: report.sector_id,
          subsector: report.subsector,
          report_type: report.report_type,
          geography: report.geography,
          country: report.country,
          executive_summary: report.executive_summary,
          is_premium: report.is_premium,
          linked_product_id: report.linked_product_id,
          preview_highlights: report.preview_highlights,
          author_name: report.author_name,
          sources_summary: report.sources_summary,
          publication_status: report.publication_status,
          last_verified_at: report.last_verified_at,
          published_at: report.published_at,
          updated_at: report.updated_at,
          info_gathering_notes: entitled ? report.info_gathering_notes : null,
          competitive_landscape: entitled ? report.competitive_landscape : null,
          competitors: entitled ? report.competitors : null,
          opportunities: entitled ? report.opportunities : null,
          opportunity_gaps: entitled ? report.opportunity_gaps : null,
          technology_solutions: entitled ? report.technology_solutions : null,
          recommendations: entitled ? report.recommendations : null,
          full_report_markdown: entitled ? report.full_report_markdown : null,
        },
      });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Industry Analysis request failed." }, 500);
  }
});
