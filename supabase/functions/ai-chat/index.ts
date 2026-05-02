/**
 * Edge function: ai-chat
 *
 * General-purpose conversational endpoint for the AI lab. Supports three
 * modes (summarize, quiz, plan) plus a free-form general chat that can
 * also rely on Google search grounding for up-to-date answers.
 *
 * Streams the response as Server-Sent Events using the Lovable AI Gateway,
 * which is OpenAI-compatible.
 */

import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.105.1/cors";

type Mode = "general" | "summarize" | "quiz" | "plan";

interface ChatRequestBody {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  mode?: Mode;
  attachment?: {
    name: string;
    mimeType: string;
    /** Base64 encoded file payload (without data: prefix). */
    data: string;
  };
}

/** Returns the system prompt for a given mode. */
function buildSystemPrompt(mode: Mode): string {
  const base =
    "You are StudentAI, an Arabic-speaking academic assistant. Always reply in clear Modern Standard Arabic. Use markdown lists, headings and short paragraphs.";

  switch (mode) {
    case "summarize":
      return (
        base +
        " Produce a thorough study summary: a short overview, a bullet list of the main points, key terms with definitions, and a final 'Quick recap' section."
      );
    case "quiz":
      return (
        base +
        " Generate 8-12 review questions covering the material. Mix multiple choice and short answer. Provide an answer key after the questions."
      );
    case "plan":
      return (
        base +
        " Build a realistic study plan. Ask for the exam date if not provided, otherwise distribute topics across days with clear daily goals."
      );
    default:
      return base + " Answer the user clearly. If a question requires fresh facts, rely on the available search tool.";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const body = (await req.json()) as ChatRequestBody;
    const mode: Mode = body.mode ?? "general";
    const systemPrompt = buildSystemPrompt(mode);

    // Convert client messages to gateway format. If an attachment is present
    // it is attached to the latest user message as a multimodal content part
    // (Gemini supports inline_data through the OpenAI-compatible bridge).
    const messages: Array<Record<string, unknown>> = [
      { role: "system", content: systemPrompt },
    ];

    body.messages.forEach((msg, index) => {
      const isLastUser = index === body.messages.length - 1 && msg.role === "user";
      if (isLastUser && body.attachment) {
        messages.push({
          role: "user",
          content: [
            { type: "text", text: msg.content || "حلل هذا الملف من فضلك" },
            {
              type: "image_url",
              image_url: {
                url: `data:${body.attachment.mimeType};base64,${body.attachment.data}`,
              },
            },
          ],
        });
      } else {
        messages.push({ role: msg.role, content: msg.content });
      }
    });

    // Enable Google search grounding for general questions only.
    const useSearch = mode === "general";

    const upstream = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages,
          stream: true,
          ...(useSearch
            ? {
                tools: [{ type: "google_search_retrieval" }],
              }
            : {}),
        }),
      }
    );

    if (!upstream.ok) {
      if (upstream.status === 429) {
        return new Response(
          JSON.stringify({ error: "تم تجاوز الحد، حاول لاحقا" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (upstream.status === 402) {
        return new Response(
          JSON.stringify({ error: "نفدت رصيد الذكاء الاصطناعي" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const text = await upstream.text();
      console.error("AI gateway error", upstream.status, text);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(upstream.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (err) {
    console.error("ai-chat error", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});