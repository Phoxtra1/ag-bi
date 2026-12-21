import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { AiFeatureError, generateJsonText } from "../_shared/ai-json.ts";

const cors = { ...corsHeaders, "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const BodySchema = z.object({
  category: z.string().trim().max(100).optional().default(""),
  request_type: z.string().trim().max(160).optional().default("not specified"),
  request_summary: z.string().trim().max(200).optional().default("not supplied"),
  request_details: z.string().trim().min(20).max(8000),
});

const briefSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "objective", "scope", "information_needed", "assumptions_or_gaps", "next_steps"],
  properties: {
    title: { type: "string" },
    objective: { type: "string" },
    scope: { type: "string" },
    information_needed: { type: "string" },
    assumptions_or_gaps: { type: "string" },
    next_steps: {
      type: "array",
      minItems: 3,
      maxItems: 5,
      items: { type: "string" },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Sign in to prepare a request brief." }, 401);

    const client = createClient(url, anon, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return json({ error: "Your session is invalid." }, 401);

    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return json({ error: "Describe the support you need in at least 20 characters.", fields: parsed.error.flatten().fieldErrors }, 400);
    }
    const input = parsed.data;
    const instructions = "You are an information-service intake analyst. Create a concise, practical service-intake brief from the customer's request. Do not perform the research itself and do not invent facts. Use neutral language, distinguish customer-provided facts from unknowns, and make next steps actionable. Never expose chain of thought.";
    const prompt = `Return JSON only. Service area: ${input.category}. Request type: ${input.request_type}. Short description: ${input.request_summary}. Customer description: ${input.request_details}`;
    const raw = await generateJsonText({
      instructions,
      input: prompt,
      schemaName: "service_intake_brief",
      schema: briefSchema,
      runId: crypto.randomUUID(),
      feature: "infoservice_brief",
    });

    let brief: { objective?: string; next_steps?: unknown };
    try {
      brief = JSON.parse(raw);
    } catch {
      return json({ error: "Lovable AI returned an unreadable brief. Please try again." }, 502);
    }
    if (!brief?.objective || !Array.isArray(brief.next_steps)) {
      return json({ error: "Lovable AI returned an incomplete brief. Please try again." }, 502);
    }
    return json(brief);
  } catch (error) {
    if (error instanceof AiFeatureError) return json({ error: error.message }, error.status);
    return json({ error: "Could not prepare the request brief. Please try again." }, 500);
  }
});
