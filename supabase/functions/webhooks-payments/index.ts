import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Variant ID to plan mapping
const VARIANT_TO_PLAN: { [key: string]: string } = {
  "985574": "premium",      // Premium mensual
  "985577": "premium",      // Premium anual
  "985589": "premium_plus", // Premium+ mensual
  "985590": "premium_plus", // Premium+ anual
};

const verifyWebhookSignature = (body: string, signature: string | null, secret: string): boolean => {
  if (!signature) {
    console.error("No signature provided");
    return false;
  }

  const crypto = globalThis.crypto;
  const encoder = new TextEncoder();
  
  try {
    // Create HMAC key
    const key = crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    
    return key.then(async (cryptoKey) => {
      const computedSignature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(body));
      const computedHex = Array.from(new Uint8Array(computedSignature))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      
      const providedSignature = signature.replace('sha256=', '');
      
      return computedHex === providedSignature;
    });
  } catch (error) {
    console.error("Error verifying signature:", error);
    return false;
  }
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const body = await req.text();
    const signature = req.headers.get("x-signature");
    
    const webhookSecret = Deno.env.get("LEMON_WEBHOOK_SIGNING_SECRET");
    if (!webhookSecret) {
      console.error("LEMON_WEBHOOK_SIGNING_SECRET not configured");
      return new Response("Webhook secret not configured", { 
        status: 500, 
        headers: corsHeaders 
      });
    }

    // Verify webhook signature
    const isValid = await verifyWebhookSignature(body, signature, webhookSecret);
    if (!isValid) {
      console.error("Invalid webhook signature");
      return new Response("Invalid signature", { status: 401, headers: corsHeaders });
    }

    const event = JSON.parse(body);
    console.log("Received webhook event:", event.meta?.event_name);

    // Initialize Supabase client with service role key
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const eventName = event.meta?.event_name;
    const subscription = event.data;

    if (!subscription) {
      console.error("No subscription data in webhook");
      return new Response("No subscription data", { status: 400, headers: corsHeaders });
    }

    const subscriptionId = subscription.id;
    const customerId = subscription.attributes?.customer_id;
    const variantId = subscription.attributes?.variant_id?.toString();
    const status = subscription.attributes?.status;
    const userEmail = subscription.attributes?.user_email;
    const renewsAt = subscription.attributes?.renews_at;

    console.log("Processing subscription:", {
      id: subscriptionId,
      customerId,
      variantId,
      status,
      userEmail,
      eventName
    });

    if (!variantId || !VARIANT_TO_PLAN[variantId]) {
      console.error("Unknown variant ID:", variantId);
      return new Response("Unknown variant", { status: 400, headers: corsHeaders });
    }

    const plan = VARIANT_TO_PLAN[variantId];
    
    // Map Lemon Squeezy status to our status
    let mappedStatus = status;
    if (status === "active" || status === "on_trial") {
      mappedStatus = "active";
    } else if (status === "past_due") {
      mappedStatus = "past_due";
    } else if (status === "cancelled" || status === "expired") {
      mappedStatus = "canceled";
    }

    // Handle subscription events
    if (eventName === "subscription_created" || 
        eventName === "subscription_updated" || 
        eventName === "subscription_resumed") {
      
      // Upsert subscription record
      const { error: subscriptionError } = await supabase
        .from("subscriptions")
        .upsert({
          id: subscriptionId,
          customer_id: customerId,
          email: userEmail,
          plan: plan,
          status: mappedStatus,
          renews_at: renewsAt,
        }, {
          onConflict: "id"
        });

      if (subscriptionError) {
        console.error("Error updating subscription:", subscriptionError);
        return new Response("Database error", { status: 500, headers: corsHeaders });
      }

      // Update subscriber record
      if (userEmail) {
        const expiresAt = (mappedStatus === "active" && renewsAt) ? renewsAt : null;
        
        const { error: subscriberError } = await supabase
          .from("subscribers")
          .upsert({
            email: userEmail,
            plan: plan,
            status: mappedStatus,
            customer_id: customerId,
            expires_at: expiresAt,
          }, {
            onConflict: "email"
          });

        if (subscriberError) {
          console.error("Error updating subscriber:", subscriberError);
          return new Response("Database error", { status: 500, headers: corsHeaders });
        }
      }

      console.log(`Successfully processed ${eventName} for subscription ${subscriptionId}`);
    } 
    else if (eventName === "subscription_cancelled" || 
             eventName === "subscription_expired") {
      
      // Update subscription status
      const { error: subscriptionError } = await supabase
        .from("subscriptions")
        .update({
          status: "canceled",
        })
        .eq("id", subscriptionId);

      if (subscriptionError) {
        console.error("Error canceling subscription:", subscriptionError);
        return new Response("Database error", { status: 500, headers: corsHeaders });
      }

      // Update subscriber status
      if (userEmail) {
        const { error: subscriberError } = await supabase
          .from("subscribers")
          .update({
            status: "canceled",
            expires_at: new Date().toISOString(), // Expire immediately
          })
          .eq("email", userEmail);

        if (subscriberError) {
          console.error("Error canceling subscriber:", subscriberError);
          return new Response("Database error", { status: 500, headers: corsHeaders });
        }
      }

      console.log(`Successfully processed ${eventName} for subscription ${subscriptionId}`);
    }

    return new Response("OK", { status: 200, headers: corsHeaders });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return new Response("Internal server error", { 
      status: 500, 
      headers: corsHeaders 
    });
  }
});