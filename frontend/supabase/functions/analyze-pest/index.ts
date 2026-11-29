import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, cropType = "maize", currentStage = "VE", accumulatedGdu = 0 } = await req.json();

    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "No image provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are an expert agricultural crop pathologist for ${cropType}.
Analyze the image for pests/diseases and, only if it is a clear whole-plant or macro growth-stage photo, estimate a plausible milestone.

You MUST return valid JSON only:
{
  "name": "pest/disease name or Healthy Plant",
  "confidence": <number 0-100>,
  "severity": "low" | "medium" | "high",
  "description": "brief finding",
  "solution": "actionable recommendation",
  "preventiveMeasures": ["measure"],
  "affectedParts": ["leaf" | "stem" | "flower" | "pod" | "ear" | "whole plant"],
  "spreadRisk": "low" | "medium" | "high",
  "photoType": "close-up leaf/pest" | "whole-plant" | "unknown",
  "milestoneStage": "VE" | "VT" | "R1" | "R3" | "R6" | "R8" | null,
  "milestoneConfidence": <number 0-1>,
  "recalibrationAllowed": <boolean>
}

Rules:
- First diagnose pests/diseases regardless of photo type.
- For close-up leaves, pods, ears, pests, or affected areas, set photoType to close-up leaf/pest and milestoneStage to null.
- Only set recalibrationAllowed true for clear whole-plant evidence and milestoneConfidence >= 0.85.
- Compare against currentStage ${currentStage} and accumulated GDU ${accumulatedGdu}; do not infer a wildly implausible stage jump.
- Use VE, VT, R1, R3, R6/R8 only where visually supported.
- Return an empty milestone unless confidence is sufficiently strong. `;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this maize plant image and identify any pests, diseases, or health issues. Provide your response as JSON only.",
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Failed to analyze image");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No response from AI");
    }

    // Parse the JSON response
    let result;
    try {
      // Clean up the response - remove markdown code blocks if present
      let cleanContent = content.trim();
      if (cleanContent.startsWith("```json")) {
        cleanContent = cleanContent.slice(7);
      } else if (cleanContent.startsWith("```")) {
        cleanContent = cleanContent.slice(3);
      }
      if (cleanContent.endsWith("```")) {
        cleanContent = cleanContent.slice(0, -3);
      }
      result = JSON.parse(cleanContent.trim());
    } catch {
      console.error("Failed to parse AI response:", content);
      // Return a structured error response
      result = {
        name: "Analysis Error",
        confidence: 0,
        severity: "low",
        description: "Could not analyze the image. Please try with a clearer photo.",
        solution: "Ensure the image clearly shows the affected plant parts.",
        preventiveMeasures: ["Take photos in good lighting", "Focus on affected areas", "Include multiple angles if possible"],
        affectedParts: [],
        spreadRisk: "low",
      };
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in analyze-pest:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
