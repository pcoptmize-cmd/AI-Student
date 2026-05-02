/**
 * Edge function: ai-quiz
 *
 * Generates a structured multiple-choice quiz from a summary or any
 * other study text. Returns a JSON list of questions where each item
 * has four answer options and the index of the correct answer. Uses
 * the Lovable AI Gateway with tool calling to enforce the schema.
 */

import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.105.1/cors";

interface QuizRequestBody {
  text: string;
  /** Number of questions to generate (clamped between 3 and 15). */
  count?: number;
}

const QUIZ_TOOL = {
  type: "function",
  function: {
    name: "save_quiz",
    description: "Persist a multiple-choice quiz",
    parameters: {
      type: "object",
      properties: {
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question: {
                type: "string",
                description: "The question text in Arabic",
              },
              options: {
                type: "array",
                description: "Exactly four answer choices in Arabic",
                items: { type: "string" },
                minItems: 4,
                maxItems: 4,
              },
              correct_index: {
                type: "integer",
                description: "Zero-based index of the correct option",
                minimum: 0,
                maximum: 3,
              },
              explanation: {
                type: "string",
                description: "Short explanation in Arabic",
              },
            },
            required: ["question", "options", "correct_index", "explanation"],
            additionalProperties: false,
          },
        },
      },
      required: ["questions"],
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

    const body = (await req.json()) as QuizRequestBody;
    if (!body.text || !body.text.trim()) {
      return new Response(JSON.stringify({ error: "Empty input" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const count = Math.max(3, Math.min(15, body.count ?? 5));

    const systemPrompt = `You are StudentAI's quiz generator. Read the provided study material and produce ${count} high-quality multiple-choice questions in Modern Standard Arabic. Each question must have exactly four plausible options and a single correct answer. Cover different parts of the material. Avoid trick questions. Respond ONLY by calling the save_quiz tool.`;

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
            { role: "system", content: systemPrompt },
            { role: "user", content: body.text },
          ],
          tools: [QUIZ_TOOL],
          tool_choice: { type: "function", function: { name: "save_quiz" } },
        }),
      }
    );

    if (!upstream.ok) {
      const status =
        upstream.status === 429 || upstream.status === 402
          ? upstream.status
          : 500;
      const text = await upstream.text();
      console.error("ai-quiz gateway error", status, text);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const json = await upstream.json();
    const toolCall = json?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("Model did not return a structured quiz");
    }
    const quiz = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(quiz), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-quiz error", err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "unknown",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});