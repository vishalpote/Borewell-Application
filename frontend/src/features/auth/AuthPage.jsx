import { useState } from "react";
import {
  Activity, ArrowRight, CheckCircle2, Eye, EyeOff, Hash, KeyRound,
  LoaderCircle, LogIn, Mail, ShieldCheck, Sparkles, Store, User, UserPlus,
} from "lucide-react";
import http from "../../shared/api/httpClient";
import { ThemeToggle } from "../../shared/theme/ThemeToggle";
import {
  EMAIL_REGEX,
  isValidLoginIdentifier,
  isValidUsername,
} from "../../shared/utils/userCode";

const INITIAL_SIGNUP = {
  shopName: "",
  name: "",
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [signupForm, setSignupForm] = useState(INITIAL_SIGNUP);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    if (nextMode === "signup") setNotice("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const updateLogin = (event) => {
    const { name, value } = event.target;
    setLoginForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const updateSignup = (event) => {
    const { name, value } = event.target;
    setSignupForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    const loginId = loginForm.username.trim().toLowerCase();
    if (!loginId) {
      setError("Enter your username, email, or user code.");
      return;
    }
    if (!isValidLoginIdentifier(loginId)) {
      setError("Enter a valid username, email, or user code (e.g. X001).");
      return;
    }
    if (!loginForm.password) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = await http.post("/auth/login", {
        username: loginId,
        password: loginForm.password,
      });
      localStorage.setItem("wellflow_token", data.token);
      onAuthenticated(data.user);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    const shopName = signupForm.shopName.trim();
    const name = signupForm.name.trim();
    const username = signupForm.username.trim().toLowerCase();
    const email = signupForm.email.trim().toLowerCase();

    if (shopName.length < 2) {
      setError("Shop name must be at least 2 characters.");
      return;
    }
    if (name.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!isValidUsername(username)) {
      setError("Username must be 3–50 characters using letters, numbers, dots, underscores, or hyphens.");
      return;
    }
    if (email && !EMAIL_REGEX.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (signupForm.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (signupForm.password !== signupForm.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data } = await http.post("/auth/signup", {
        shopName,
        name,
        username,
        email: email || null,
        password: signupForm.password,
      });
      const createdUser = data.user;
      setLoginForm({ username: createdUser.username || username, password: "" });
      setSignupForm(INITIAL_SIGNUP);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setMode("login");
      setNotice(
        `Account created! Your User Code is ${createdUser.userCode}. Sign in below with your username and password.`,
      );
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-decoration decor-one" />
      <div className="auth-decoration decor-two" />
      <section className="auth-story">
        <div className="auth-brand">
          <div className="brand-mark"><Activity size={21} strokeWidth={2.5} /></div>
          <strong>wellflow<span>.</span></strong>
        </div>
        <div className="auth-story-body">
          <div className="auth-kicker"><Sparkles size={14} /> CODE-SCOPED WORKSPACE</div>
          <h1>Good work deserves<br />a <em>clear flow.</em></h1>
          <p>
            Every user gets an auto-incremented 4-character workspace code linking all materials, quotations, invoices, and GST reports securely.
          </p>
          <div className="auth-feature">
            <div className="feature-check"><KeyRound size={17} /></div>
            <div>
              <strong>Sequential User Code (X001, X002…)</strong>
              <span>Generated automatically by the server as each new user registers so every shop&apos;s data stays cleanly isolated.</span>
            </div>
          </div>
        </div>
        <div className="auth-story-foot">SIMPLE TOOLS. STRONGER BUSINESS.</div>
      </section>

      <section className="auth-panel">
        <div className="auth-theme-bar"><ThemeToggle variant="pill" /></div>
        <div className={`auth-form-wrap ${mode === "signup" ? "auth-form-wrap-wide" : ""}`}>
          <div className="mobile-auth-brand">
            <div className="brand-mark"><Activity size={19} /></div>
            <strong>wellflow<span>.</span></strong>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              <LogIn size={15} /> Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={`auth-tab ${mode === "signup" ? "active" : ""}`}
              onClick={() => switchMode("signup")}
            >
              <UserPlus size={15} /> Sign Up
            </button>
          </div>

          <div className="form-eyebrow">{mode === "signup" ? "NEW USER REGISTRATION" : "EXISTING USER"}</div>
          <h2>{mode === "signup" ? "Create your account" : "Sign in to your shop"}</h2>
          <p className="auth-subtitle">
            {mode === "signup"
              ? "Register your account first so the server assigns your sequential User Code."
              : "Enter your username and password to open your shop workspace."}
          </p>

          {notice && (
            <div className="form-success" role="status">
              <CheckCircle2 size={16} />
              <span>{notice}</span>
            </div>
          )}
          {error && <div className="form-error" role="alert">{error}</div>}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="auth-form">
              <label className="field-label">
                Username
                <div className="input-wrap input-with-icon">
                  <User size={16} className="auth-input-icon" />
                  <input
                    name="username"
                    required
                    minLength={3}
                    maxLength={254}
                    value={loginForm.username}
                    onChange={updateLogin}
                    placeholder="e.g. username, email, or X001"
                    autoComplete="username"
                  />
                </div>
              </label>

              <label className="field-label">
                Password
                <div className="input-wrap input-with-icon password-wrap">
                  <KeyRound size={16} className="auth-input-icon" />
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={loginForm.password}
                    onChange={updateLogin}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              <button className="auth-submit" disabled={busy}>
                {busy ? <><LoaderCircle className="spin" size={18} /> Signing in…</> : <>Sign in <ArrowRight size={17} /></>}
              </button>

              <div className="auth-switch-row">
                <span>New user?</span>
                <button type="button" className="auth-switch-link" onClick={() => switchMode("signup")}>
                  Create an account first
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="auth-form">
              <div className="auth-code-preview">
                <div className="auth-code-icon"><Hash size={16} /></div>
                <div className="auth-code-copy">
                  <span className="auth-code-label">AUTO-ASSIGNED USER CODE</span>
                  <div className="auth-code-value-row">
                    <strong>X001 · X002 · …</strong>
                    <small>Next sequential code assigned automatically by the server</small>
                  </div>
                </div>
              </div>

              <div className="auth-row-2">
                <label className="field-label">
                  Shop name *
                  <div className="input-wrap input-with-icon">
                    <Store size={15} className="auth-input-icon" />
                    <input
                      name="shopName"
                      required
                      minLength={2}
                      maxLength={160}
                      value={signupForm.shopName}
                      onChange={updateSignup}
                      placeholder="e.g. Shree Sai Borewell"
                      autoComplete="organization"
                    />
                  </div>
                </label>

                <label className="field-label">
                  Full name *
                  <div className="input-wrap input-with-icon">
                    <User size={15} className="auth-input-icon" />
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={120}
                      value={signupForm.name}
                      onChange={updateSignup}
                      placeholder="Your full name"
                      autoComplete="name"
                    />
                  </div>
                </label>
              </div>

              <div className="auth-row-2">
                <label className="field-label">
                  Username *
                  <div className="input-wrap input-with-icon">
                    <User size={15} className="auth-input-icon" />
                    <input
                      name="username"
                      required
                      minLength={3}
                      maxLength={50}
                      value={signupForm.username}
                      onChange={updateSignup}
                      placeholder="Choose a username"
                      autoComplete="username"
                    />
                  </div>
                </label>

                <label className="field-label">
                  Email (optional)
                  <div className="input-wrap input-with-icon">
                    <Mail size={15} className="auth-input-icon" />
                    <input
                      name="email"
                      type="email"
                      maxLength={254}
                      value={signupForm.email}
                      onChange={updateSignup}
                      placeholder="you@yourshop.in"
                      autoComplete="email"
                    />
                  </div>
                </label>
              </div>

              <div className="auth-row-2">
                <label className="field-label">
                  Password *
                  <div className="input-wrap input-with-icon password-wrap">
                    <KeyRound size={15} className="auth-input-icon" />
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      value={signupForm.password}
                      onChange={updateSignup}
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <label className="field-label">
                  Confirm password *
                  <div className="input-wrap input-with-icon password-wrap">
                    <KeyRound size={15} className="auth-input-icon" />
                    <input
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      value={signupForm.confirmPassword}
                      onChange={updateSignup}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
              </div>

              <button className="auth-submit" disabled={busy}>
                {busy ? <><LoaderCircle className="spin" size={18} /> Creating account…</> : <>Create account <ArrowRight size={17} /></>}
              </button>

              <div className="auth-switch-row">
                <span>Already have an account?</span>
                <button type="button" className="auth-switch-link" onClick={() => switchMode("login")}>
                  Sign in here
                </button>
              </div>
            </form>
          )}

          <div className="auth-privacy">
            <ShieldCheck size={15} /> All transactions and materials are isolated by your User Code.
          </div>
        </div>
        <div className="auth-panel-foot">© {new Date().getFullYear()} WellFlow <span>·</span> Built for independent businesses</div>
      </section>
    </div>
  );
}
