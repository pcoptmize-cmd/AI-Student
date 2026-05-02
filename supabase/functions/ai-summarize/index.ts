/**
 * Edge function: ai-summarize
 *
 * Non-streaming endpoint that produces a structured summary plus quiz
 * questions for a given block of text or uploaded file. Used by the AI
 * lab to persist a card to the archive.
 */

import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.105.1/cors";

interface SummarizeBody {
  text?: string;
  attachment?: { name: string; mimeType: string; data: string };
  title?: string;
}

const SYSTEM_PROMPT = `You are StudentAI. Read the supplied study material and respond ONLY by calling the save_card tool exactly once. Write all text fields in Modern Standard Arabic. The summary must use markdown with a short intro, bullet points for main ideas, a definitions list and a quick recap. Generate between 6 and 10 quiz questions covering the material.`;

const SAVE_CARD_TOOL = {
  type: "function",
  function: {
    name: "save_card",
    description: "Persist a structured study card",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Concise card title in Arabic" },
        subject: { type: "string", description: "Subject area in Arabic" },
        summary_markdown: {
          type: "string",
          description: "Full markdown summary in Arabic",
        },
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question: { type: "string" },
              answer: { type: "string" },
            },
            required: ["question", "answer"],
            additionalProperties: false,
          },
        },
      },
      required: ["title", "subject", "summary_markdown", "questions"],
      additionalProperties: false,
    },
  },
} as const;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

    const body = (await req.json()) as SummarizeBody;
    if (!body.text && !body.attachment) {
      return new Response(JSON.stringify({ error: "Empty input" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userContent: Array<Record<string, unknown>> = [];
    if (body.text) {
      userContent.push({ type: "text", text: body.text });
    }
    if (body.attachment) {
      userContent.push({
        type: "image_url",
        image_url: {
          url: `data:${body.attachment.mimeType};base64,${body.attachment.data}`,
        },
      });
      userContent.push({
        type: "text",
        text: `الملف: ${body.attachment.name}`,
      });
    }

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
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userContent },
          ],
          tools: [SAVE_CARD_TOOL],
          tool_choice: { type: "function", function: { name: "save_card" } },
        }),
      }
    );

    if (!upstream.ok) {
      const status = upstream.status === 429 || upstream.status === 402 ? upstream.status : 500;
      const text = await upstream.text();
      console.error("ai-summarize gateway error", status, text);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const json = await upstream.json();
    const toolCall = json?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("Model did not return a structured card");
    }
    const card = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify({ card }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-summarize error", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});