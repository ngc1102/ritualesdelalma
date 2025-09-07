import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

const AuthCallback = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        console.log("[AUTH-CALLBACK] Processing auth callback");
        
        // Get the current session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.error("[AUTH-CALLBACK] Session error:", sessionError);
          setError("Error al validar la sesión");
          return;
        }

        if (session) {
          console.log("[AUTH-CALLBACK] Session found, user authenticated");
          
          // Upsert to subscribers on successful auth
          if (session.user?.email) {
            try {
              const { error: upsertError } = await supabase
                .from('subscribers')
                .upsert({
                  email: session.user.email,
                  plan: 'free',
                  status: 'active'
                }, {
                  onConflict: 'email'
                });
              
              if (upsertError) {
                console.error('[AUTH-CALLBACK] Error upserting subscriber:', upsertError);
              } else {
                console.log('[AUTH-CALLBACK] Subscriber upserted successfully');
              }
            } catch (err) {
              console.error('[AUTH-CALLBACK] Unexpected error during upsert:', err);
            }
          }
          
          // Redirect to app
          navigate("/app", { replace: true });
        } else {
          console.log("[AUTH-CALLBACK] No session found, redirecting to home");
          navigate("/", { replace: true });
        }
      } catch (err: any) {
        console.error("[AUTH-CALLBACK] Unexpected error:", err);
        setError("Error inesperado durante la autenticación");
      } finally {
        setLoading(false);
      }
    };

    handleAuthCallback();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Validando sesión...
            </CardTitle>
            <CardDescription>
              Por favor espera mientras procesamos tu autenticación
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Error de autenticación</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <button 
              onClick={() => navigate("/")}
              className="text-primary hover:underline"
            >
              Volver al inicio
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
};

export default AuthCallback;