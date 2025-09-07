import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Cache store_id in memory
let cachedStoreId: string | null = null;

const getStoreId = async (apiKey: string): Promise<string> => {
  if (cachedStoreId) {
    return cachedStoreId;
  }

  console.log("Fetching store ID from Lemon Squeezy API");
  
  const response = await fetch("https://api.lemonsqueezy.com/v1/stores", {
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Accept": "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Failed to fetch stores:", response.status, errorText);
    throw new Error(`Failed to fetch stores: ${response.status}`);
  }

  const data = await response.json();
  
  if (!data.data || data.data.length === 0) {
    throw new Error("No stores found");
  }

  cachedStoreId = data.data[0].id;
  console.log("Store ID cached:", cachedStoreId);
  
  return cachedStoreId;
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { priceId, email } = await req.json();

    if (!priceId) {
      return new Response(
        JSON.stringify({ error: "priceId is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const apiKey = Deno.env.get("LEMON_API_KEY");
    if (!apiKey) {
      console.error("LEMON_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "API key not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Get store ID (cached or fetch from API)
    const storeId = await getStoreId(apiKey);

    // Prepare checkout data
    const checkoutData: any = {
      data: {
        type: "checkouts",
        attributes: {
          checkout_data: {},
        },
        relationships: {
          store: {
            data: {
              type: "stores",
              id: storeId,
            },
          },
          variant: {
            data: {
              type: "variants",
              id: priceId,
            },
          },
        },
      },
    };

    // Add email if provided
    if (email) {
      checkoutData.data.attributes.checkout_data.email = email;
    }

    console.log("Creating checkout with data:", JSON.stringify(checkoutData, null, 2));

    // Create checkout
    const response = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Accept": "application/vnd.api+json",
        "Content-Type": "application/vnd.api+json",
      },
      body: JSON.stringify(checkoutData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Checkout creation failed:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: `Checkout creation failed: ${response.status}` }),
        {
          status: response.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const data = await response.json();
    console.log("Checkout created successfully:", data.data.attributes.url);

    return new Response(
      JSON.stringify({ url: data.data.attributes.url }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error in checkout function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});