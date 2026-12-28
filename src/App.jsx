import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import AuthForm from './components/AuthForm';
import NotesWorkspace from './components/NotesWorkspace';

export default function App() {
  const [session, setSession] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setCheckingAuth(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session ?? null);
        setCheckingAuth(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <h1 className="brand-title">Master Notes</h1>
          <p className="brand-subtitle" style={{ marginTop: 8, marginBottom: 14 }}>
            Configuration required
          </p>
          <div className="banner banner-error">
            Missing <code>VITE_SUPABASE_URL</code> or{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>. Add them in your{' '}
            <strong>Vercel Project Settings → Environment Variables</strong> and
            redeploy.
          </div>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="loading-screen">
        <div className="loading-dot" />
        <span>Loading Master Notes...</span>
      </div>
    );
  }

  return session?.user ? (
    <NotesWorkspace user={session.user} />
  ) : (
    <AuthForm />
  );
}
