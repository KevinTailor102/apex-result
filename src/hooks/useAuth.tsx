import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userRole: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, role: string) => Promise<{ error: any }>;
  resendVerification: (email: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Normalize role to allowed values only
function normalizeRole(role: any): 'student' | 'teacher' | null {
  if (role === 'student' || role === 'teacher') return role;
  if (typeof role === 'string') {
    const r = role.toLowerCase();
    if (r === 'student' || r === 'teacher') return r as 'student' | 'teacher';
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Defer any Supabase calls to avoid deadlocks
          setTimeout(async () => {
            const userId = session.user!.id;
            const metadata = (session.user as any).user_metadata || {};
            const metaRole = normalizeRole(metadata.role);

            try {
              // Try to read profile; create it if missing
              const { data: profile, error: profileErr } = await supabase
                .from('profiles')
                .select('id, role, email')
                .eq('user_id', userId)
                .maybeSingle();

              if (profileErr) {
                console.debug('[auth] profile fetch error', profileErr);
              }

              let finalRole: 'student' | 'teacher' | null = null;

              if (!profile) {
                // Create new profile, prefer metaRole if present
                const insertPayload: any = {
                  user_id: userId,
                  full_name: metadata.full_name || session.user?.email?.split('@')[0],
                  email: session.user?.email,
                  role: metaRole,
                };
                const { error: insertErr } = await supabase.from('profiles').insert(insertPayload);
                if (insertErr) console.debug('[auth] profile insert error', insertErr);
                finalRole = metaRole;
              } else {
                const profileRole = normalizeRole(profile.role);

                // If both exist and conflict, trust auth metadata and correct profile
                if (metaRole && profileRole && metaRole !== profileRole) {
                  const { error: updateErr } = await supabase
                    .from('profiles')
                    .update({ role: metaRole })
                    .eq('id', profile.id);
                  if (updateErr) console.debug('[auth] profile role correction error', updateErr);
                  finalRole = metaRole;
                } else if (profileRole) {
                  finalRole = profileRole;
                } else if (metaRole) {
                  // backfill missing role from metadata
                  const { error: backfillErr } = await supabase
                    .from('profiles')
                    .update({ role: metaRole })
                    .eq('id', profile.id);
                  if (backfillErr) console.debug('[auth] profile role backfill error', backfillErr);
                  finalRole = metaRole;
                } else {
                  finalRole = null;
                }
              }

              console.debug('[auth] resolved role', { metaRole, finalRole });
              setUserRole(finalRole);
            } catch (e) {
              console.debug('[auth] unexpected error resolving role', e);
              setUserRole(metaRole || null);
            }
          }, 0);
        } else {
          setUserRole(null);
        }
        setLoading(false);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      // Fallback role from metadata while profile loads
      const metaRoleNorm = normalizeRole((session?.user as any)?.user_metadata?.role);
      if (!userRole && metaRoleNorm) setUserRole(metaRoleNorm);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }

    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, role: string) => {
    const redirectUrl = `${window.location.origin}/`;
    const safeRole = normalizeRole(role);
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
          role: safeRole,
        }
      }
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Success",
        description: "Account created successfully! Please check your email for verification.",
      });
    }

    return { error };
  };

  const resendVerification = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Verification email sent',
        description: 'Check your inbox and click the link to verify.',
      });
    }
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserRole(null);
  };

  const value = {
    user,
    session,
    userRole,
    loading,
    signIn,
    signUp,
    resendVerification,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}