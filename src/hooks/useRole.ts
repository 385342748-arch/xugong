import { useState, useEffect } from 'react';
import { supabase } from '../supabase/client';

type UserRole = 'admin' | 'worker' | 'manager';

export function useRole() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserRole();
  }, []);

  async function fetchUserRole() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setRole(data.role as UserRole);
      setIsAdmin(data.role === 'admin');
    }
    setLoading(false);
  }

  return { role, isAdmin, loading };
}
