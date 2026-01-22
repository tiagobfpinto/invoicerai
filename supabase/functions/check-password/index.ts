import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const hashRegex = /^[a-fA-F0-9]{40}$/;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { hash } = await req.json();

    if (typeof hash !== "string" || !hashRegex.test(hash)) {
      return new Response(JSON.stringify({ error: "Invalid hash" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedHash = hash.toUpperCase();
    const prefix = normalizedHash.slice(0, 5);
    const suffix = normalizedHash.slice(5);

    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: {
        "Add-Padding": "true",
        "User-Agent": "InvoicerAI Password Check",
      },
    });

    if (!response.ok) {
      return new Response(JSON.stringify({ error: "Password check failed" }), {
        status: response.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await response.text();
    const match = body
      .split("\n")
      .find((line) => line.toUpperCase().startsWith(`${suffix}:`));

    let count = 0;
    if (match) {
      const parts = match.split(":");
      count = Number(parts[1]) || 0;
    }

    return new Response(JSON.stringify({ breached: Boolean(match), count }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Password check error:", error);
    return new Response(JSON.stringify({ error: "Password check failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
