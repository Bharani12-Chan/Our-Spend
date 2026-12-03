
import { useState } from "react";

import {
  PiggyBank, Target, UserRound,
  Moon, Sun, Plus, Trash2, LogOut,
} from "lucide-react";

import toast from "react-hot-toast";

import { useApp } from "../context/AppContext";

import {
  START_DATE, money, toPaise,
  monthLabel, formatDate, monthRange,
  totalExpenses, filterExpenses,
} from "../utils/finance";

function GoalCard({ goal }) {
  const { updateGoal, deleteGoal } = useApp();

  const [saved, setSaved] = useState(
    String(goal.savedPaise / 100)
  );

  const [name, setName] = useState(goal.name);
  const [target, setTarget] = useState(String(goal.targetPaise / 100));
  const [busy, setBusy] = useState(false);

  async function update(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);

    try {
      await updateGoal(goal._id, {
        name,
        targetPaise: toPaise(target),
        savedPaise: Number(saved) === 0 ? 0 : toPaise(saved),
      });

      toast.success("Savings goal updated! 💜");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !confirm("Remove this savings goal?")) return;

    setBusy(true);

    try {
      await deleteGoal(goal._id);
      toast.success("Goal removed.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const percentage = goal.savedPaise / goal.targetPaise * 100;

  return (
    <article className="goal-card">
      <div className="section-heading">
        <span className="soft-icon purple"><Target /></span>

        <button className="icon-button danger" aria-label="Delete goal" disabled={busy} onClick={remove}>
          <Trash2 size={17} />
        </button>
      </div>

      <h3>{goal.name}</h3>
      <h2>{money(goal.savedPaise)}</h2>
      <small>Target: {money(goal.targetPaise)}</small>

      <div className="progress-track">
        <div style={{ width: `${Math.min(100, percentage)}%` }} />
      </div>

      <p>
        {percentage >= 100
          ? "🏆 Dream achieved! Well done, team."
          : `${percentage.toFixed(1)}% achieved`}
      </p>

      <form className="form-stack top-space" onSubmit={update}>
        <label>
          Goal name
          <input value={name} maxLength={100} required onChange={e => setName(e.target.value)} />
        </label>
        <label>
          Target amount (₹)
          <input inputMode="decimal" value={target} required onChange={e => setTarget(e.target.value)} />
        </label>
        <label>
          Total amount saved (₹)
          <input inputMode="decimal" value={saved} required onChange={e => setSaved(e.target.value)} />
        </label>
        <button className="btn btn-outline" disabled={busy}>
          Update goal
        </button>
      </form>
    </article>
  );
}

export default function Settings() {
  const {
    user, budgets, goals, expenses, date,
    theme, toggleTheme, logout,
    updateProfile, saveBudget, addGoal,
  } = useApp();

  const [name, setName] = useState(user.name);
  const [month, setMonth] = useState(date.slice(0, 7));
  const [budget, setBudget] = useState(
    String((budgets.find(b => b.month === month)?.amountPaise || 0) / 100)
  );
  const [goalName, setGoalName] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);

  async function perform(action, message) {
    if (busy) return false;
    setBusy(true);

    try {
      await action();
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function changeMonth(value) {
    if (!value || value < START_DATE.slice(0, 7)) return;

    setMonth(value);
    setBudget(String(
      (budgets.find(b => b.month === value)?.amountPaise || 0) / 100
    ));
  }

  const activeBudget =
    budgets.find(b => b.month === month)?.amountPaise || 0;

  const spent = totalExpenses(
    filterExpenses(expenses, monthRange(`${month}-01`))
  );

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">MAKE IT YOURS</span>
          <h1>Our little plans</h1>
          <p>Set goals, create budgets and personalize your space.</p>
        </div>
      </div>

      <div className="dashboard-content-grid">
        <section className="panel">
          <span className="soft-icon purple"><PiggyBank /></span>
          <h2>Monthly budget</h2>
          <p>Give every month a shared spending plan.</p>

          <form className="form-stack top-space" onSubmit={e => {
            e.preventDefault();

            perform(
              () => saveBudget(
                month,
                Number(budget) === 0 ? 0 : toPaise(budget)
              ),
              "Monthly budget saved!"
            );
          }}>
            <label>
              Select month
              <input
                type="month"
                min={START_DATE.slice(0, 7)}
                value={month}
                onChange={e => changeMonth(e.target.value)}
                required
              />
            </label>

            <label>
              Monthly spending limit (₹)
              <input
                value={budget}
                inputMode="decimal"
                required
                onChange={e => setBudget(e.target.value)}
              />
            </label>

            <small>Set the budget to zero to remove the limit.</small>

            <button className="btn btn-primary" disabled={busy}>Save budget</button>
          </form>

          <div className="settings-summary">
            <strong>{monthLabel(`${month}-01`)}</strong>
            <p>Recorded expenses: {money(spent)}</p>
            <p>Budget: {activeBudget ? money(activeBudget) : "Not set"}</p>

            {activeBudget > 0 && (
              <>
                <div className="progress-track">
                  <div style={{
                    width: `${Math.min(100, spent / activeBudget * 100)}%`,
                  }} />
                </div>
                <strong>
                  {money(Math.abs(activeBudget - spent))}
                  {" "}{spent > activeBudget ? "over budget" : "remaining"}
                </strong>
              </>
            )}
          </div>
        </section>

        <section className="panel">
          <span className="soft-icon pink"><Target /></span>
          <h2>Create a shared dream</h2>
          <p>A vacation? A new home? An emergency fund?</p>

          <form className="form-stack top-space" onSubmit={async e => {
            e.preventDefault();

            const ok = await perform(
              () => addGoal({
                name: goalName,
                targetPaise: toPaise(target),
              }),
              "New dream added! ✨"
            );

            if (ok) {
              setGoalName("");
              setTarget("");
            }
          }}>
            <label>
              Savings goal name
              <input
                value={goalName}
                maxLength={100}
                required
                placeholder="Our dream vacation"
                onChange={e => setGoalName(e.target.value)}
              />
            </label>
            <label>
              Target amount (₹)
              <input inputMode="decimal" value={target} required onChange={e => setTarget(e.target.value)} />
            </label>
            <button className="btn btn-primary" disabled={busy}>
              <Plus size={18} /> Create savings goal
            </button>
          </form>
        </section>
      </div>

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Our savings goals</h2>
            <p>Update the total amount saved towards each dream.</p>
          </div>
          <span className="tag">{goals.length} goals</span>
        </div>

        {goals.length ? (
          <div className="goal-grid">
            {goals.map(goal => <GoalCard key={goal._id} goal={goal} />)}
          </div>
        ) : <div className="empty-state"><span>🎯</span><p>No savings goals yet.</p></div>}

        <small>
          Savings amounts are manually recorded, not linked to bank balances.
        </small>
      </section>

      <div className="dashboard-content-grid">
        <section className="panel">
          <span className="soft-icon purple"><UserRound /></span>
          <h2>My profile</h2>

          <form className="form-stack top-space" onSubmit={e => {
            e.preventDefault();

            perform(
              () => updateProfile({ name }),
              "Profile updated."
            );
          }}>
            <label>
              Display name
              <input value={name} required maxLength={50} onChange={e => setName(e.target.value)} />
            </label>
            <label>
              Email
              <input value={user.email} readOnly />
            </label>
            <label>
              Account
              <input value={user.role} readOnly />
            </label>
            <button className="btn btn-primary" disabled={busy}>Save profile</button>
          </form>
        </section>

        <section className="panel">
          <h2>Appearance</h2>
          <p>Choose the look you love.</p>

          <div className="theme-options top-space">
            <button className={`theme-choice light-preview ${theme === "light" ? "selected" : ""}`}
              onClick={() => theme !== "light" && toggleTheme()}>
              <Sun /> Light mode
            </button>
            <button className={`theme-choice dark-preview ${theme === "dark" ? "selected" : ""}`}
              onClick={() => theme !== "dark" && toggleTheme()}>
              <Moon /> Dark mode
            </button>
          </div>

          <div className="settings-summary">
            <small>Tracking since</small>
            <h3>{formatDate(START_DATE)}</h3>
            <p>Currency: Indian Rupee (INR)</p>
            <p>Time zone: Asia/Kolkata</p>
            <p>Week: Monday – Sunday</p>
          </div>

          <button className="btn btn-danger top-space" onClick={() =>
            perform(logout, "See you again! 💜")
          }>
            <LogOut size={17} /> Sign out
          </button>
        </section>
      </div>
    </div>
  );
}
