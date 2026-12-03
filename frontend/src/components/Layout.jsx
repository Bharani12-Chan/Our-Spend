
import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";

import {
  HeartHandshake, LayoutDashboard,
  CalendarDays, ChartPie, Settings,
  Moon, Sun, Plus, LogOut, RefreshCw,
} from "lucide-react";

import toast from "react-hot-toast";

import { useApp } from "../context/AppContext";
import { mockMode } from "../services/api";
import ExpenseForm from "./ExpenseForm";

const links = [
  ["/", "Overview", LayoutDashboard],
  ["/records", "Records", CalendarDays],
  ["/insights", "Insights", ChartPie],
  ["/settings", "Settings", Settings],
];

export default function Layout() {
  const {
    user, theme, toggleTheme, logout, refresh,
  } = useApp();

  const [adding, setAdding] = useState(false);

  async function handleLogout() {
    try {
      await logout();
      toast.success("See you again! 💜");
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function sync() {
    try {
      await refresh();
      toast.success("Records refreshed.");
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-icon">
            <HeartHandshake size={25} />
          </span>
          <div>
            <h2>ourspend<span>.</span></h2>
            <small>Life together. Money together.</small>
          </div>
        </NavLink>

        <span className="nav-label">WORKSPACE</span>

        <nav className="side-nav">
          {links.map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-note">
          <span>💜</span>
          <h3>Small steps, big dreams.</h3>
          <p>Every little saving matters.</p>
        </div>

        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={19} /> Add Expense
        </button>

        <div className="sidebar-bottom">
          <button className="nav-link" onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>

          <button className="nav-link" onClick={handleLogout}>
            <LogOut size={19} /> Sign out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <NavLink to="/" className="mobile-brand">
            <HeartHandshake size={24} /> ourspend.
          </NavLink>

          <div className="topbar-greeting">
            <strong>Our shared workspace</strong>
            <small>Building a better future together.</small>
          </div>

          <div className="topbar-actions">
            <button
              className="icon-button"
              aria-label="Refresh records"
              onClick={sync}
            >
              <RefreshCw size={18} />
            </button>

            <button
              className="icon-button"
              aria-label="Switch theme"
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <NavLink to="/settings" className="profile-chip">
              <span className={`avatar ${user.role}`}>
                {user.name[0].toUpperCase()}
              </span>
              <div className="profile-name">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </div>
            </NavLink>
          </div>
        </header>

        {mockMode && (
          <div className="demo-banner">
            Demo mode · Records are stored in this browser only.
          </div>
        )}

        <main className="workspace">
          <Outlet />
        </main>

        <footer className="app-footer">
          Made for two. Built for a better tomorrow. 💜
        </footer>
      </div>

      <button
        className="mobile-add"
        aria-label="Add expense"
        onClick={() => setAdding(true)}
      >
        <Plus size={27} />
      </button>

      <nav className="bottom-nav">
        {links.map(([path, label, Icon]) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
          >
            <Icon size={21} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {adding && (
        <ExpenseForm onClose={() => setAdding(false)} />
      )}
    </div>
  );
}
