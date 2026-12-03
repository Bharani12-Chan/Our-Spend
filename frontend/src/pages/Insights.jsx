
import { useState } from "react";

import {
  ResponsiveContainer, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis,
  Tooltip, CartesianGrid, Legend,
} from "recharts";

import {
  TrendingDown, TrendingUp, Wallet,
  CalendarDays, Download,
} from "lucide-react";

import { useApp } from "../context/AppContext";

import {
  START_DATE, money, formatDate, monthLabel,
  addDays, addMonths, weekRange, monthRange,
  yearRange, datesBetween, filterExpenses,
  totalExpenses, categoryTotals,
  compareSpending, exportCSV,
} from "../utils/finance";

const options = [
  ["daily", "Daily"],
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["yearly", "Yearly"],
  ["all", "All time"],
];

export default function Insights() {
  const { expenses, users, date } = useApp();

  const [period, setPeriod] = useState("monthly");
  const [anchor, setAnchor] = useState(date);
  const [person, setPerson] = useState("");

  let range;
  let previous = null;

  if (period === "daily") {
    range = { start: anchor, end: anchor };
    previous = {
      start: addDays(anchor, -1),
      end: addDays(anchor, -1),
    };
  } else if (period === "weekly") {
    range = weekRange(anchor);
    previous = {
      start: addDays(range.start, -7),
      end: addDays(range.end > date ? date : range.end, -7),
    };
  } else if (period === "monthly") {
    range = monthRange(anchor);

    const prior = monthRange(addMonths(anchor, -1));
    const elapsed = Math.round(
      (Date.parse(range.end > date ? date : range.end) -
       Date.parse(range.start)) / 86400000
    );

    const end = addDays(prior.start, elapsed);

    previous = {
      start: prior.start,
      end: end > prior.end ? prior.end : end,
    };
  } else if (period === "yearly") {
    range = yearRange(anchor);

    const priorYear = Number(anchor.slice(0, 4)) - 1;

    const priorStart = `${priorYear}-01-01`;

    const elapsed = Math.round(
      (Date.parse(range.end > date ? date : range.end) -
       Date.parse(range.start)) / 86400000
    );

    const end = addDays(priorStart, elapsed);

    previous = {
      start: priorStart,
      end: end > `${priorYear}-12-31`
        ? `${priorYear}-12-31` : end,
    };
  } else {
    range = { start: START_DATE, end: date };
  }

  const end = range.end > date ? date : range.end;
  const start = range.start < START_DATE ? START_DATE : range.start;

  const rows = filterExpenses(expenses, {
    start, end, userId: person,
  });

  const total = totalExpenses(rows);

  const needs = totalExpenses(rows.filter(e => e.expenseType === "Need"));
  const wants = totalExpenses(rows.filter(e => e.expenseType === "Want"));

  const comparison =
    previous && range.start >= START_DATE &&
    previous.start >= START_DATE
      ? compareSpending(
          total,
          totalExpenses(filterExpenses(expenses, {
            ...previous,
            userId: person,
          }))
        )
      : null;

  const categories = categoryTotals(rows);

  const groups = [];

  if (period === "yearly" || period === "all") {
    for (
      let month = monthRange(start).start;
      month <= end;
      month = addMonths(month, 1)
    ) {
      groups.push({
        name: monthLabel(month),
        rows: rows.filter(e => e.date.slice(0, 7) === month.slice(0, 7)),
      });
    }
  } else {
    datesBetween(start, end).forEach(day => {
      groups.push({
        name: formatDate(day).slice(0, 5),
        rows: rows.filter(e => e.date === day),
      });
    });
  }

  const chart = groups.map(group => ({
    name: group.name,
    Husband: totalExpenses(group.rows.filter(e =>
      users.find(u => u._id === e.createdBy)?.role === "husband"
    )) / 100,
    Wife: totalExpenses(group.rows.filter(e =>
      users.find(u => u._id === e.createdBy)?.role === "wife"
    )) / 100,
  }));

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">UNDERSTAND YOUR MONEY</span>
          <h1>Our spending story</h1>
          <p>Discover patterns. Make smarter decisions together.</p>
        </div>
        <button
          className="btn btn-outline"
          disabled={!rows.length}
          onClick={() => exportCSV(rows, users)}
        >
          <Download size={18} /> Export report
        </button>
      </div>

      <section className="panel">
        <div className="period-tabs">
          {options.map(([value, label]) => (
            <button
              key={value}
              className={period === value ? "selected" : ""}
              onClick={() => setPeriod(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="form-grid top-space">
          {period !== "all" && (
            <label>
              Select a date in the period
              <input
                type="date"
                value={anchor}
                min={START_DATE}
                max={date}
                onChange={e => {
                  if (e.target.value >= START_DATE &&
                      e.target.value <= date) {
                    setAnchor(e.target.value);
                  }
                }}
              />
            </label>
          )}

          <label>
            Show expenses for
            <select value={person} onChange={e => setPerson(e.target.value)}>
              <option value="">Both people</option>
              {users.map(u => (
                <option key={u._id} value={u._id}>{u.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="period-label">
          <CalendarDays size={18} />
          {formatDate(start)} – {formatDate(end)}
        </div>
      </section>

      <div className="stats-grid">
        {[
          ["Total expenses", total, Wallet, "purple"],
          ["Essential spending", needs, Wallet, "green"],
          ["Optional spending", wants, Wallet, "pink"],
          ["Average per day", Math.round(total / Math.max(1, datesBetween(start, end).length)), CalendarDays, "blue"],
        ].map(([label, value, Icon, color]) => (
          <article className="panel stat-card" key={label}>
            <span className={`soft-icon ${color}`}><Icon size={22} /></span>
            <p>{label}</p>
            <h2>{money(value)}</h2>
          </article>
        ))}
      </div>

      <section className="feedback-card">
        <span className="feedback-emoji">
          {comparison?.direction === "lower"
            ? <TrendingDown size={34} />
            : comparison?.direction === "higher"
              ? <TrendingUp size={34} />
              : "🌱"}
        </span>

        <div>
          <h3>
            {!comparison
              ? "Your spending story is just beginning."
              : comparison.direction === "lower"
                ? "Nice work! Spending has reduced."
                : comparison.direction === "higher"
                  ? "Let's review our spending together."
                  : "Steady spending this period."}
          </h3>

          <p>
            {!comparison
              ? "A comparable previous tracking period is not yet available."
              : comparison.percentage === null
                ? `Previous recorded spending was zero. Change: ${money(comparison.difference)}.`
                : `${comparison.percentage.toFixed(1)}% ${comparison.direction === "equal" ? "change" : comparison.direction} compared with the equivalent previous period.`}
          </p>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Spending trend</h2>
            <p>Individual contributions across the selected period.</p>
          </div>
        </div>

        <div className="chart-area large-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" stroke="#9b8ba9" tickLine={false} />
              <YAxis stroke="#9b8ba9" tickLine={false} width={65} />
              <Tooltip formatter={v => money(Math.round(v * 100))} />
              <Legend />
              <Bar dataKey="Husband" stackId="a" fill="#9469dd" />
              <Bar dataKey="Wife" stackId="a" fill="#ed92c6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="dashboard-content-grid">
        <section className="panel">
          <h2>Where our money goes</h2>

          {categories.length ? (
            <>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="amount"
                      nameKey="name"
                      innerRadius="55%"
                      outerRadius="83%"
                      paddingAngle={3}
                    >
                      {categories.map(c => (
                        <Cell key={c.name} fill={c.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={v => money(Math.round(v * 100))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {categories.sort((a, b) => b.amount - a.amount).map(c => (
                <div className="category-row" key={c.name}>
                  <span className="dot" style={{ background: c.color }} />
                  <span className="grow">{c.name}</span>
                  <strong>{money(Math.round(c.amount * 100))}</strong>
                </div>
              ))}
            </>
          ) : <div className="empty-state">No expenses in this period.</div>}
        </section>

        <section className="panel">
          <h2>Needs vs wants</h2>
          <p>Understand essential and optional spending.</p>

          {[
            ["🌱 Needs", needs, "green"],
            ["💖 Wants", wants, "pink"],
          ].map(([label, amount, color]) => (
            <div className="analysis-item" key={label}>
              <div className="section-heading">
                <strong>{label}</strong>
                <strong>{money(amount)}</strong>
              </div>
              <div className={`progress-track ${color}`}>
                <div style={{
                  width: `${total ? amount / total * 100 : 0}%`,
                }} />
              </div>
              <small>{total ? (amount / total * 100).toFixed(1) : 0}% of expenses</small>
            </div>
          ))}

          <h2 className="top-space">Payment methods</h2>

          {[...new Set(rows.map(e => e.paymentMethod))].map(method => (
            <div className="category-row" key={method}>
              <span className="grow">{method}</span>
              <strong>{money(totalExpenses(rows.filter(e => e.paymentMethod === method)))}</strong>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
