import { useEffect, useRef, useState } from "react";
import { MessageSquareText, X, Send, MessageCircle, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useLang, useSite } from "@/context/AppContext";
import { API, http, isValidMobile, todayStr, waLink } from "@/lib/api";
import { TIME_SLOTS } from "@/lib/i18n";
import { TreatmentSelect } from "@/components/site/AppointmentForm";

const sessionId = () => {
  let id = localStorage.getItem("jdc_chat_sid");
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).slice(0, 36);
    localStorage.setItem("jdc_chat_sid", id);
  }
  return id;
};

const Bubble = ({ role, children }) => (
  <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
    <div data-testid={`chat-msg-${role}`}
      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${role === "user" ? "rounded-br-md bg-teal-700 text-white" : "rounded-bl-md bg-slate-100 text-slate-800"}`}>
      {children}
    </div>
  </div>
);

const LeadForm = ({ initialType, onDone }) => {
  const { t } = useLang();
  const { settings } = useSite();
  const [f, setF] = useState({ treatment: "", doctor_preference: "", name: "", mobile: "", preferred_date: "", preferred_time: "", request_type: initialType || "appointment" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: typeof v === "string" ? v : v.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!f.treatment || f.name.trim().length < 2) return setErr(t("err_required"));
    if (!isValidMobile(f.mobile)) return setErr(t("err_mobile"));
    if (f.request_type === "appointment" && (!f.preferred_date || !f.preferred_time)) return setErr(t("err_required"));
    setBusy(true);
    try {
      const { data } = await http.post("/chat/lead", { ...f, doctor_preference: f.doctor_preference || "No preference", mobile: f.mobile.replace(/[\s-]/g, ""), session_id: sessionId() });
      onDone(data.summary);
    } catch {
      setErr(t("err_generic"));
    }
    setBusy(false);
  };
  const typeBtn = (v, label) => (
    <button type="button" onClick={() => set("request_type")(v)} data-testid={`chat-lead-type-${v}`}
      className={`flex-1 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${f.request_type === v ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 text-slate-700"}`}>{label}</button>
  );
  return (
    <form onSubmit={submit} className="space-y-2.5 rounded-2xl border border-teal-100 bg-teal-50/50 p-4" data-testid="chat-lead-form">
      <p className="font-accent text-[11px] uppercase tracking-[0.2em] text-teal-800">{t("lead_title")}</p>
      <p className="text-xs text-slate-600">{t("lead_type")}</p>
      <div className="flex gap-2">{typeBtn("callback", t("lead_callback"))}{typeBtn("appointment", t("lead_appointment"))}</div>
      <p className="text-xs text-slate-600">{t("f_speciality")}</p>
      <TreatmentSelect value={f.treatment} onChange={set("treatment")} testid="chat-lead-treatment" />
      <select value={f.doctor_preference} onChange={set("doctor_preference")} className="h-10 w-full rounded-md border border-input bg-white px-2 text-sm" data-testid="chat-lead-doctor" aria-label={t("f_doctor")}>
        <option value="">{t("f_doctor")}: {t("no_pref")}</option>
        {settings?.dentist_name && <option value={settings.dentist_name}>{settings.dentist_name}</option>}
        {(settings?.team_members || []).map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <Input placeholder={t("f_name")} value={f.name} onChange={set("name")} className="h-10 bg-white" data-testid="chat-lead-name" />
      <Input placeholder={t("f_mobile")} value={f.mobile} onChange={set("mobile")} inputMode="tel" className="h-10 bg-white" data-testid="chat-lead-mobile" />
      <div className="grid grid-cols-2 gap-2">
        <Input type="date" min={todayStr()} value={f.preferred_date} onChange={set("preferred_date")} className="h-10 bg-white text-xs" data-testid="chat-lead-date" aria-label={t("f_date")} />
        <select value={f.preferred_time} onChange={set("preferred_time")} className="h-10 rounded-md border border-input bg-white px-2 text-xs" data-testid="chat-lead-time" aria-label={t("f_time")}>
          <option value="">{t("f_time")}</option>
          {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      {err && <p className="text-xs text-red-600" data-testid="chat-lead-error">{err}</p>}
      <button type="submit" disabled={busy} data-testid="chat-lead-submit"
        className="w-full rounded-full bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{busy ? t("f_sending") : t("lead_submit")}</button>
    </form>
  );
};

async function streamChat(message, lang, onDelta) {
  const res = await fetch(`${API}/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId(), message, lang }),
  });
  if (!res.ok || !res.body) throw new Error("chat failed");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const events = buf.split("\n\n");
    buf = events.pop();
    for (const ev of events) {
      const data = ev.replace(/^data: /, "");
      if (data === "[DONE]") return;
      const obj = JSON.parse(data);
      if (obj.error) throw new Error(obj.error);
      onDelta(obj.delta);
    }
  }
}

export default function Chatbot() {
  const { t, lang } = useLang();
  const { settings } = useSite();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);
  const [thanks, setThanks] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, form, thanks]);

  const send = async (text) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: q }, { role: "bot", text: "" }]);
    let full = "";
    const update = (txt) => setMsgs((m) => [...m.slice(0, -1), { role: "bot", text: txt }]);
    try {
      await streamChat(q, lang, (d) => { full += d; update(full.replace(/\[SHOW_FORM\]|\[S[A-Z_]*$/g, "").trim()); });
      if (full.includes("[SHOW_FORM]")) { setThanks(false); setForm("appointment"); }
      if (!full.trim()) update(t("chat_error"));
    } catch {
      update(t("chat_error"));
    }
    setBusy(false);
  };

  const openForm = (type) => { setThanks(false); setForm(type); };
  const chips = [
    [t("chip_book"), () => openForm("appointment"), "book"],
    [t("chip_callback"), () => openForm("callback"), "callback"],
    [t("chip_timings"), () => send(t("q_timings")), "timings"],
    [t("chip_location"), () => send(t("q_location")), "location"],
    [t("chip_services"), () => send(t("q_services")), "services"],
  ];

  return (
    <>
      <button onClick={() => setOpen(!open)} data-testid="chatbot-toggle-btn" aria-label="Chat with Meera"
        className="fixed bottom-5 right-5 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-teal-700 text-white shadow-[0_12px_40px_-8px_rgba(15,118,110,0.7)] transition-transform hover:scale-105">
        {open ? <X className="h-7 w-7" /> : <MessageSquareText className="h-7 w-7" />}
        {!open && <span className="absolute right-1 top-1 h-3 w-3 animate-pulse rounded-full bg-sky-300 ring-2 ring-white" />}
      </button>
      {open && (
        <div data-testid="chatbot-panel"
          className="rise fixed inset-x-3 bottom-24 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[390px]">
          <div className="flex shrink-0 items-center justify-between bg-teal-700 px-5 py-4 text-white">
            <div>
              <p className="font-display text-xl leading-tight">{t("chat_title")}</p>
              <p className="text-[11px] text-teal-100">{t("chat_sub")}</p>
            </div>
            <a href={waLink(settings?.whatsapp, "Hello Trupti Dental Clinic, I have an enquiry.")} target="_blank" rel="noreferrer" data-testid="chat-whatsapp-btn"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-105"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
          </div>
          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" data-testid="chat-messages">
            <Bubble role="bot"><span data-testid="chat-greeting">{t("chat_greeting")}</span></Bubble>
            {msgs.map((m, i) => <Bubble key={i} role={m.role}>{m.text || <span className="inline-flex gap-1"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" /></span>}</Bubble>)}
            {form && <LeadForm key={form} initialType={form} onDone={(s) => { setForm(null); setThanks(s || true); }} />}
            {thanks && (
              <div className="rounded-2xl bg-teal-50 p-4 text-sm text-teal-900" data-testid="chat-lead-thanks">
                <p className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0" /> {t("lead_thanks")}</p>
                {typeof thanks === "string" && (
                  <div className="mt-3 rounded-xl bg-white p-3 text-xs text-slate-700" data-testid="chat-lead-summary">
                    <p className="mb-1 font-accent uppercase tracking-[0.15em] text-teal-700">{t("lead_summary")}</p>
                    <p className="whitespace-pre-line">{thanks}</p>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2.5">
            {chips.map(([label, fn, id]) => (
              <button key={id} onClick={fn} disabled={busy} data-testid={`chat-chip-${id}`}
                className="shrink-0 rounded-full border border-teal-200 px-3 py-1.5 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-50">{label}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex shrink-0 gap-2 border-t border-slate-100 p-3">
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("chat_placeholder")} maxLength={600}
              className="h-11 rounded-full" data-testid="chat-input" />
            <button type="submit" disabled={busy || !input.trim()} data-testid="chat-send-btn" aria-label="Send"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
          <p className="shrink-0 pb-2 text-center text-[10px] text-slate-400">{t("chat_disclaimer")}</p>
        </div>
      )}
    </>
  );
}
