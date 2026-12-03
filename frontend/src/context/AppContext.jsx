
import {
  createContext, useContext, useState,
  useEffect, useCallback, useRef,
} from "react";

import toast from "react-hot-toast";

import {
  api, mockMode, databaseKey,
} from "../services/api";

import { today } from "../utils/finance";

const AppContext = createContext(null);

const empty = {
  household: null,
  users: [],
  expenses: [],
  budgets: [],
  goals: [],
};

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [date, setDate] = useState(today);

  const [theme, setTheme] = useState(() =>
    localStorage.getItem("ourspend-theme") === "dark"
      ? "dark" : "light"
  );

  const generation = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("ourspend-theme", theme);
  }, [theme]);

  useEffect(() => {
    const timer = setInterval(() => setDate(today()), 15000);
    return () => clearInterval(timer);
  }, []);

  const refresh = useCallback(async () => {
    const version = ++generation.current;

    const result = await api.snapshot();

    if (version === generation.current) {
      setData(result);
    }

    return result;
  }, []);

  const clear = useCallback(() => {
    generation.current++;
    setUser(null);
    setData(empty);
  }, []);

  const initialize = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const account = await api.me();
      await refresh();
      setUser(account);
      setTheme(account.theme || "light");
    } catch (err) {
      clear();

      if (err.status !== 401) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [refresh, clear]);

  useEffect(() => {
    initialize();

    function expired() {
      clear();
      toast.error("Session expired. Please sign in.");
    }

    window.addEventListener("ourspend:expired", expired);

    return () => {
      generation.current++;
      window.removeEventListener("ourspend:expired", expired);
    };
  }, [initialize, clear]);

  useEffect(() => {
    if (!user) return;

    function sync(event) {
      if (event.type === "storage" &&
          event.key !== databaseKey) return;

      refresh().catch(err => {
        if (err.status !== 401) toast.error(err.message);
      });
    }

    
window.addEventListener("focus", sync);

if (mockMode) {
  window.addEventListener("storage", sync);
}

let refreshing = false;

const timer = !mockMode
  ? setInterval(async () => {
      if (
        document.visibilityState !== "visible" ||
        refreshing
      ) {
        return;
      }

      refreshing = true;

      try {
        await refresh();
      } catch {
        // Temporary network failures will be
        // retried during the next refresh.
      } finally {
        refreshing = false;
      }
    }, 30000)
  : null;

return () => {
  window.removeEventListener("focus", sync);

  window.removeEventListener(
    "storage",
    sync
  );

  if (timer) {
    clearInterval(timer);
  }
};

  }, [user?._id, refresh]);

  async function login(credentials) {
    const account = await api.login(credentials);

    try {
      await refresh();
      setUser(account);
      setTheme(account.theme || "light");
    } catch (err) {
      await api.logout();
      clear();
      throw err;
    }
  }

  async function logout() {
    await api.logout();
    clear();
  }

  async function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);

    if (user) {
      try {
        const updated = await api.updateProfile({ theme: next });
        setUser(updated);
      } catch (err) {
        toast.error(err.message);
      }
    }
  }

  async function updateProfile(values) {
    const updated = await api.updateProfile(values);
    setUser(updated);
    await refresh();
  }

  async function mutate(action) {
    const result = await action();

    try {
      await refresh();
    } catch {
      toast.error("Saved, but refresh failed. Reload your records.");
    }

    return result;
  }

  const value = {
    user,
    ...data,
    date,
    loading,
    error,
    theme,
    login,
    logout,
    toggleTheme,
    updateProfile,
    initialize,
    refresh,

    addExpense: values =>
      mutate(() => api.addExpense(values)),

    updateExpense: (id, values) =>
      mutate(() => api.updateExpense(id, values)),

    deleteExpense: id =>
      mutate(() => api.deleteExpense(id)),

    saveBudget: (month, amount) =>
      mutate(() => api.saveBudget(month, amount)),

    addGoal: values =>
      mutate(() => api.addGoal(values)),

    updateGoal: (id, values) =>
      mutate(() => api.updateGoal(id, values)),

    deleteGoal: id =>
      mutate(() => api.deleteGoal(id)),
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error("AppProvider is missing.");
  }

  return context;
}
