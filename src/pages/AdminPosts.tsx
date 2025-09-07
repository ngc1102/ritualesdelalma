import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { User, Session } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";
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

const AdminPosts = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Redirect to home if not authenticated
        if (!session) {
          navigate("/");
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      // Redirect to home if not authenticated
      if (!session) {
        navigate("/");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user?.email) return;

      try {
        // Check if user is admin - for now, we'll use a simple check
        // In production, this should be validated server-side
        const adminEmails = ['admin@example.com']; // Replace with actual admin emails
        const isUserAdmin = adminEmails.includes(user.email);
        
        setIsAdmin(isUserAdmin);
        
        if (!isUserAdmin) {
          toast.error('Acceso denegado. Solo administradores pueden acceder.');
          navigate('/app');
          return;
        }

        // Fetch posts if admin
        const { data: postsData, error } = await supabase
          .from('posts')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching posts:', error);
          toast.error('Error al cargar las publicaciones');
        } else {
          setPosts(postsData || []);
        }
      } catch (error) {
        console.error('Error checking admin status:', error);
        toast.error('Error de autorización');
        navigate('/app');
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      checkAdminStatus();
    }
  }, [user, navigate]);

  const togglePostStatus = async (postId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'published' ? 'draft' : 'published';
    
    try {
      const { error } = await supabase
        .from('posts')
        .update({ 
          status: newStatus,
          published_at: newStatus === 'published' ? new Date().toISOString() : null
        })
        .eq('id', postId);

      if (error) throw error;

      setPosts(posts.map(post => 
        post.id === postId 
          ? { ...post, status: newStatus }
          : post
      ));

      toast.success(`Publicación ${newStatus === 'published' ? 'publicada' : 'despublicada'} exitosamente`);
    } catch (error: any) {
      console.error('Error updating post:', error);
      toast.error('Error al actualizar la publicación');
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success('Sesión cerrada exitosamente');
      navigate('/');
    } catch (error: any) {
      toast.error(error.message || 'Error al cerrar sesión');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Verificando permisos...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="py-8 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-center mb-12">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">Administración de Posts</h1>
              <p className="text-muted-foreground">Gestiona el contenido de la plataforma</p>
            </div>
            <div className="flex gap-3">
              <Button 
                onClick={() => navigate('/app')} 
                variant="outline"
                className="h-12 px-6 font-medium border-2 border-border hover:bg-muted transition-colors"
              >
                Ver App
              </Button>
              <Button 
                onClick={signOut} 
                variant="outline"
                className="h-12 px-6 font-medium border-2 border-border hover:bg-muted transition-colors"
              >
                Cerrar Sesión
              </Button>
            </div>
          </div>
          
          <div className="space-y-4">
            {posts.map((post) => (
              <Card key={post.id} className="border-2 border-border hover:shadow-lg transition-shadow duration-300">
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="text-xl font-bold text-foreground mb-3">{post.title}</CardTitle>
                      <div className="flex gap-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          post.status === 'published' 
                            ? 'bg-green-100 text-green-700 border border-green-200' 
                            : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                        }`}>
                          {post.status === 'published' ? 'Publicado' : 'Borrador'}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          post.visibility === 'premium' 
                            ? 'bg-primary/10 text-primary border border-primary/20' 
                            : 'bg-blue-100 text-blue-700 border border-blue-200'
                        }`}>
                          {post.visibility === 'premium' ? 'Premium' : 'Gratuito'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 ml-6">
                      <div className="text-right">
                        <label htmlFor={`toggle-${post.id}`} className="text-sm font-medium text-foreground block mb-1">
                          Estado
                        </label>
                        <div className="text-xs text-muted-foreground">
                          {post.status === 'published' ? 'Visible' : 'Oculto'}
                        </div>
                      </div>
                      <Switch
                        id={`toggle-${post.id}`}
                        checked={post.status === 'published'}
                        onCheckedChange={() => togglePostStatus(post.id, post.status)}
                        className="data-[state=checked]:bg-primary"
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground leading-relaxed mb-3">
                    {post.content.substring(0, 200)}...
                  </p>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Slug: <code className="bg-muted px-2 py-1 rounded">{post.slug}</code></span>
                    {post.published_at && (
                      <span>Publicado: {new Date(post.published_at).toLocaleDateString()}</span>
                    )}
                  </div>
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
                  <p className="text-muted-foreground text-lg">No hay publicaciones disponibles.</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPosts;