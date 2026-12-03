
export const START_DATE =
  import.meta.env.VITE_TRACKING_START_DATE || "2026-12-01";

export const TIMEZONE =
  import.meta.env.VITE_TIMEZONE || "Asia/Kolkata";

export const CATEGORIES = [
  "Groceries", "Food & Dining", "Travel",
  "Fuel", "Rent", "Electricity", "Shopping",
  "Healthcare", "Entertainment", "Education",
  "Bills & Recharge", "Family", "Home", "Other",
];

export const PAYMENT_METHODS = [
  "Cash", "UPI", "Debit Card",
  "Credit Card", "Bank Transfer",
];

export const EXPENSE_TYPES = ["Need", "Want"];

export const COLORS = [
  "#8b5cf6", "#ec4899", "#38bdf8",
  "#34d399", "#fbbf24", "#fb7185",
  "#818cf8", "#a78bfa", "#2dd4bf",
  "#f97316", "#c084fc", "#60a5fa",
  "#e879f9", "#94a3b8",
];

export function today() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (key) =>
    parts.find(p => p.type === key).value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Invalid date.");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid calendar date.");
  }

  return date;
}

export const dateKey = date =>
  date.toISOString().slice(0, 10);

export function formatDate(value) {
  return parseDate(value).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function weekday(value) {
  return parseDate(value).toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  });
}

export function monthLabel(value) {
  return parseDate(value).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function addDays(value, count) {
  const d = parseDate(value);
  d.setUTCDate(d.getUTCDate() + count);
  return dateKey(d);
}

export function addMonths(value, count) {
  const d = parseDate(value);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + count);
  return dateKey(d);
}

export function weekRange(value = today()) {
  const d = parseDate(value);
  const start = addDays(
    value, -((d.getUTCDay() + 6) % 7)
  );

  return { start, end: addDays(start, 6) };
}

export function monthRange(value = today()) {
  const d = parseDate(value);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();

  return {
    start: dateKey(new Date(Date.UTC(y, m, 1))),
    end: dateKey(new Date(Date.UTC(y, m + 1, 0))),
  };
}

export function yearRange(value = today()) {
  const y = parseDate(value).getUTCFullYear();

  return {
    start: `${y}-01-01`,
    end: `${y}-12-31`,
  };
}

export function getCalendar(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;

  const cells = Array(offset).fill(null);

  for (let day = 1; day <= days; day++) {
    cells.push(
      dateKey(new Date(Date.UTC(year, month - 1, day)))
    );
  }

  while (cells.length % 7) cells.push(null);

  return cells;
}

export function datesBetween(start, end) {
  const dates = [];

  for (let d = start; d <= end; d = addDays(d, 1)) {
    dates.push(d);
  }

  return dates;
}

export function toPaise(value) {
  const text = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error("Enter a valid amount with up to 2 decimal places.");
  }

  const [whole, fraction = ""] = text.split(".");

  const amount =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 10000000000
  ) {
    throw new Error("Amount must be between ₹0.01 and ₹1 crore.");
  }

  return amount;
}

export function money(paise = 0) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export function filterExpenses(expenses, options = {}) {
  const {
    start = START_DATE,
    end = today(),
    userId = "",
    category = "",
    paymentMethod = "",
    search = "",
  } = options;

  const query = search.trim().toLowerCase();

  return expenses.filter(e =>
    e.date >= start &&
    e.date <= end &&
    e.date >= START_DATE &&
    e.date <= today() &&
    (!userId || e.createdBy === userId) &&
    (!category || e.category === category) &&
    (!paymentMethod || e.paymentMethod === paymentMethod) &&
    (!query ||
      `${e.description} ${e.category} ${e.paymentMethod}`
        .toLowerCase().includes(query))
  );
}

export const totalExpenses = rows =>
  rows.reduce((sum, e) => sum + e.amountPaise, 0);

export function rangeTotal(expenses, start, end) {
  return totalExpenses(
    filterExpenses(expenses, { start, end })
  );
}

