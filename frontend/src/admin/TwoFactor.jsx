import { useEffect, useState } from "react";
import { useClerk } from "@clerk/react";
import { ShieldCheck, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAdminApi } from "@/admin/shared";

const IDLE_MS = 15 * 60 * 1000;

export function useIdleLogout() {
  const { signOut } = useClerk();
  useEffect(() => {
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => signOut({ redirectUrl: "/sign-in?reason=idle" }), IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [signOut]);
}

export default function TwoFactorGate({ onVerified }) {
  const api = useAdminApi();
  const { signOut } = useClerk();
  const [st, setSt] = useState(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    api("get", "/2fa/status").then((s) => (s.verified ? onVerified() : setSt(s))).catch(() => setSt({ email: "your email" }));
  }, [api, onVerified]);

  const err = (e) => setMsg({ type: "error", text: e.response?.data?.detail || "Something went wrong. Please try again." });
  const send = async () => {
    setBusy(true);
    try {
      const r = await api("post", "/2fa/send");
      setSent(true);
      setMsg({ type: "ok", text: `Code sent to ${r.email}. It expires in 10 minutes.` });
    } catch (e) { err(e); }
    setBusy(false);
  };
  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("post", "/2fa/verify", { code });
      onVerified();
    } catch (e2) { err(e2); setCode(""); }
    setBusy(false);
  };

  if (!st) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Checking security…</div>;
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-body" data-testid="twofa-gate">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <ShieldCheck className="h-9 w-9 text-blue-600" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">Two-step verification</h1>
        <p className="mt-1 text-sm text-slate-600">For your patients' privacy, enter the 6-digit code we email to {st.email}.</p>
        {!sent ? (
          <Button onClick={send} disabled={busy} className="mt-6 w-full bg-blue-600 hover:bg-blue-700" data-testid="twofa-send-btn"><Mail className="mr-2 h-4 w-4" />{busy ? "Sending…" : "Email me a code"}</Button>
        ) : (
          <form onSubmit={verify} className="mt-6 space-y-3">
            <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
              placeholder="123456" className="h-12 text-center text-xl tracking-[0.4em]" data-testid="twofa-code-input" autoFocus />
            <Button type="submit" disabled={busy || code.length !== 6} className="w-full bg-blue-600 hover:bg-blue-700" data-testid="twofa-verify-btn">{busy ? "Checking…" : "Verify"}</Button>
            <button type="button" onClick={send} disabled={busy} className="w-full text-sm text-blue-700" data-testid="twofa-resend-btn">Resend code</button>
          </form>
        )}
        {msg.text && <p className={`mt-4 text-sm ${msg.type === "error" ? "text-red-600" : "text-emerald-700"}`} data-testid="twofa-message">{msg.text}</p>}
        <button onClick={() => signOut({ redirectUrl: "/" })} className="mt-6 text-xs text-slate-500 hover:text-slate-800" data-testid="twofa-signout-btn">Sign out</button>
      </div>
    </div>
  );
}
