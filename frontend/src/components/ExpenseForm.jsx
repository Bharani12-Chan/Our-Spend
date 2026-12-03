
import { useEffect, useRef, useState } from "react";
import { X, Wallet, CalendarDays } from "lucide-react";
import toast from "react-hot-toast";

import { useApp } from "../context/AppContext";

import {
  START_DATE, CATEGORIES, PAYMENT_METHODS,
  EXPENSE_TYPES, toPaise, formatDate, weekday,
} from "../utils/finance";

export default function ExpenseForm({
  expense = null,
  initialDate,
  onClose,
}) {
  const {
    user, date, addExpense, updateExpense,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const dialog = useRef(null);

  const [form, setForm] = useState({
    date: expense?.date || initialDate || date,
    amount: expense ? String(expense.amountPaise / 100) : "",
    category: expense?.category || "Groceries",
    description: expense?.description || "",
    paymentMethod: expense?.paymentMethod || "UPI",
    expenseType: expense?.expenseType || "Need",
  });

  useEffect(() => {
    const previous = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();

    function keyboard(e) {
      if (e.key === "Escape" && !lock.current) onClose();

      if (e.key === "Tab") {
        const nodes = [...dialog.current.querySelectorAll(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)"
        )];

        const first = nodes[0];
        const last = nodes.at(-1);

        if (e.shiftKey &&
            [first, dialog.current].includes(document.activeElement)) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener("keydown", keyboard);

    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", keyboard);
      previous?.focus();
    };
  }, []);

  function update(e) {
    setForm(old => ({
      ...old,
      [e.target.name]: e.target.value,
    }));
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");

    try {
      const { amount, ...rest } = form;

      const values = {
        ...rest,
        amountPaise: toPaise(amount),
      };

      if (expense) {
        await updateExpense(expense._id, values);
      } else {
        await addExpense(values);
      }

      toast.success(
        expense ? "Expense updated!" : "Expense recorded! ✨"
      );

      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => !busy && onClose()}
    >
      <section
        className="modal"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="section-heading">
          <div>
            <span className="eyebrow">EVERY RUPEE COUNTS</span>
            <h2 id="expense-title">
              {expense ? "Edit expense" : "New expense"}
            </h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        <div className="recorded-by">
          <span className={`avatar ${user.role}`}>
            {user.name[0].toUpperCase()}
          </span>
          <div>
            <small>Recorded by</small>
            <strong>{user.name}</strong>
          </div>
        </div>

        <form className="form-stack" onSubmit={submit}>
          <label className="amount-label">
            Expense amount
            <div className="amount-input">
              <span>₹</span>
              <input
                name="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={form.amount}
                onChange={update}
                required
              />
              <Wallet size={25} />
            </div>
          </label>

          <label>
            Expense date
            <input
              type="date"
              name="date"
              min={START_DATE}
              max={date}
              value={form.date}
              onChange={update}
              required
            />
            {form.date && (
              <small>
                <CalendarDays size={14} /> {weekday(form.date)},
                {" "}{formatDate(form.date)}
              </small>
            )}
          </label>

          <div className="form-grid">
            <label>
              Category
              <select name="category" value={form.category} onChange={update}>
                {CATEGORIES.map(v => <option key={v}>{v}</option>)}
              </select>
            </label>

            <label>
              Payment method
              <select name="paymentMethod" value={form.paymentMethod} onChange={update}>
                {PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}
              </select>
            </label>
          </div>

          <label>
            Description / Note
            <textarea
              name="description"
              value={form.description}
              onChange={update}
              maxLength={250}
              placeholder="What did you spend on?"
              rows={3}
            />
          </label>

          <label>Was it a need or a want?</label>

          <div className="choice-grid">
            {EXPENSE_TYPES.map(type => (
              <button
                type="button"
                key={type}
                aria-pressed={form.expenseType === type}
                className={`choice ${form.expenseType === type ? "selected" : ""}`}
                onClick={() => setForm(old => ({
                  ...old, expenseType: type,
                }))}
              >
                {type === "Need" ? "🌱" : "💖"} {type}
              </button>
            ))}
          </div>

          {error && <div className="error-box" role="alert">{error}</div>}

          <button className="btn btn-primary full" disabled={busy}>
            {busy ? "Saving..." : expense ? "Update expense" : "Save expense"}
          </button>
        </form>
      </section>
    </div>
  );
}
