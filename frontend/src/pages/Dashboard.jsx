
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Wallet, CalendarDays, CalendarRange,
  ChartNoAxesCombined, PiggyBank,
  Plus, ArrowUpRight, Sparkles,
} from "lucide-react";

import { motion } from "framer-motion";

import {
  ResponsiveContainer, BarChart, Bar,
  XAxis, YAxis, Tooltip,
} from "recharts";

import { useApp } from "../context/AppContext";
import ExpenseForm from "../components/ExpenseForm";

import {
  START_DATE, money, summary, weekday,
  formatDate, monthLabel, weekRange,
  monthRange, datesBetween, filterExpenses,
  totalExpenses, getFeedback,
} from "../utils/finance";

export default function Dashboard() {
  const {
    user, users, expenses, budgets, goals, date,
  } = useApp();

  const [adding, setAdding] = useState(false);

  const totals = useMemo(
    () => summary(expenses, date),
    [expenses, date]
  );

  const month = monthRange(date);

  const budget = budgets.find(
    b => b.month === date.slice(0, 7)
  )?.amountPaise || 0;

  const budgetPercent = budget
    ? totals.monthly / budget * 100
    : 0;

  const feedback = getFeedback(expenses, budget, date);

  const daysLeft = Math.round(
    (Date.parse(month.end) - Date.parse(date)) / 86400000
  );

  const people = users.map(person => ({
    ...person,
    total: totalExpenses(filterExpenses(expenses, {
      start: month.start,
      end: date,
      userId: person._id,
    })),
  }));

  const week = weekRange(date);

  const chart = datesBetween(week.start, week.end).map(day => ({
    name: weekday(day).slice(0, 3),
    Husband: totalExpenses(expenses.filter(e =>
      e.date === day &&
      users.find(u => u._id === e.createdBy)?.role === "husband"
    )) / 100,
    Wife: totalExpenses(expenses.filter(e =>
      e.date === day &&
      users.find(u => u._id === e.createdBy)?.role === "wife"
    )) / 100,
  }));

  const recent = [...expenses]
    .sort((a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt.localeCompare(a.createdAt)
    )
    .slice(0, 5);

  const cards = [
    ["Today", totals.daily, Wallet, "purple"],
    ["This week", totals.weekly, CalendarDays, "pink"],
    ["This year", totals.yearly, CalendarRange, "blue"],
    ["Lifetime expenses", totals.cumulative, ChartNoAxesCombined, "green"],
  ];

  return (
    <div className="page-stack">

      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {weekday(date)}, {formatDate(date)}
          </span>
          <h1>Hey, {user.name}! <span>💜</span></h1>
          <p>Little choices today. Bigger dreams tomorrow.</p>
        </div>

        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={19} /> Add expense
        </button>
      </div>

      <div className="dashboard-hero-grid">
        <motion.section
          className="budget-hero"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="budget-top">
            <div>
              <span className="hero-pill">{monthLabel(date)}</span>
              <p>Total spent this month</p>
              <h2>{money(totals.monthly)}</h2>
              <small>Combined household expenses</small>
            </div>

            <div
              className="budget-ring"
              style={{
                background: `conic-gradient(
                  #ffc9e9 ${Math.min(budgetPercent, 100)}%,
                  #ffffff30 0
                )`,
              }}
            >
              <div>
                <strong>
                  {budget ? `${Math.round(budgetPercent)}%` : "—"}
                </strong>
                <small>Budget used</small>
              </div>
            </div>
          </div>

          <div className="budget-bottom">
            <div>
              <small>Monthly budget</small>
              <strong>{budget ? money(budget) : "Not set"}</strong>
            </div>
            <div>
              <small>{totals.monthly > budget && budget ? "Over budget" : "Budget remaining"}</small>
              <strong>
                {budget ? money(Math.abs(budget - totals.monthly)) : "—"}
              </strong>
            </div>
            <div>
              <small>Days after today</small>
              <strong>{daysLeft}</strong>
            </div>
          </div>

          <Link to="/settings" className="hero-link">
            Manage budget <ArrowUpRight size={17} />
          </Link>
        </motion.section>

        <section className="panel couple-panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow">TWO HEARTS, ONE TEAM</span>
              <h2>Better together</h2>
            </div>
            <span className="soft-icon pink">💗</span>
          </div>

          <p>Individual spending this month</p>

          {people.map(person => (
            <div className="person-row" key={person._id}>
              <span className={`avatar ${person.role}`}>
                {person.name[0].toUpperCase()}
              </span>
              <div className="grow">
                <strong>{person.name}</strong>
                <small>{person.role}</small>
              </div>
              <strong>{money(person.total)}</strong>
            </div>
          ))}

          <div className="split-bar">
            {people.map(person => (
              <div
                key={person._id}
                className={person.role}
                style={{
                  width: `${totals.monthly
                    ? person.total / totals.monthly * 100
                    : 50}%`,
                }}
              />
            ))}
          </div>

          <small>Shared progress, not a spending competition.</small>
        </section>
      </div>

      <div className="stats-grid">
        {cards.map(([label, amount, Icon, color]) => (
          <motion.article
            key={label}
            className="panel stat-card"
            whileHover={{ y: -3 }}
          >
            <span className={`soft-icon ${color}`}><Icon size={22} /></span>
            <p>{label}</p>
            <h2>{money(amount)}</h2>
            <small>
              {label === "Lifetime expenses"
                ? `Since ${formatDate(START_DATE)}`
                : "Combined spending"}
            </small>
          </motion.article>
        ))}
      </div>

      <section className="feedback-card">
        <span className="feedback-emoji">{feedback.emoji}</span>
        <div>
          <h3>{feedback.title}</h3>
          <p>{feedback.text}</p>
        </div>
        <Sparkles size={25} className="feedback-sparkle" />
      </section>

      <div className="dashboard-content-grid">
        <section className="panel chart-panel">
          <div className="section-heading">
            <div>
              <h2>Our week in numbers</h2>
              <p>{formatDate(week.start)} – {formatDate(week.end)}</p>
            </div>
            <span className="tag">Weekly</span>
          </div>

          <div className="chart-legend">
            <span><i className="dot husband" /> Husband</span>
            <span><i className="dot wife" /> Wife</span>
          </div>

          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <XAxis dataKey="name" tickLine={false} axisLine={false} stroke="#9b8ba9" />
                <YAxis tickLine={false} axisLine={false} stroke="#9b8ba9" width={55} />
                <Tooltip formatter={v => money(Math.round(v * 100))} />
                <Bar dataKey="Husband" fill="#9469dd" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Wife" fill="#ed92c6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel goals-preview">
          <span className="soft-icon purple"><PiggyBank /></span>
          <h2>Dreams in progress</h2>
          <p>Little contributions. Meaningful milestones.</p>

          {!goals.length && (
            <div className="empty-state">
              <span>🎯</span>
              <p>Start your first shared savings goal.</p>
            </div>
          )}

          {goals.slice(0, 3).map(goal => (
            <div className="goal-preview" key={goal._id}>
              <strong>{goal.name}</strong>
              <small>{money(goal.savedPaise)} / {money(goal.targetPaise)}</small>
              <div className="progress-track">
                <div style={{
                  width: `${Math.min(100, goal.savedPaise / goal.targetPaise * 100)}%`,
                }} />
              </div>
            </div>
          ))}

          <Link to="/settings" className="btn btn-outline">
            Manage savings goals <ArrowUpRight size={17} />
          </Link>
        </section>
      </div>

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Recent expenses</h2>
            <p>Our latest recorded transactions.</p>
          </div>
          <Link to="/records" className="text-button">View all →</Link>
        </div>

        {!recent.length && (
          <div className="empty-state">
            <Wallet size={36} />
            <h3>Ready for your first expense?</h3>
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={17} /> Add first expense
            </button>
          </div>
        )}

        {recent.map(expense => {
          const person = users.find(u => u._id === expense.createdBy);

          return (
            <article className="transaction-row" key={expense._id}>
              <span className="soft-icon purple"><Wallet size={19} /></span>
              <div className="grow">
                <strong>{expense.description || expense.category}</strong>
                <small>{expense.category} · {person?.name} · {formatDate(expense.date)}</small>
              </div>
              <strong>{money(expense.amountPaise)}</strong>
            </article>
          );
        })}
      </section>

      {adding && <ExpenseForm onClose={() => setAdding(false)} />}
    </div>
  );
}
