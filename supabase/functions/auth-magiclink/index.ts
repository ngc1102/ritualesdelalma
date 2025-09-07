import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MagicLinkRequest {
  email: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("[AUTH-MAGICLINK] Function started");

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client with service role for admin operations
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("FROM_EMAIL");

    if (!supabaseUrl || !supabaseServiceKey || !resendApiKey || !fromEmail) {
      throw new Error("Missing required environment variables");
    }

    console.log("[AUTH-MAGICLINK] Environment variables verified");

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const resend = new Resend(resendApiKey);

    const { email }: MagicLinkRequest = await req.json();
    
    if (!email) {
      throw new Error("Email is required");
    }

    console.log("[AUTH-MAGICLINK] Generating magic link for:", email);

    // Generate magic link using admin API
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: email,
      options: {
        redirectTo: `${req.headers.get("origin")}/auth/callback`
      }
    });

    if (error) {
      console.error("[AUTH-MAGICLINK] Error generating magic link:", error);
      throw error;
    }

    console.log("[AUTH-MAGICLINK] Magic link generated successfully");

    // Send email with magic link
    const emailResponse = await resend.emails.send({
      from: fromEmail,
      to: [email],
      subject: "Tu enlace de acceso",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #333; margin-bottom: 20px;">Accede a tu cuenta</h1>
          <p style="color: #666; margin-bottom: 20px;">
            Haz clic en el siguiente enlace para acceder a tu cuenta:
          </p>
          <a href="${data.properties?.action_link}" 
             style="display: inline-block; background-color: #0066cc; color: white; 
                    padding: 12px 24px; text-decoration: none; border-radius: 6px; 
                    margin-bottom: 20px;">
            Acceder ahora
          </a>
          <p style="color: #999; font-size: 14px;">
            Si no solicitaste este enlace, puedes ignorar este email.
          </p>
          <p style="color: #999; font-size: 14px;">
            Este enlace expira en 24 horas.
          </p>
        </div>
      `,
    });

    console.log("[AUTH-MAGICLINK] Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ 
      success: true, 
      message: "Magic link sent successfully" 
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });

  } catch (error: any) {
    console.error("[AUTH-MAGICLINK] Error:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message || "Failed to send magic link" 
      }),
      {
        status: 500,
        headers: { 
          "Content-Type": "application/json", 
          ...corsHeaders 
        },
      }
    );
  }
};

serve(handler);