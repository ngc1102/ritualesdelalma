import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { User, Session } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Redirect to app if authenticated
        if (session) {
          navigate("/app");
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      // Redirect to app if authenticated
      if (session) {
        navigate("/app");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` }
      });
      
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message || 'Error al iniciar sesión con Google');
      setLoading(false);
    }
  };

  const sendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error('Por favor ingresa tu email');
      return;
    }
    
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke('auth-magiclink', {
        body: { email }
      });
      
      if (error) throw error;
      toast.success('Revisa tu email para el enlace de acceso');
      setEmail('');
    } catch (error: any) {
      toast.error(error.message || 'Error al enviar enlace mágico');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async (priceId: string) => {
    setCheckoutLoading(priceId);
    try {
      const { data, error } = await supabase.functions.invoke('checkout', {
        body: { 
          priceId,
          email: user?.email || email || undefined
        }
      });
      
      if (error) throw error;
      
      // Open checkout in new tab
      window.open(data.url, '_blank');
    } catch (error: any) {
      toast.error(error.message || 'Error al crear checkout');
    } finally {
      setCheckoutLoading(null);
    }
  };

  // Don't render anything if user is authenticated (will redirect)
  if (user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="py-16 px-6">
        <div className="max-w-6xl mx-auto text-center space-y-16">
          <div className="space-y-6">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              Un espacio digital para transformar tu energía y tu vida.
            </h1>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              Cada semana recibí materiales exclusivos que te guiarán en tu camino espiritual: rituales, chakras, piedras, energías, decoración consciente y mucho más.
            </p>
          </div>

          {/* Pricing Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Free Tier */}
            <Card className="border-2 border-border hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl font-bold text-foreground">Iniciado del Alba</CardTitle>
                <CardDescription className="text-muted-foreground">
                  El primer paso en tu transformación espiritual
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <ul className="space-y-3 text-left">
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Contenido básico semanal
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Acceso a rituales simples
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Comunidad de iniciados
                  </li>
                </ul>
                <Button 
                  onClick={signInWithGoogle} 
                  disabled={loading}
                  variant="outline"
                  className="w-full h-12 font-medium border-2 hover:bg-muted transition-colors"
                >
                  {loading ? 'Cargando...' : 'Unirme'}
                </Button>
              </CardContent>
            </Card>

            {/* Premium Tier */}
            <Card className="border-2 border-primary shadow-lg relative transform scale-105">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-primary text-primary-foreground px-4 py-2 text-sm font-bold rounded-full shadow-md">
                  Popular
                </span>
              </div>
              <CardHeader className="text-center pb-4 pt-8">
                <CardTitle className="text-2xl font-bold text-foreground">Guardián del Amanecer</CardTitle>
                <CardDescription className="text-muted-foreground">
                  Profundiza en tu camino espiritual
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <ul className="space-y-3 text-left">
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Todo el contenido premium
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Rituales avanzados semanales
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Guías de chakras y energías
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Comunidad exclusiva
                  </li>
                </ul>
                <div className="space-y-3">
                  <Button 
                    onClick={() => handleCheckout('985574')}
                    disabled={checkoutLoading === '985574'}
                    className="w-full h-12 font-medium bg-primary hover:bg-primary/90 transition-colors"
                  >
                    {checkoutLoading === '985574' ? 'Procesando...' : 'Unirme'}
                  </Button>
                  <Button 
                    onClick={() => handleCheckout('985577')}
                    disabled={checkoutLoading === '985577'}
                    variant="outline"
                    className="w-full h-12 font-medium border-2 border-primary text-primary hover:bg-primary/10 transition-colors"
                  >
                    {checkoutLoading === '985577' ? 'Procesando...' : 'Unirme - Anual'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Premium Plus Tier */}
            <Card className="border-2 border-border hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl font-bold text-foreground">Maestro del Sol Naciente</CardTitle>
                <CardDescription className="text-muted-foreground">
                  La experiencia completa y exclusiva
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <ul className="space-y-3 text-left">
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Todo de Guardián del Amanecer
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Contenido exclusivo maestro
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Rituales de manifestación
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Acceso VIP prioritario
                  </li>
                  <li className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary mt-1">•</span>
                    Consultas personalizadas
                  </li>
                </ul>
                <div className="space-y-3">
                  <Button 
                    onClick={() => handleCheckout('985589')}
                    disabled={checkoutLoading === '985589'}
                    className="w-full h-12 font-medium bg-primary hover:bg-primary/90 transition-colors"
                  >
                    {checkoutLoading === '985589' ? 'Procesando...' : 'Unirme'}
                  </Button>
                  <Button 
                    onClick={() => handleCheckout('985590')}
                    disabled={checkoutLoading === '985590'}
                    variant="outline"
                    className="w-full h-12 font-medium border-2 border-primary text-primary hover:bg-primary/10 transition-colors"
                  >
                    {checkoutLoading === '985590' ? 'Procesando...' : 'Unirme - Anual'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Login Section */}
          <Card className="max-w-md mx-auto border-2 border-border">
            <CardHeader className="text-center">
              <CardTitle className="text-xl font-bold">¿Ya tienes cuenta?</CardTitle>
              <CardDescription>
                Accede con Google o enlace mágico
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Button 
                onClick={signInWithGoogle} 
                disabled={loading}
                className="w-full h-12 font-medium bg-primary hover:bg-primary/90 transition-colors"
              >
                {loading ? 'Cargando...' : 'Continuar con Google'}
              </Button>
              
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-3 text-muted-foreground font-medium">
                    O
                  </span>
                </div>
              </div>

              <form onSubmit={sendMagicLink} className="space-y-4">
                <Input
                  type="email"
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="h-12 border-2 border-border focus:border-primary transition-colors"
                />
                <Button 
                  type="submit" 
                  disabled={loading}
                  variant="outline"
                  className="w-full h-12 font-medium border-2 border-primary text-primary hover:bg-primary/10 transition-colors"
                >
                  {loading ? 'Enviando...' : 'Enviar Enlace Mágico'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Index;