export function summary(expenses, current = today()) {
  const week = weekRange(current);
  const month = monthRange(current);
  const year = yearRange(current);

  return {
    daily: rangeTotal(expenses, current, current),
    weekly: rangeTotal(expenses, week.start, current),
    monthly: rangeTotal(expenses, month.start, current),
    yearly: rangeTotal(expenses, year.start, current),
    cumulative: rangeTotal(expenses, START_DATE, current),
  };
}

export function compareSpending(current, previous) {
  const difference = current - previous;

  return {
    difference,
    percentage: previous > 0
      ? Math.abs(difference) / previous * 100
      : null,
    direction: difference < 0
      ? "lower"
      : difference > 0 ? "higher" : "equal",
  };
}

// Compare equivalent elapsed portions of two weeks.

export function weeklyComparison(expenses, current = today()) {
  const { start } = weekRange(current);
  const previousStart = addDays(start, -7);
  const previousEnd = addDays(current, -7);

  if (previousStart < START_DATE) return null;

  const now = rangeTotal(expenses, start, current);
  const previous = rangeTotal(
    expenses, previousStart, previousEnd
  );

  return {
    now,
    previous,
    ...compareSpending(now, previous),
  };
}

export function getFeedback(expenses, budget = 0, current = today()) {
  const totals = summary(expenses, current);

  if (budget > 0 && totals.monthly > budget) {
    return {
      emoji: "💸",
      title: "Time for a little budget reset!",
      text: `You're ${money(totals.monthly - budget)} over your monthly budget. Plan the next expenses together.`,
    };
  }

  if (budget > 0 && totals.monthly >= budget * 0.8) {
    return {
      emoji: "👀",
      title: "Our wallet needs a little break.",
      text: "You've used at least 80% of the monthly budget. Let's prioritize the essentials.",
    };
  }

  const comparison = weeklyComparison(expenses, current);

  if (comparison?.percentage !== null && comparison?.percentage !== undefined) {
    if (comparison.direction === "lower") {
      return {
        emoji: "🎉",
        title: "Little savings. Big teamwork!",
        text: `Recorded spending is ${comparison.percentage.toFixed(1)}% lower than the same days last week.`,
      };
    }

    if (comparison.direction === "higher") {
      return {
        emoji: "💜",
        title: "Let's be a little more mindful.",
        text: `Recorded spending is ${comparison.percentage.toFixed(1)}% higher than the same days last week.`,
      };
    }
  }

  const loggedToday = new Set(
    expenses
      .filter(e => e.date === current)
      .map(e => e.createdBy)
  );

  if (loggedToday.size >= 2) {
    return {
      emoji: "🤝",
      title: "Dream team unlocked!",
      text: "Both of you recorded expenses today. Keep tracking together.",
    };
  }

  if (!totals.daily) {
    return {
      emoji: "🌱",
      title: "Nothing recorded today yet.",
      text: "A little daily tracking helps build better money habits.",
    };
  }

  return {
    emoji: "✨",
    title: "Every little entry counts.",
    text: "You're building healthier spending habits, one day at a time.",
  };
}

export function categoryTotals(expenses) {
  return CATEGORIES.map((name, index) => ({
    name,
    amount: totalExpenses(
      expenses.filter(e => e.category === name)
    ) / 100,
    color: COLORS[index],
  })).filter(e => e.amount > 0);
}

export function exportCSV(expenses, users) {
  function cell(value) {
    let s = String(value ?? "");

    if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) {
      s = "'" + s;
    }

    return `"${s.replaceAll('"', '""')}"`;
  }

  const rows = [
    [
      "Date", "Person", "Category", "Description",
      "Amount INR", "Payment Method", "Type",
    ],
    ...expenses.map(e => [
      e.date,
      users.find(u => u._id === e.createdBy)?.name || "Unknown",
      e.category,
      e.description,
      (e.amountPaise / 100).toFixed(2),
      e.paymentMethod,
      e.expenseType,
    ]),
  ];

  const blob = new Blob(
    ["\uFEFF" + rows.map(r => r.map(cell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `OurSpend-${today()}.csv`;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
