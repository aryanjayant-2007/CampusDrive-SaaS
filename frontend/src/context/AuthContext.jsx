import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { authService } from '../services/authService';
import { organizationService } from '../services/organizationService';
import { getStoredOrgId, setStoredOrgId } from '../services/api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [activeOrgId, setActiveOrgIdState] = useState(() => getStoredOrgId());
  const [loading, setLoading] = useState(true);

  const setActiveOrgId = useCallback((orgId) => {
    setActiveOrgIdState(orgId);
    setStoredOrgId(orgId);
  }, []);

  const syncProfile = useCallback(async () => {
    try {
      const data = await authService.getMe();
      setUser(data.user);
      const list = data.organizations || [];
      setOrganizations(list);

      const stored = getStoredOrgId();
      const valid = list.find((m) => m.organizationId === stored);
      if (valid) {
        setActiveOrgId(valid.organizationId);
      } else if (list.length > 0) {
        setActiveOrgId(list[0].organizationId);
      } else {
        setActiveOrgId(null);
      }
      return data;
    } catch (err) {
      console.error('[Auth] failed to load backend profile:', err?.message);
      setUser(null);
      setOrganizations([]);
      return null;
    }
  }, [setActiveOrgId]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!isSupabaseConfigured || !supabase) {
        if (active) setLoading(false);
        return;
      }

      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      if (!active) return;
      setSession(currentSession);

      if (currentSession) {
        await syncProfile();
      }
      if (active) setLoading(false);
    };

    init();

    if (!supabase) return () => {};

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      setSession(newSession);
      if (event === 'SIGNED_OUT' || !newSession) {
        setUser(null);
        setOrganizations([]);
        setActiveOrgId(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        await syncProfile();
      }
    });

    const handleUnauthorized = () => {
      if (supabase) {
        supabase.auth.signOut().catch(() => {});
      }
    };
    window.addEventListener('campusdrive:unauthorized', handleUnauthorized);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener('campusdrive:unauthorized', handleUnauthorized);
    };
  }, [syncProfile, setActiveOrgId]);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase credentials are not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session);
    await syncProfile();
    return data;
  }, [syncProfile]);

  const signUp = useCallback(
    async ({ email, password, fullName, organizationName }) => {
      if (!supabase) throw new Error('Supabase credentials are not configured.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (error) throw error;

      // If email confirmation is disabled and a session is immediately active,
      // bootstrap the user's initial organization right away.
      if (data.session) {
        setSession(data.session);
        await syncProfile();
        if (organizationName?.trim()) {
          const created = await organizationService.create({ name: organizationName.trim() });
          setActiveOrgId(created.organization.id);
          await syncProfile();
        }
      }
      return data;
    },
    [syncProfile, setActiveOrgId]
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setOrganizations([]);
    setActiveOrgId(null);
  }, [setActiveOrgId]);

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase credentials are not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) throw new Error('Supabase credentials are not configured.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }, []);

  const activeMembership = useMemo(
    () => organizations.find((m) => m.organizationId === activeOrgId) || null,
    [organizations, activeOrgId]
  );

  const value = {
    session,
    user,
    organizations,
    activeOrgId,
    activeMembership,
    activeOrganization: activeMembership?.organization || null,
    activeOrgRole: activeMembership?.role || (user?.global_role === 'super_admin' ? 'super_admin' : null),
    loading,
    isAuthenticated: Boolean(session && user),
    isSupabaseConfigured,
    setActiveOrgId,
    refreshProfile: syncProfile,
    signIn,
    signUp,
    signOut,
    requestPasswordReset,
    updatePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
