import { useEffect, useState } from "react";
import { Redirect, Route, Switch, useLocation } from "wouter";
import http from "../shared/api/httpClient";
import AppLayout from "./AppLayout";
import AuthPage from "../features/auth/AuthPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [, navigate] = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("wellflow_token");
    const onUnauthorized = () => {
      setUser(null);
      navigate("/login");
    };
    window.addEventListener("wellflow:unauthorized", onUnauthorized);
    if (!token) {
      setChecking(false);
    } else {
      http.get("/auth/me")
        .then(({ data }) => setUser(data.user))
        .catch(() => localStorage.removeItem("wellflow_token"))
        .finally(() => setChecking(false));
    }
    return () => window.removeEventListener("wellflow:unauthorized", onUnauthorized);
  }, [navigate]);

  if (checking) return <div className="app-loading"><span className="spinner" /> Getting your workspace ready…</div>;

  return (
    <Switch>
      <Route path="/login">{user ? <Redirect to="/" /> : <AuthPage onAuthenticated={setUser} />}</Route>
      <Route>{user ? <AppLayout user={user} onLogout={() => { localStorage.removeItem("wellflow_token"); setUser(null); }} /> : <Redirect to="/login" />}</Route>
    </Switch>
  );
}
