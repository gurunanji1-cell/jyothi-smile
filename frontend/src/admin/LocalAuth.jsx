import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { LogOut, ShieldCheck, KeyRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { API } from "@/lib/api";

export const LOCAL_AUTH = process.env.REACT_APP_AUTH_MODE === "local";

const localHttp = axios.create({ baseURL: API, withCredentials: true, headers: { "X-TDC": "1" } });
const IDLE_MS = 15 * 60 * 1000;
const errText = (e) => e.response?.data?.detail || "Something went wrong. Please try again.";

export function useLocalAdminApi() {
  return useCallback(async (method, url, data, extra = {}) => {
    try {
      return (await localHttp({ method, url, data, ...extra })).data;
    } catch (e) {
      if (e.response?.status === 401) window.location.assign("/sign-in?reason=expired");
      throw e;
    }
  }, []);
}

const signOut = (reason = "") =>
  localHttp.post("/auth/logout").finally(() => window.location.assign(`/sign-in${reason ? `?reason=${reason}` : ""}`));

export function useLocalIdleLogout() {
  useEffect(() => {
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => signOut("idle"), IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, []);
}

export const LocalAccountButton = () => (
  <button onClick={() => signOut()} data-testid="admin-signout-btn"
    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
    <LogOut className="h-4 w-4" /> Sign out
  </button>
);

export function LocalAdminGate({ children }) {
  const [state, setState] = useState("loading");
  useEffect(() => {
    localHttp.get("/auth/me").then((r) => setState(r.data.authenticated ? "in" : "out")).catch(() => setState("out"));
  }, []);
  if (state === "loading") return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" data-testid="admin-loading">Loading dashboard…</div>;
  if (state === "out") return <Navigate to="/sign-in" replace />;
  return children;
}

const REASONS = { idle: "You were signed out after 15 minutes of inactivity.", expired: "Your session ended. Please sign in again." };

function PasswordStep({ onNext, setMsg }) {
  const [f, setF] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      onNext((await localHttp.post("/auth/login", f)).data);
    } catch (e2) { setMsg(errText(e2)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-3" data-testid="local-signin-form">
      <Input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} placeholder="Username" autoComplete="username" data-testid="local-signin-username" autoFocus />
      <Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="Password" autoComplete="current-password" data-testid="local-signin-password" />
      <Button type="submit" disabled={busy || !f.username || !f.password} className="w-full bg-blue-600 hover:bg-blue-700" data-testid="local-signin-submit">{busy ? "Checking…" : "Continue"}</Button>
    </form>
  );
}

function CodeStep({ setup, setMsg, onBack }) {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await localHttp.post("/auth/verify", { code });
      navigate("/admin", { replace: true });
    } catch (e2) {
      setMsg(errText(e2));
      setCode("");
      if ([400, 423].includes(e2.response?.status) && /expired|locked/i.test(errText(e2))) onBack();
    }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      {setup && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600" data-testid="totp-setup">
          <p className="font-semibold text-slate-900">One-time setup</p>
          <p className="mt-1">Scan this with Google Authenticator or Microsoft Authenticator, then enter the 6-digit code it shows.</p>
          <img src={setup.qr} alt="Authenticator QR code" className="mx-auto mt-3 h-44 w-44" data-testid="totp-qr" />
          <p className="mt-2 break-all text-center font-mono text-xs" data-testid="totp-secret">{setup.secret}</p>
        </div>
      )}
      <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
        placeholder="123456" className="h-12 text-center text-xl tracking-[0.4em]" data-testid="local-signin-code" autoFocus />
      <Button type="submit" disabled={busy || code.length !== 6} className="w-full bg-blue-600 hover:bg-blue-700" data-testid="local-signin-verify">{busy ? "Checking…" : "Verify and sign in"}</Button>
      <button type="button" onClick={onBack} className="w-full text-sm text-slate-500 hover:text-slate-800" data-testid="local-signin-back">Use a different account</button>
    </form>
  );
}

export function LocalSignInCard() {
  const [params] = useSearchParams();
  const [step, setStep] = useState(null);
  const [msg, setMsg] = useState(REASONS[params.get("reason")] || "");
  return (
    <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8" data-testid="local-signin-card">
      {step ? <KeyRound className="h-9 w-9 text-blue-600" /> : <ShieldCheck className="h-9 w-9 text-blue-600" />}
      <h1 className="mt-4 text-xl font-bold text-slate-900">{step ? "Authenticator code" : "Sign in to Trupti Dental Clinic"}</h1>
      <p className="mt-1 text-sm text-slate-600">{step ? "Enter the 6-digit code from your authenticator app." : "Admin access for clinic staff only."}</p>
      {step ? <CodeStep setup={step.step === "setup" ? step : null} setMsg={setMsg} onBack={() => setStep(null)} /> : <PasswordStep onNext={setStep} setMsg={setMsg} />}
      {msg && <p className="mt-4 text-sm text-red-600" data-testid="local-signin-message">{msg}</p>}
    </div>
  );
}
