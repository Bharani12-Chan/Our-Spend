
import { useState, useMemo } from "react";

import {
  ChevronLeft, ChevronRight, Plus,
  Download, Pencil, Trash2, Search, CalendarDays,
} from "lucide-react";

import toast from "react-hot-toast";

import { useApp } from "../context/AppContext";
import ExpenseForm from "../components/ExpenseForm";

import {
  START_DATE, CATEGORIES, PAYMENT_METHODS,
  money, formatDate, weekday, monthLabel,
  monthRange, getCalendar, addMonths,
  filterExpenses, totalExpenses, exportCSV,
} from "../utils/finance";

export default function Records() {
  const {
    expenses, users, user, date, deleteExpense,
  } = useApp();

  const [month, setMonth] = useState(
    monthRange(date).start
  );

  const [selected, setSelected] = useState("");
  const [person, setPerson] = useState("");
  const [category, setCategory] = useState("");
  const [payment, setPayment] = useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const range = monthRange(month);

  const cells = getCalendar(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7))
  );

  const rows = useMemo(() =>
    filterExpenses(expenses, {
      start: selected || range.start,
      end: selected || range.end,
      userId: person,
      category,
      paymentMethod: payment,
      search,
    }).sort((a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt.localeCompare(a.createdAt)
    ),
    [expenses, selected, month, person, category, payment, search]
  );

  const daily = useMemo(() => {
    const result = {};

    for (const expense of expenses) {
      result[expense.date] =
        (result[expense.date] || 0) + expense.amountPaise;
    }

    return result;
  }, [expenses]);

  const pageSize = 15;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pages);

  const shown = rows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  function navigateMonth(amount) {
    const next = addMonths(month, amount);

    if (next < monthRange(START_DATE).start ||
        next > monthRange(date).start) return;

    setMonth(next);
    setSelected("");
    setPage(1);
  }

  async function remove(expense) {
    if (busy || !confirm("Delete this expense permanently?")) return;

    setBusy(true);

    try {
      await deleteExpense(expense._id);
      toast.success("Expense deleted.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  function clearFilters() {
    setSelected("");
    setPerson("");
    setCategory("");
    setPayment("");
    setSearch("");
    setPage(1);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">EVERY DAY MATTERS</span>
          <h1>Our expense diary</h1>
          <p>Every little detail, all in one place.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setModal({ initialDate: selected || date })}
        >
          <Plus size={19} /> Add expense
        </button>
      </div>

      <section className="panel calendar-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">EXPENSE CALENDAR</span>
            <h2>{monthLabel(month)}</h2>
          </div>

          <div className="button-row">
            <button
              className="icon-button"
              aria-label="Previous month"
              disabled={month <= monthRange(START_DATE).start}
              onClick={() => navigateMonth(-1)}
            >
              <ChevronLeft />
            </button>

            <button
              className="btn btn-outline"
              onClick={() => {
                setMonth(monthRange(date).start);
                setSelected(date);
                setPage(1);
              }}
            >
              Today
            </button>

            <button
              className="icon-button"
              aria-label="Next month"
              disabled={month >= monthRange(date).start}
              onClick={() => navigateMonth(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>

        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => (
            <div className="calendar-weekday" key={day}>{day}</div>
          ))}

          {cells.map((day, index) =>
            day ? (
              <button
                type="button"
                key={day}
                disabled={day < START_DATE || day > date}
                aria-label={`${formatDate(day)}: ${money(daily[day] || 0)}`}
                aria-pressed={selected === day}
                className={[
                  "calendar-day",
                  day === date ? "today" : "",
                  day === selected ? "selected" : "",
                ].join(" ")}
                onClick={() => {
                  setSelected(day === selected ? "" : day);
                  setPage(1);
                }}
              >
                <strong>{Number(day.slice(8))}</strong>
                {day >= START_DATE && day <= date && (
                  <small>{money(daily[day] || 0)}</small>
                )}
                {daily[day] > 0 && <i className="calendar-dot" />}
              </button>
            ) : <div className="calendar-blank" key={`blank-${index}`} />
          )}
        </div>

        <div className="section-heading calendar-summary">
          <p>Select a date to view its expense records.</p>
          <strong>
            Month total: {money(totalExpenses(filterExpenses(expenses, range)))}
          </strong>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>
              {selected
                ? `${weekday(selected)}, ${formatDate(selected)}`
                : monthLabel(month)}
            </h2>
            <p>{rows.length} matching transactions</p>
          </div>

          <button
            className="btn btn-outline"
            onClick={() => exportCSV(rows, users)}
            disabled={!rows.length}
          >
            <Download size={17} /> Export CSV
          </button>
        </div>

        <div className="filter-grid">
          <label>
            <span><Search size={15} /> Search</span>
            <input value={search} onChange={e => {
              setSearch(e.target.value); setPage(1);
            }} placeholder="Description or category" />
          </label>

          <label>
            Person
            <select value={person} onChange={e => {
              setPerson(e.target.value); setPage(1);
            }}>
              <option value="">Both people</option>
              {users.map(u => <option value={u._id} key={u._id}>{u.name}</option>)}
            </select>
          </label>

          <label>
            Category
            <select value={category} onChange={e => {
              setCategory(e.target.value); setPage(1);
            }}>
              <option value="">All categories</option>
              {CATEGORIES.map(v => <option key={v}>{v}</option>)}
            </select>
          </label>

          <label>
            Payment
            <select value={payment} onChange={e => {
              setPayment(e.target.value); setPage(1);
            }}>
              <option value="">All methods</option>
              {PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}
            </select>
          </label>
        </div>

        <div className="record-summary">
          <div>
            <small>Filtered total</small>
            <h2>{money(totalExpenses(rows))}</h2>
          </div>
          {users.map(u => (
            <div key={u._id}>
              <small>{u.name}</small>
              <strong>
                {money(totalExpenses(rows.filter(e => e.createdBy === u._id)))}
              </strong>
            </div>
          ))}
          <button className="text-button" onClick={clearFilters}>Clear filters</button>
        </div>

        {!rows.length ? (
          <div className="empty-state">
            <CalendarDays size={35} />
            <h3>No expenses recorded here.</h3>
            <p>Add a transaction or change your filters.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {["Date", "Person", "Category / Note", "Payment", "Type", "Amount", "Actions"].map(v => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map(e => {
                  const owner = users.find(u => u._id === e.createdBy);

                  return (
                    <tr key={e._id}>
                      <td>{formatDate(e.date)}<small>{weekday(e.date)}</small></td>
                      <td><span className={`person-tag ${owner?.role}`}>{owner?.name}</span></td>
                      <td><strong>{e.category}</strong><small>{e.description}</small></td>
                      <td>{e.paymentMethod}</td>
                      <td><span className="tag">{e.expenseType}</span></td>
                      <td><strong>{money(e.amountPaise)}</strong></td>
                      <td>
                        {e.createdBy === user._id ? (
                          <div className="button-row">
                            <button className="icon-button" aria-label="Edit expense" onClick={() => setModal({ expense: e })}>
                              <Pencil size={16} />
                            </button>
                            <button className="icon-button danger" disabled={busy} aria-label="Delete expense" onClick={() => remove(e)}>
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : <small>View only</small>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <button className="btn btn-outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <small>Page {currentPage} of {pages}</small>
          <button className="btn btn-outline" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>
      </section>

      {modal && (
        <ExpenseForm {...modal} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
