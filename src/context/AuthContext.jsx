import { createContext, useContext, useState, useEffect } from "react";
import authService from "../services/authService";
import { safeSetAuthStorage } from "../utils/authStorage";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  /* General State */
  const [user, setUser] = useState(null);
  const [madrasas, setMadrasas] = useState([]);
  const [currentMadrasa, setCurrentMadrasa] = useState(null);
  const [loading, setLoading] = useState(true);

  /* Guardian Specific State */
  const [guardianChildren, setGuardianChildren] = useState([]);
  const [activeChild, setActiveChild] = useState(null);

  const syncGuardianChildren = (children) => {
    if (!Array.isArray(children)) return;
    setGuardianChildren(children);
    safeSetAuthStorage("guardianChildren", children);

    let storedActiveId = null;
    try {
      const storedActive = JSON.parse(localStorage.getItem("activeChild") || "null");
      storedActiveId = storedActive?.id || null;
    } catch {
      storedActiveId = null;
    }

    const nextActive =
      (storedActiveId && children.find((c) => c.id === storedActiveId)) ||
      children[0] ||
      null;

    setActiveChild(nextActive);
    safeSetAuthStorage("activeChild", nextActive);
  };

  useEffect(() => {
    const initializeAuth = async () => {
      const accessToken = localStorage.getItem("accessToken");
      const refreshToken = localStorage.getItem("refreshToken");
      const storedUser = localStorage.getItem("user");
      
      let loadedMadrasa = null;

      if (accessToken && storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem("user");
        }

        try {
          const profileRes = await authService.getCurrentUser();
          if (profileRes.success) {
            setUser(profileRes.data.user);
            loadedMadrasa = profileRes.data.madrasa || null;
            setCurrentMadrasa(loadedMadrasa);
            safeSetAuthStorage("currentMadrasa", loadedMadrasa);
            if (Array.isArray(profileRes.data.guardianChildren)) {
              syncGuardianChildren(profileRes.data.guardianChildren);
            }
          }
        } catch (err) {
          console.warn("Session check or tenant context load failed:", err?.message || err);
          // If token verification failed, clear user state quietly so public pages render cleanly
          setUser(null);
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          localStorage.removeItem("user");
        }
      } else if (refreshToken) {
        // Optionally try to refresh if only refresh token exists
        try {
           const data = await authService.refreshToken(refreshToken);
           if (data.success) {
              const freshUser = localStorage.getItem("user");
              if (freshUser) setUser(JSON.parse(freshUser));
              const profileRes = await authService.getCurrentUser();
              if (profileRes.success) {
                setUser(profileRes.data.user);
                loadedMadrasa = profileRes.data.madrasa || null;
                setCurrentMadrasa(loadedMadrasa);
                safeSetAuthStorage("currentMadrasa", loadedMadrasa);
                if (Array.isArray(profileRes.data.guardianChildren)) {
                  syncGuardianChildren(profileRes.data.guardianChildren);
                }
              }
           }
        } catch (err) {
           setUser(null);
           localStorage.removeItem("accessToken");
           localStorage.removeItem("refreshToken");
           localStorage.removeItem("user");
        }
      }

      const storedMadrasas = localStorage.getItem("madrasas");
      const storedCurrentMadrasa = localStorage.getItem("currentMadrasa");
      const storedChildren = localStorage.getItem("guardianChildren");
      const storedActiveChild = localStorage.getItem("activeChild");

      if (storedMadrasas) {
        try { setMadrasas(JSON.parse(storedMadrasas)); } catch { localStorage.removeItem("madrasas"); }
      }
      if (storedCurrentMadrasa && !loadedMadrasa) {
        try { setCurrentMadrasa(JSON.parse(storedCurrentMadrasa)); } catch { localStorage.removeItem("currentMadrasa"); }
      }
      if (storedChildren) {
        try {
          const parsedChildren = JSON.parse(storedChildren);
          setGuardianChildren((prev) => (prev.length > 0 ? prev : parsedChildren));
        } catch {
          localStorage.removeItem("guardianChildren");
        }
      }
      if (storedActiveChild) {
        try {
          const parsedActive = JSON.parse(storedActiveChild);
          setActiveChild((prev) => prev || parsedActive);
        } catch {
          localStorage.removeItem("activeChild");
        }
      }

      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (identifier, password) => {
    try {
      const response = await authService.login(identifier, password);
      if (response.success) {
        const { user: userData, guardianChildren: loginChildren } = response.data;
        setUser(userData);
        if (Array.isArray(loginChildren)) {
          syncGuardianChildren(loginChildren);
        }
        
        try {
          const profileRes = await authService.getCurrentUser();
          if (profileRes.success) {
            setUser(profileRes.data.user);
            const loadedMadrasa = profileRes.data.madrasa || null;
            setCurrentMadrasa(loadedMadrasa);
            safeSetAuthStorage("currentMadrasa", loadedMadrasa);
            if (Array.isArray(profileRes.data.guardianChildren)) {
              syncGuardianChildren(profileRes.data.guardianChildren);
            }
          }
        } catch (profileErr) {
          console.error("Failed to load madrasa info after login:", profileErr);
        }
        
        return userData;
      }
      throw new Error(response.message || "Login failed");
    } catch (error) {
      throw error;
    }
  };

  const logout = async () => {
    await authService.logout();
    localStorage.removeItem("superAdminBackup");
    setUser(null);
    setMadrasas([]);
    setCurrentMadrasa(null);
    setGuardianChildren([]);
    setActiveChild(null);
  };

  const isImpersonating =
    Boolean(user?.impersonatedBy) || Boolean(localStorage.getItem("superAdminBackup"));

  const startImpersonation = (impersonationData) => {
    if (!impersonationData?.accessToken || !impersonationData?.user) return;

    if (!localStorage.getItem("superAdminBackup")) {
      const backup = {
        accessToken: localStorage.getItem("accessToken"),
        refreshToken: localStorage.getItem("refreshToken"),
        user: user || JSON.parse(localStorage.getItem("user") || "null"),
      };
      localStorage.setItem("superAdminBackup", JSON.stringify(backup));
    }

    localStorage.setItem("accessToken", impersonationData.accessToken);
    localStorage.removeItem("refreshToken");
    safeSetAuthStorage("user", impersonationData.user);
    safeSetAuthStorage("currentMadrasa", impersonationData.madrasa || null);

    // Full navigation avoids ProtectedRoute race-redirecting to /unauthorized while still on /super-admin/*
    window.location.assign("/admin");
  };

  const exitImpersonation = async () => {
    const rawBackup = localStorage.getItem("superAdminBackup");
    if (!rawBackup) return false;

    try {
      const backup = JSON.parse(rawBackup);
      if (backup?.accessToken) {
        localStorage.setItem("accessToken", backup.accessToken);
      } else {
        localStorage.removeItem("accessToken");
      }
      if (backup?.refreshToken) {
        localStorage.setItem("refreshToken", backup.refreshToken);
      } else {
        localStorage.removeItem("refreshToken");
      }
      safeSetAuthStorage("user", backup?.user || null);
      localStorage.removeItem("currentMadrasa");
      localStorage.removeItem("superAdminBackup");

      window.location.assign("/super-admin/madrasas");
      return true;
    } catch (err) {
      console.error("Failed to exit impersonation:", err);
      localStorage.removeItem("superAdminBackup");
      return false;
    }
  };

  const selectMadrasa = (madrasa) => {
    setCurrentMadrasa(madrasa);
    safeSetAuthStorage("currentMadrasa", madrasa);
  };
  
  const selectChild = (child) => {
     setActiveChild(child);
     safeSetAuthStorage("activeChild", child);
  };

  const refreshUserSession = async () => {
    try {
      const profileRes = await authService.getCurrentUser();
      if (profileRes.success) {
        setUser(profileRes.data.user);
        const loadedMadrasa = profileRes.data.madrasa || null;
        setCurrentMadrasa(loadedMadrasa);
        safeSetAuthStorage("currentMadrasa", loadedMadrasa);
        if (Array.isArray(profileRes.data.guardianChildren)) {
          syncGuardianChildren(profileRes.data.guardianChildren);
        }
        return profileRes.data;
      }
    } catch (err) {
      console.warn("Session refresh failed:", err?.message || err);
    }
    return null;
  };

  return (
    <AuthContext.Provider value={{ 
        user, 
        login, 
        logout, 
        loading, 
        madrasas, 
        currentMadrasa, 
        selectMadrasa,
        guardianChildren,
        activeChild,
        selectChild,
        refreshUserSession,
        isImpersonating,
        startImpersonation,
        exitImpersonation,
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
