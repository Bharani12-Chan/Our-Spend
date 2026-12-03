
import axios from "axios";

import {
  START_DATE, today, parseDate,
  CATEGORIES, PAYMENT_METHODS, EXPENSE_TYPES,
} from "../utils/finance";

const MOCK =
  import.meta.env.VITE_USE_MOCK_API !== "false";

const DB_KEY = "ourspend-demo-v1";
const SESSION_KEY = "ourspend-demo-session";

export const DEMO_ACCOUNTS = [
  {
    email: "husband@ourspend.test",
    password: "Demo@123",
    role: "husband",
  },
  {
    email: "wife@ourspend.test",
    password: "Demo@123",
    role: "wife",
  },
];

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 20000,
});

http.interceptors.response.use(
  res => res,
  error => {
    if (
  error.response?.status === 401 &&
  ![
    "/auth/login",
    "/auth/me",
  ].includes(error.config?.url)
) {
  window.dispatchEvent(
    new Event("ourspend:expired")
  );
}

    const result = new Error(
      error.response?.data?.message ||
      "Unable to connect. Please try again."
    );

    result.status = error.response?.status;
    return Promise.reject(result);
  }
);

function load() {
  const raw = localStorage.getItem(DB_KEY);

  if (raw) return JSON.parse(raw);

  const db = {
    household: {
      _id: "household-1",
      name: "Our Little Family",
      startDate: START_DATE,
    },
    users: [
      {
        _id: "husband-1",
        name: "Husband",
        role: "husband",
        email: DEMO_ACCOUNTS[0].email,
        theme: "light",
      },
      {
        _id: "wife-1",
        name: "Wife",
        role: "wife",
        email: DEMO_ACCOUNTS[1].email,
        theme: "light",
      },
    ],
    expenses: [],
    budgets: [],
    goals: [],
  };

  save(db);
  return db;
}

function save(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function currentUser(db) {
  const id = sessionStorage.getItem(SESSION_KEY);
  const user = db.users.find(u => u._id === id);

  if (!user) {
    const error = new Error("Please sign in.");
    error.status = 401;
    throw error;
  }

  return user;
}

const createId = () => crypto.randomUUID();

function validAmount(amount, allowZero = false) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < (allowZero ? 0 : 1) ||
    amount > 10000000000
  ) {
    throw new Error("Invalid amount.");
  }

  return amount;
}

function text(value, max, required = true) {
  const result = String(value ?? "").trim();

  if ((required && !result) || result.length > max) {
    throw new Error("Invalid text value.");
  }

  return result;
}

function expenseData(data) {
  parseDate(data.date);

  if (data.date < START_DATE || data.date > today()) {
    throw new Error("Expense date is outside the tracking period.");
  }

  if (!CATEGORIES.includes(data.category) ||
      !PAYMENT_METHODS.includes(data.paymentMethod) ||
      !EXPENSE_TYPES.includes(data.expenseType)) {
    throw new Error("Invalid expense details.");
  }

  return {
    date: data.date,
    amountPaise: validAmount(data.amountPaise),
    category: data.category,
    description: text(data.description, 250, false),
    paymentMethod: data.paymentMethod,
    expenseType: data.expenseType,
  };
}

// Prevent overlapping local writes where Web Locks is supported.

async function write(fn) {
  const run = () => {
    const db = load();
    const result = fn(db);
    save(db);
    return result;
  };

  return navigator.locks
    ? navigator.locks.request(DB_KEY, run)
    : run();
}

