import React, { useState, useEffect } from 'react';
import {
  Lock,
  LogOut,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { AdminMediaPublisher } from '../components/AdminMediaPublisher';
import { AdminAboutVideoManager } from '../components/AdminAboutVideoManager';
import { AdminGalleryManager } from '../components/AdminGalleryManager';
import { useRouter } from '../router/Router';

export const AdminPage: React.FC = () => {
  const { navigate } = useRouter();

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authPending, setAuthPending] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/session', { cache: 'no-store', signal: controller.signal })
      .then((response) => setIsAuthenticated(response.ok))
      .catch(() => undefined)
      .finally(() => { if (!controller.signal.aborted) setAuthPending(false); });
    return () => controller.abort();
  }, []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (authPending) return;
    setAuthPending(true);
    setAuthError('');
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setAuthError(data.error || 'Could not sign in.');
        return;
      }
      setPassword('');
      setIsAuthenticated(true);
    } catch {
      setAuthError('Could not reach the admin service.');
    } finally {
      setAuthPending(false);
    }
  };

  const handleLogout = async () => {
    setAuthError('');
    try {
      const response = await fetch('/api/admin/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Logout failed');
      setIsAuthenticated(false);
      setUsername('');
    } catch {
      setAuthError('Could not sign out. Please try again.');
    }
  };

  // If not logged in, render Secure Login Box
  if (!isAuthenticated) {
    return (
      <div className="min-h-[85vh] bg-canvas flex items-center justify-center py-16 px-4 font-sans relative">
        <div className="blueprint-watermark" />

        <div className="max-w-md w-full bg-ivory rounded-2xl border border-border shadow-card-elevated p-8 sm:p-10 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-canvas border border-border text-sage flex items-center justify-center mx-auto mb-6">
            <Lock className="w-7 h-7" />
          </div>

          <div className="text-center mb-8">
            <h1 className="font-display font-normal text-3xl text-ink tracking-normal">
              Admin Console
            </h1>
            <p className="text-xs sm:text-sm text-ink mt-2">
              Shivansh Engineering · Media Upload &amp; Control
            </p>
          </div>

          {authError && (
            <div className="mb-6 p-3.5 rounded-xl bg-terracotta/10 border border-terracotta text-xs text-ink font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-terracotta" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-ink uppercase tracking-[0.1em] mb-2">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="shivansh"
                className="w-full px-4 py-3 rounded-xl border border-border-strong bg-ivory text-sm focus:outline-none focus:ring-2 focus:ring-ink/25 focus:border-ink text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink uppercase tracking-[0.1em] mb-2">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full px-4 py-3 rounded-xl border border-border-strong bg-ivory text-sm focus:outline-none focus:ring-2 focus:ring-ink/25 focus:border-ink text-ink"
              />
            </div>

            <button
              type="submit"
              disabled={authPending}
              className="w-full py-3.5 px-4 text-sm font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused mt-2"
            >
              Sign In to Console
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border text-center text-xs text-ink font-sans font-medium uppercase tracking-[0.08em]">
            Authorized Personnel Only · Shivansh OEM
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-canvas min-h-[85vh] py-10 border-b border-border font-sans relative">
      <div className="blueprint-watermark" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Top Header & Admin Status Bar */}
        <div className="bg-ivory rounded-2xl border border-border p-6 sm:p-8 shadow-soft-diffused mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sage" />
              <span className="text-xs font-sans font-semibold uppercase tracking-[0.1em] text-ink">
                ACTIVE ADMIN SESSION · SHIVANSH
              </span>
            </div>
            <h1 className="font-display font-normal text-3xl sm:text-4xl text-ink tracking-normal">
              Website Media Console
            </h1>
            <p className="text-sm text-ink mt-1">
              Use the publish form to put photos on the live website.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2.5 rounded-xl border border-ink bg-ivory hover:bg-canvas text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-2"
            >
              <span>View Landing Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-xl bg-terracotta/15 border border-terracotta hover:bg-terracotta/25 text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        {authError && (
          <p role="alert" className="mb-4 text-sm text-ink">
            {authError}
          </p>
        )}

        <AdminAboutVideoManager
          onSessionExpired={() => {
            setIsAuthenticated(false);
            setAuthError('Your session expired. Sign in again to manage the About Us hero video.');
          }}
        />

        <AdminMediaPublisher
          onSessionExpired={() => {
            setIsAuthenticated(false);
            setAuthError('Your session expired. Sign in again to publish.');
          }}
        />

        <AdminGalleryManager
          onSessionExpired={() => {
            setIsAuthenticated(false);
            setAuthError('Your session expired. Sign in again to manage gallery photos.');
          }}
        />
      </div>
    </div>
  );
};
