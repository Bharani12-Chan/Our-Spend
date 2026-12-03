
import { useState, useRef } from "react";

import {
  HeartHandshake, PiggyBank, Sparkles,
  Moon, Sun, Eye, EyeOff, ArrowRight,
  ShieldCheck, Wallet, Heart,
} from "lucide-react";

import { motion } from "framer-motion";
import toast from "react-hot-toast";

import { useApp } from "../context/AppContext";
import { mockMode, DEMO_ACCOUNTS } from "../services/api";

export default function Login() {
  const { login, theme, toggleTheme } = useApp();

  const [role, setRole] = useState("husband");
  const [email, setEmail] = useState(
    mockMode ? DEMO_ACCOUNTS[0].email : ""
  );

  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lock = useRef(false);

  function selectRole(value) {
    setRole(value);
    setEmail(
      mockMode
        ? DEMO_ACCOUNTS.find(a => a.role === value).email
        : ""
    );
    setPassword("");
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");

    try {
      await login({ email, password });
      toast.success("Welcome back, Dream Team! 💜");
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <div className="brand">
          <span className="brand-icon">
            <HeartHandshake size={27} />
          </span>
          <div>
            <h2>ourspend<span>.</span></h2>
            <small>Our money. Our future.</small>
          </div>
        </div>

        <button className="icon-button" aria-label="Switch theme" onClick={toggleTheme}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
      </header>

      <main className="login-grid">
        <motion.section
          className="login-hero"
          initial={{ opacity: 0, x: -15 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <span className="hero-pill">
            <Sparkles size={16} /> MADE FOR TWO
          </span>

          <h1>
            Two hearts.
            <br />
            One budget.
            <br />
            <span>Infinite dreams.</span>
          </h1>

          <p>
            Make money management a beautiful part of
            your journey together.
          </p>

          <div className="login-illustration">
            <span className="floating-heart">💗</span>
            <div className="piggy-orbit">
              <PiggyBank size={118} strokeWidth={1.2} />
            </div>
            <span className="floating-coin">₹</span>
            <div className="floating-card">
              <Heart size={18} />
              Better together
            </div>
          </div>

          <div className="login-benefits">
            <span><Wallet size={17} /> Track together</span>
            <span><Sparkles size={17} /> Save smarter</span>
            <span><ShieldCheck size={17} /> Shared goals</span>
          </div>
        </motion.section>

        <motion.section
          className="login-card panel"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <span className="eyebrow">WELCOME HOME</span>
          <h2>Let's grow together.</h2>
          <p>Sign in to your personal money space.</p>

          <div className="role-options">
            {["husband", "wife"].map(value => (
              <button
                type="button"
                key={value}
                disabled={busy}
                aria-pressed={role === value}
                className={`role-option ${role === value ? "selected" : ""}`}
                onClick={() => selectRole(value)}
              >
                <span className={`avatar ${value}`}>
                  {value === "husband" ? "H" : "W"}
                </span>
                <strong>{value === "husband" ? "Husband" : "Wife"}</strong>
              </button>
            ))}
          </div>

          <form className="form-stack" onSubmit={submit}>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </label>

            <label>
              Password
              <div className="password-field">
                <input
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Toggle password visibility"
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </label>

            {error && <div className="error-box" role="alert">{error}</div>}

            <button className="btn btn-primary full" disabled={busy}>
              {busy ? "Signing in..." : "Enter our workspace"}
              <ArrowRight size={18} />
            </button>
          </form>

          {mockMode && (
            <div className="demo-info">
              <strong>Frontend testing mode</strong>
              <p>Demo password: <code>Demo@123</code></p>
              <button
                className="text-button"
                onClick={() => setPassword("Demo@123")}
              >
                Fill demo password
              </button>
              <small>Use sample expenses only until secure backend integration.</small>
            </div>
          )}

          <p className="login-quote">
            “It's not about who spends more.
            It's about growing together.”
          </p>
        </motion.section>
      </main>
    </div>
  );
}