const mockApi = {
  async login(data) {
    const account = DEMO_ACCOUNTS.find(a =>
      a.email === data.email.trim().toLowerCase() &&
      a.password === data.password
    );

    if (!account) {
      throw new Error("Incorrect email or password.");
    }

    const user = load().users.find(
      u => u.role === account.role
    );

    sessionStorage.setItem(SESSION_KEY, user._id);

    return user;
  },

  async logout() {
    sessionStorage.removeItem(SESSION_KEY);
  },

  async me() {
    return currentUser(load());
  },

  async snapshot() {
    const db = load();
    currentUser(db);
    return db;
  },

  async addExpense(data) {
    return write(db => {
      const user = currentUser(db);
      const now = new Date().toISOString();

      const expense = {
        _id: createId(),
        householdId: db.household._id,
        createdBy: user._id,
        ...expenseData(data),
        createdAt: now,
        updatedAt: now,
      };

      db.expenses.push(expense);
      return expense;
    });
  },

  async updateExpense(id, data) {
    return write(db => {
      const user = currentUser(db);
      const expense = db.expenses.find(e => e._id === id);

      if (!expense || expense.createdBy !== user._id) {
        throw new Error("You can edit only your own expenses.");
      }

      Object.assign(expense, expenseData(data), {
        updatedAt: new Date().toISOString(),
      });

      return expense;
    });
  },

  async deleteExpense(id) {
    return write(db => {
      const user = currentUser(db);
      const expense = db.expenses.find(e => e._id === id);

      if (!expense || expense.createdBy !== user._id) {
        throw new Error("You can delete only your own expenses.");
      }

      db.expenses = db.expenses.filter(e => e._id !== id);
    });
  },

  async saveBudget(month, amountPaise) {
    return write(db => {
      currentUser(db);
      parseDate(`${month}-01`);

      validAmount(amountPaise, true);

      const existing = db.budgets.find(b => b.month === month);

      if (existing) {
        existing.amountPaise = amountPaise;
        return existing;
      }

      const budget = {
        _id: createId(),
        householdId: db.household._id,
        month,
        amountPaise,
      };

      db.budgets.push(budget);
      return budget;
    });
  },

  async addGoal(data) {
    return write(db => {
      currentUser(db);

      const goal = {
        _id: createId(),
        householdId: db.household._id,
        name: text(data.name, 100),
        targetPaise: validAmount(data.targetPaise),
        savedPaise: 0,
        createdAt: new Date().toISOString(),
      };

      db.goals.push(goal);
      return goal;
    });
  },

  async updateGoal(id, data) {
    return write(db => {
      currentUser(db);
      const goal = db.goals.find(g => g._id === id);

      if (!goal) throw new Error("Goal not found.");

      if (data.name !== undefined) {
        goal.name = text(data.name, 100);
      }

      if (data.targetPaise !== undefined) {
        goal.targetPaise = validAmount(data.targetPaise);
      }

      if (data.savedPaise !== undefined) {
        goal.savedPaise = validAmount(data.savedPaise, true);
      }

      return goal;
    });
  },

  async deleteGoal(id) {
    return write(db => {
      currentUser(db);
      db.goals = db.goals.filter(g => g._id !== id);
    });
  },

  async updateProfile(data) {
    return write(db => {
      const user = currentUser(db);

      if (data.name !== undefined) {
        user.name = text(data.name, 50);
      }

      if (["dark", "light"].includes(data.theme)) {
        user.theme = data.theme;
      }

      return user;
    });
  },
};

const request = async (method, url, data) =>
  (await http.request({ method, url, data })).data;

const realApi = {
  login: data => request("POST", "/auth/login", data),
  logout: () => request("POST", "/auth/logout"),
  me: () => request("GET", "/auth/me"),
  snapshot: () => request("GET", "/household/snapshot"),
  addExpense: data => request("POST", "/expenses", data),
  updateExpense: (id, data) =>
    request("PUT", `/expenses/${id}`, data),
  deleteExpense: id =>
    request("DELETE", `/expenses/${id}`),
  saveBudget: (month, amountPaise) =>
    request("PUT", `/budgets/${month}`, { amountPaise }),
  addGoal: data => request("POST", "/goals", data),
  updateGoal: (id, data) =>
    request("PUT", `/goals/${id}`, data),
  deleteGoal: id => request("DELETE", `/goals/${id}`),
  updateProfile: data => request("PUT", "/users/me", data),
};

export const api = MOCK ? mockApi : realApi;
export const mockMode = MOCK;
export const databaseKey = DB_KEY;
