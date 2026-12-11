import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { firebaseClient } from "@/integrations/firebase/client";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    return onAuthStateChanged(firebaseClient().auth, next => {
      setUser(next);
      setLoading(false);
    }, () => {
      setUser(null);
      setLoading(false);
    });
  }, []);
  return { user, loading };
}
