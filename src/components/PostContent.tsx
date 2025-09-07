import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { User } from "@supabase/supabase-js";
import { toast } from "sonner";

interface Post {
  id: string;
  title: string;
  content: string;
  slug: string;
  status: string;
  visibility: string;
  published_at: string;
}

interface Subscriber {
  plan: string;
  status: string;
}

interface PostContentProps {
  user: User;
}

const PostContent = ({ user }: PostContentProps) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [subscriber, setSubscriber] = useState<Subscriber | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch subscriber info
        const { data: subscriberData, error: subscriberError } = await supabase
          .from('subscribers')
          .select('plan, status')
          .eq('email', user.email)
          .single();

        if (subscriberError && subscriberError.code !== 'PGRST116') {
          console.error('Error fetching subscriber:', subscriberError);
        } else {
          setSubscriber(subscriberData);
        }

        // Fetch posts
        const { data: postsData, error: postsError } = await supabase
          .from('posts')
          .select('*')
          .eq('status', 'published')
          .order('published_at', { ascending: false });

        if (postsError) {
          console.error('Error fetching posts:', postsError);
          toast.error('Error al cargar el contenido');
        } else {
          setPosts(postsData || []);
        }
      } catch (error) {
        console.error('Error:', error);
        toast.error('Error al cargar los datos');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user.email]);

  const canAccessPremiumContent = () => {
    return subscriber && 
           subscriber.status === 'active' && 
           (subscriber.plan === 'premium' || subscriber.plan === 'premium_plus');
  };

  const handleUpgrade = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('checkout', {
        body: { 
          priceId: '985574', // Premium mensual
          email: user.email
        }
      });
      
      if (error) throw error;
      
      // Redirigir al checkout
      window.open(data.url, '_blank');
    } catch (error: any) {
      toast.error(error.message || 'Error al crear checkout');
    }
  };

  if (loading) {
    return (
      <div className="text-center">
        <p>Cargando contenido...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {posts.map((post) => (
        <Card key={post.id} className="border-2 border-border shadow-lg">
          <CardHeader className="pb-4">
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-2xl font-bold text-foreground mb-2">{post.title}</CardTitle>
                <CardDescription className="text-sm">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    post.visibility === 'premium' 
                      ? 'bg-primary/10 text-primary border border-primary/20' 
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    {post.visibility === 'premium' ? 'Contenido Premium' : 'Contenido Gratuito'}
                  </span>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="relative">
            {post.visibility === 'free' || canAccessPremiumContent() ? (
              <div className="prose max-w-none text-foreground leading-relaxed">
                <p className="text-lg">{post.content}</p>
              </div>
            ) : (
              <div className="relative">
                <div className="text-lg text-muted-foreground leading-relaxed opacity-60">
                  <p>{post.content.substring(0, 150)}...</p>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/80 to-transparent flex items-end justify-center pb-8">
                  <div className="text-center space-y-4 bg-card/95 backdrop-blur-sm p-8 rounded-xl border-2 border-primary/20 shadow-xl max-w-md">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0-6V7a4 4 0 118 0v4M5 12h14l-1-7h-12l-1 7z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-foreground">Contenido Premium</h3>
                    <p className="text-muted-foreground leading-relaxed">
                      Mejorá tu plan para desbloquear rituales completos, guías de chakras y contenido exclusivo
                    </p>
                    <Button 
                      onClick={handleUpgrade} 
                      className="w-full h-12 font-medium bg-primary hover:bg-primary/90 transition-colors"
                    >
                      Mejorar a Premium
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      
      {posts.length === 0 && (
        <Card className="border-2 border-border">
          <CardContent className="text-center py-16">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-muted-foreground text-lg">No hay contenido disponible en este momento.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PostContent;