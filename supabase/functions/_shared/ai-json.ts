import type {} from "./ai-gateway/models.d.ts";
import { GatewayError, streamResponse } from "npm:@lovable.dev/ai-gateway";

export class AiFeatureError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "AiFeatureError";
    this.status = status;
  }
}

type JsonRequest = {
  instructions: string;
  input: string;
  schemaName: string;
  schema: Record<string, unknown>;
  runId: string;
  feature: string;
};

function gatewayFailure(error: GatewayError) {
  if (error.code === "rate_limited") {
    return new AiFeatureError("Lovable AI is busy right now. Please wait a moment and try again.", 429);
  }
  if (error.code === "payment_required") {
    return new AiFeatureError("Lovable AI usage needs attention before this feature can continue.", 402);
  }
  if (["configuration_error", "authentication_error", "permission_denied"].includes(error.code)) {
    return new AiFeatureError("Lovable AI is not available in this workspace yet.", 503);
  }
  return new AiFeatureError("Lovable AI could not complete this request. Please try again.", 502);
}

/** Generate structured JSON while consuming the model stream to completion on the server. */
export async function generateJsonText(request: JsonRequest): Promise<string> {
  let text = "";
  let refusal = "";

  try {
    const stream = await streamResponse(
      {
        model: "openai/gpt-6-astra",
        instructions: request.instructions,
        input: [{ role: "user", content: request.input }],
        text: {
          format: {
            type: "json_schema",
            name: request.schemaName,
            schema: request.schema,
            strict: true,
          },
        },
      },
      {
        runId: request.runId,
        metadata: { feature: request.feature },
      },
    );

    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.refusal.delta") refusal += event.delta;
      if (["response.failed", "response.incomplete", "response.error"].includes(event.type)) {
        throw new AiFeatureError("Lovable AI could not complete this request. Please try again.");
      }
    }
  } catch (error) {
    if (error instanceof AiFeatureError) throw error;
    if (error instanceof GatewayError) throw gatewayFailure(error);
    throw error;
  }

  if (refusal.trim()) {
    throw new AiFeatureError("Lovable AI could not prepare this request from the information supplied.", 422);
  }
  if (!text.trim()) throw new AiFeatureError("Lovable AI returned an empty response. Please try again.");
  return text;
}
