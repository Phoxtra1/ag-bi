import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RELATION_TYPES = [
  "supplier_of", "customer_of", "competitor_of", "subsidiary_of", "parent_of",
  "distributor_for", "manufacturer_of", "imports", "exports", "located_in",
  "operates_in", "partners_with", "associated_with",
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!url || !serviceKey) return json({ error: "Intelligence mapping backend is not configured." }, 503);
  if (!apiKey) return json({ error: "GEMINI_API_KEY is not configured for AI-assisted relationship mapping." }, 503);
  if (req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return json({ error: "This mapping worker can only be called by the privileged System Manager backend." }, 401);
  }

  try {
    const { entity_id } = await req.json();
    if (typeof entity_id !== "string" || !entity_id) return json({ error: "An entity ID is required." }, 400);

    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: entity, error: entityError } = await db
      .from("intelligence_entities")
      .select("id,entity_type,display_name,normalized_name,registration_number,website_url,country,region,city,sector_id,attributes")
      .eq("id", entity_id).single();
    if (entityError || !entity) return json({ error: "Entity not found." }, 404);

    let candidatesQuery = db.from("intelligence_entities")
      .select("id,entity_type,display_name,normalized_name,registration_number,website_url,country,region,city,sector_id,attributes")
      .eq("entity_status", "active").neq("id", entity_id).limit(40);
    if (entity.sector_id) candidatesQuery = candidatesQuery.eq("sector_id", entity.sector_id);
    const { data: candidates, error: candidatesError } = await candidatesQuery;
    if (candidatesError) return json({ error: candidatesError.message }, 400);
    if (!candidates?.length) return json({ created: 0, message: "No comparable entities are available." });

    const ids = [entity_id, ...candidates.map((item) => item.id)];
    const { data: evidence, error: evidenceError } = await db
      .from("intelligence_record_evidence")
      .select("id,entity_id,claim_text,excerpt,evidence_url,source_reference,stance,evidence_status,source_id")
      .in("entity_id", ids)
      .eq("evidence_status", "accepted")
      .limit(160);
    if (evidenceError) return json({ error: evidenceError.message }, 400);
    const sourceIds = [...new Set((evidence || []).map((item) => item.source_id).filter(Boolean))];
    const { data: approvedSources, error: sourceError } = sourceIds.length
      ? await db.from("intelligence_sources").select("id").in("id", sourceIds).eq("is_active", true).eq("access_status", "approved")
      : { data: [], error: null };
    if (sourceError) return json({ error: sourceError.message }, 400);
    const approvedSourceIds = new Set((approvedSources || []).map((item) => item.id));
    const approvedEvidence = (evidence || []).filter((item) => item.source_id && approvedSourceIds.has(item.source_id));
    const targetEvidence = approvedEvidence.filter((item) => item.entity_id === entity_id);
    if (!targetEvidence.length) {
      return json({ created: 0, message: "Add and accept source-backed evidence for this entity before mapping relationships." });
    }

    const allowedEvidenceIds = new Set(approvedEvidence.map((item) => item.id));
    const prompt = `You are assisting a business-intelligence analyst. Identify only plausible, evidence-supported relationships between the focal entity and the candidate entities.

Rules:
- Use ONLY the supplied entity fields and ACCEPTED evidence. Do not use outside knowledge or invent facts.
- A relationship is a SUGGESTION only, never a verified fact.
- Return only relationships supported by at least one exact evidence_id in the supplied evidence.
- Prefer no suggestion over a weak or speculative relationship.
- Do not infer supplier/customer/competitor status from sector similarity alone.
- Keep rationale concise and explain which supplied evidence supports the proposed relationship.
- Use only these relationship_type values: ${RELATION_TYPES.join(", ")}.
- Return strict JSON: {"suggestions":[{"from_entity_id":"...","to_entity_id":"...","relationship_type":"...","confidence":0.0,"evidence_id":"...","rationale":"..."}]}.
- confidence must be between 0 and 1. Do not return any additional keys.

FOCAL ENTITY:
${JSON.stringify(entity)}

CANDIDATE ENTITIES:
${JSON.stringify(candidates)}

ACCEPTED EVIDENCE:
${JSON.stringify(approvedEvidence)}`;

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    });
    const aiResult = await response.json().catch(() => ({}));
    if (!response.ok) return json({ error: aiResult?.error?.message || "The AI relationship service failed." }, 502);
    const raw = aiResult?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("") || "";
    let parsed: any;
    try { parsed = JSON.parse(raw); }
    catch { return json({ error: "The AI service returned invalid structured output." }, 502); }

    const suggestions = Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];
    const valid = suggestions.filter((item: any) =>
      ids.includes(item?.from_entity_id) &&
      ids.includes(item?.to_entity_id) &&
      item.from_entity_id !== item.to_entity_id &&
      (item.from_entity_id === entity_id || item.to_entity_id === entity_id) &&
      approvedEvidence.some((entry) => entry.entity_id === item.from_entity_id) &&
      approvedEvidence.some((entry) => entry.entity_id === item.to_entity_id) &&
      RELATION_TYPES.includes(item.relationship_type) &&
      allowedEvidenceIds.has(item.evidence_id) &&
      Number.isFinite(Number(item.confidence)) &&
      Number(item.confidence) >= 0 && Number(item.confidence) <= 1 &&
      typeof item.rationale === "string" && item.rationale.trim().length > 0
    ).slice(0, 30);

    let created = 0;
    for (const item of valid) {
      const { data: existing } = await db.from("intelligence_entity_relationships")
        .select("id,relationship_status")
        .eq("from_entity_id", item.from_entity_id)
        .eq("to_entity_id", item.to_entity_id)
        .eq("relationship_type", item.relationship_type)
        .maybeSingle();
      if (existing?.relationship_status === "confirmed" || existing?.relationship_status === "rejected") continue;
      const payload = {
        from_entity_id: item.from_entity_id,
        to_entity_id: item.to_entity_id,
        relationship_type: item.relationship_type,
        relationship_status: "suggested",
        suggestion_method: "ai_assisted",
        confidence: Number(item.confidence),
        rationale: item.rationale.trim(),
        evidence_id: item.evidence_id,
        model_name: "gemini-2.5-flash",
      };
      const write = existing
        ? await db.from("intelligence_entity_relationships").update(payload).eq("id", existing.id)
        : await db.from("intelligence_entity_relationships").insert(payload);
      if (!write.error) created += 1;
    }

    return json({ created, considered: valid.length, status: "suggestions_pending_human_review" });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Relationship mapping failed." }, 500);
  }
});
