import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircle, Save, Trash2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminApi, PageHeader, fmtDate } from "@/admin/shared";
import { useSite } from "@/context/AppContext";
import { todayStr } from "@/lib/api";

const fill = (body, f) => body
  .replaceAll("[Patient Name]", f.name.trim() || "[Patient Name]")
  .replaceAll("[Dentist Name]", f.dentist_name)
  .replaceAll("[Date]", f.consultation_date || "[Date]");

function TemplateManager({ templates, reload }) {
  const api = useAdminApi();
  const [edit, setEdit] = useState(null);
  const save = async () => {
    try {
      if (edit.id) await api("put", `/admin/templates/${edit.id}`, { name: edit.name, body: edit.body });
      else await api("post", "/admin/templates", { name: edit.name, body: edit.body });
      toast.success("Template saved");
      setEdit(null);
      reload();
    } catch { toast.error("Template needs a name and message"); }
  };
  const del = async (t) => {
    if (!window.confirm(`Delete template "${t.name}"?`)) return;
    await api("delete", `/admin/templates/${t.id}`);
    toast.success("Template deleted");
    reload();
  };
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5" data-testid="template-manager">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Message templates</h2>
        <Button size="sm" variant="outline" onClick={() => setEdit({ name: "", body: "Dear [Patient Name],\n\n\nRegards,\n[Dentist Name]\nTrupti Dental Clinic" })} data-testid="template-add-btn"><Plus className="mr-1 h-4 w-4" />New</Button></div>
      <p className="mb-3 text-xs text-slate-500">Placeholders: [Patient Name], [Dentist Name], [Date], [Time]</p>
      {edit && (
        <div className="mb-4 space-y-2 rounded-lg bg-slate-50 p-3">
          <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Template name" data-testid="template-name-input" />
          <Textarea rows={7} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} data-testid="template-body-input" />
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={save} data-testid="template-save-btn"><Save className="mr-1 h-4 w-4" />Save</Button></div>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {templates.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm" data-testid="template-row">
            <span className="truncate">{t.name}</span>
            <span className="flex shrink-0 gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEdit(t)} data-testid={`template-edit-${t.id}`}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => del(t)} data-testid={`template-delete-${t.id}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Patients() {
  const api = useAdminApi();
  const { settings } = useSite();
  const dentist = settings?.dentist_name || "Dr. Nagaraj B Gurunanji";
  const [templates, setTemplates] = useState([]);
  const [tid, setTid] = useState("");
  const [rows, setRows] = useState([]);
  const [f, setF] = useState({ name: "", country_code: "+91", mobile: "", consultation_date: todayStr(), dentist_name: dentist });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);

  const loadT = useCallback(() => api("get", "/admin/templates").then((t) => { setTemplates(t); return t; }), [api]);
  const loadP = useCallback(() => api("get", "/admin/patients").then(setRows), [api]);
  useEffect(() => {
    loadT().then((t) => { if (t[0]) { setTid(t[0].id); setMsg(t[0].body); } }).catch(() => {});
    loadP().catch(() => {});
  }, [loadT, loadP]);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr({ ...err, [k]: "" }); };
  const pick = (id) => { setTid(id); const t = templates.find((x) => x.id === id); if (t) setMsg(t.body); };
  const finalMsg = fill(msg, f);

  const send = async () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = "Patient name is required";
    const digits = f.mobile.replace(/\D/g, "");
    if (f.country_code === "+91" ? !/^[6-9]\d{9}$/.test(digits) : !/^\d{6,14}$/.test(digits)) e.mobile = "Enter a valid mobile number";
    if (!/^\+\d{1,4}$/.test(f.country_code)) e.country_code = "Invalid code";
    if (!finalMsg.trim()) e.msg = "Message is required";
    setErr(e);
    if (Object.keys(e).length) return;
    const url = `https://wa.me/${f.country_code.replace("+", "")}${digits}?text=${encodeURIComponent(finalMsg)}`;
    window.open(url, "_blank", "noopener");
    setBusy(true);
    try {
      await api("post", "/admin/patients", { ...f, mobile: digits, message: finalMsg, template_id: tid });
      toast.success("Saved. WhatsApp opened — review and press Send there.");
      setF({ ...f, name: "", mobile: "" });
      loadP();
    } catch {
      toast.error("Could not save the patient entry");
    }
    setBusy(false);
  };
  const del = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    await api("delete", `/admin/patients/${p.id}`);
    setRows((r) => r.filter((x) => x.id !== p.id));
  };

  return (
    <>
      <PageHeader title="Patient Management" sub="Add a post-consultation entry and send a personalised WhatsApp message." />
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 xl:col-span-2" data-testid="patient-form">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Patient name *</Label><Input value={f.name} onChange={set("name")} data-testid="patient-name-input" />{err.name && <p className="text-xs text-red-600">{err.name}</p>}</div>
            <div className="space-y-1.5"><Label>Mobile number *</Label>
              <div className="flex gap-2">
                <Input value={f.country_code} onChange={set("country_code")} className="w-20" data-testid="patient-country-code-input" />
                <Input value={f.mobile} onChange={(e) => set("mobile")({ target: { value: e.target.value.replace(/[^\d]/g, "") } })} inputMode="numeric" placeholder="98XXXXXXXX" data-testid="patient-mobile-input" />
              </div>
              {(err.mobile || err.country_code) && <p className="text-xs text-red-600" data-testid="patient-mobile-error">{err.mobile || err.country_code}</p>}
            </div>
            <div className="space-y-1.5"><Label>Consultation date</Label><Input type="date" value={f.consultation_date} onChange={set("consultation_date")} data-testid="patient-date-input" /></div>
            <div className="space-y-1.5"><Label>Dentist name</Label><Input value={f.dentist_name} onChange={set("dentist_name")} data-testid="patient-dentist-input" /></div>
          </div>
          <div className="space-y-1.5"><Label>Template</Label>
            <Select value={tid} onValueChange={pick}><SelectTrigger data-testid="patient-template-select"><SelectValue placeholder="Choose a template" /></SelectTrigger>
              <SelectContent>{templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1.5"><Label>WhatsApp message</Label>
            <Textarea rows={12} value={msg} onChange={(e) => setMsg(e.target.value)} data-testid="patient-message-input" />
            {err.msg && <p className="text-xs text-red-600">{err.msg}</p>}
            <p className="text-xs text-slate-500">[Patient Name], [Dentist Name] and [Date] are filled in automatically when sending.</p>
          </div>
          <button onClick={send} disabled={busy} data-testid="send-whatsapp-btn"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-6 py-4 text-base font-bold uppercase tracking-wide text-white shadow-sm transition-[filter] hover:brightness-95 disabled:opacity-60">
            <MessageCircle className="h-5 w-5" /> Send WhatsApp Message
          </button>
          <p className="text-xs text-slate-500">Opens WhatsApp with the message ready. You review it and press Send in WhatsApp. Direct sending through the WhatsApp Business API is not set up, so the dashboard records "Opened in WhatsApp" and never marks a message as delivered.</p>
        </section>
        <TemplateManager templates={templates} reload={loadT} />
      </div>
      <section className="mt-4 rounded-lg border border-slate-200 bg-white" data-testid="patients-list">
        <h2 className="border-b border-slate-200 px-5 py-3 font-semibold">Recent patients</h2>
        <ul className="divide-y divide-slate-100">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm" data-testid="patient-row">
              <div><p className="font-medium text-slate-900">{p.name} <span className="text-slate-500">· {p.country_code} {p.mobile}</span></p>
                <p className="text-xs text-slate-500">Consulted {p.consultation_date} · {p.dentist_name} · Opened in WhatsApp {fmtDate(p.whatsapp_opened_at)} (not confirmed delivered)</p></div>
              <div className="flex gap-2">
                <a href={`https://wa.me/${p.country_code.replace("+", "")}${p.mobile}?text=${encodeURIComponent(p.message)}`} target="_blank" rel="noreferrer" className="rounded-md bg-[#25D366] px-2.5 py-1.5 text-xs font-semibold text-white" data-testid={`patient-wa-${p.id}`}>WhatsApp</a>
                <button onClick={() => del(p)} className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:text-red-600" data-testid={`patient-delete-${p.id}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
          {!rows.length && <li className="px-5 py-8 text-center text-sm text-slate-500">No patient entries yet.</li>}
        </ul>
      </section>
    </>
  );
}
