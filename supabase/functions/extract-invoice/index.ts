import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error('Auth error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log(`Authenticated user: ${userId}`);

    const { fileContent, fileName } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log(`Processing invoice: ${fileName} for user: ${userId}`);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an invoice data extraction specialist. Extract invoice information from the provided content and return structured data. Be precise with amounts and dates.`
          },
          {
            role: "user",
            content: `Extract the following information from this invoice. The file is named "${fileName}".

If this appears to be an image file (jpg, png, jpeg, gif, webp), analyze it as an invoice image.
If this is a PDF or document, analyze the text content.

Return ONLY a JSON object with these fields:
- amount: number (the total amount, just the number without currency symbols)
- currency: string (USD, EUR, GBP, etc. Default to USD if unclear)
- vendor_name: string (the company or person issuing the invoice)
- invoice_date: string (in YYYY-MM-DD format, use today's date if unclear)
- confidence: number (0.0 to 1.0, your confidence in the extraction)

Content/Context:
${fileContent || `Image file: ${fileName}`}`
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_invoice_data",
              description: "Extract structured data from an invoice",
              parameters: {
                type: "object",
                properties: {
                  amount: { 
                    type: "number",
                    description: "The total invoice amount as a number"
                  },
                  currency: { 
                    type: "string",
                    description: "Currency code (USD, EUR, GBP, etc.)"
                  },
                  vendor_name: { 
                    type: "string",
                    description: "Name of the vendor/company issuing the invoice"
                  },
                  invoice_date: { 
                    type: "string",
                    description: "Invoice date in YYYY-MM-DD format"
                  },
                  confidence: { 
                    type: "number",
                    description: "Confidence score from 0.0 to 1.0"
                  }
                },
                required: ["amount", "currency", "vendor_name", "invoice_date", "confidence"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_invoice_data" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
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
      throw new Error("Failed to process invoice with AI");
    }

    const data = await response.json();
    console.log("AI response:", JSON.stringify(data));

    let extractedData = {
      amount: 0,
      currency: "USD",
      vendor_name: "Unknown",
      invoice_date: new Date().toISOString().split("T")[0],
      confidence: 0.5
    };

    // Parse tool call response
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        extractedData = JSON.parse(toolCall.function.arguments);
      } catch (e) {
        console.error("Failed to parse tool response:", e);
      }
    }

    console.log("Extracted data:", extractedData);

    return new Response(
      JSON.stringify(extractedData),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error extracting invoice:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        amount: 0,
        currency: "USD",
        vendor_name: "Unknown",
        invoice_date: new Date().toISOString().split("T")[0],
        confidence: 0
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
