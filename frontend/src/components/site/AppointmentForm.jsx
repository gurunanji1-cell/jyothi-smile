import { useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLang, useSite } from "@/context/AppContext";
import { http, isValidMobile, todayStr, waLink } from "@/lib/api";
import { TIME_SLOTS } from "@/lib/i18n";

const EMPTY = { name: "", mobile: "", email: "", preferred_date: "", preferred_time: "", treatment: "", notes: "" };

const Field = ({ label, error, children }) => (
  <div className="space-y-2">
    <Label className="text-sm text-slate-700">{label}</Label>
    {children}
    {error && <p className="text-xs text-red-600" data-testid="form-error">{error}</p>}
  </div>
);

export const TreatmentSelect = ({ value, onChange, testid }) => {
  const { t, pick } = useLang();
  const { services } = useSite();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger data-testid={testid} className="h-12 rounded-xl"><SelectValue placeholder={t("f_select")} /></SelectTrigger>
      <SelectContent>
        {services.map((s) => <SelectItem key={s.id} value={s.title_en}>{pick(s, "title")}</SelectItem>)}
        <SelectItem value="Not sure / Other">{t("other_treatment")}</SelectItem>
      </SelectContent>
    </Select>
  );
};

export default function AppointmentForm({ initialTreatment = "" }) {
  const { t } = useLang();
  const { settings } = useSite();
  const [f, setF] = useState({ ...EMPTY, treatment: initialTreatment });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState("idle");
  const set = (k) => (v) => {
    setF((p) => ({ ...p, [k]: typeof v === "string" ? v : v.target.value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = t("err_name");
    if (!isValidMobile(f.mobile)) er.mobile = t("err_mobile");
    ["preferred_date", "preferred_time", "treatment"].forEach((k) => { if (!f[k]) er[k] = t("err_required"); });
    setErrors(er);
    if (Object.keys(er).length) return;
    setState("sending");
    try {
      await http.post("/appointments", { ...f, mobile: f.mobile.replace(/[\s-]/g, "") });
      setState("done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div className="rise rounded-3xl border border-teal-100 bg-teal-50/60 p-10 text-center" data-testid="appointment-confirmation">
        <CheckCircle2 className="mx-auto h-14 w-14 text-teal-700" strokeWidth={1.5} />
        <h3 className="mt-5 font-display text-3xl text-slate-900">{t("confirm_title")}</h3>
        <p className="mx-auto mt-3 max-w-md text-slate-600">{t("confirm_body")}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a href={waLink(settings?.whatsapp, `Hello, I just requested an appointment for ${f.treatment} on ${f.preferred_date} at ${f.preferred_time}. Name: ${f.name}`)}
            target="_blank" rel="noreferrer" data-testid="confirmation-whatsapp-btn"
            className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" />{t("whatsapp")}</a>
          <button onClick={() => { setF(EMPTY); setState("idle"); }} data-testid="book-another-btn"
            className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-700">{t("another")}</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 sm:grid-cols-2" data-testid="appointment-form">
      <Field label={`${t("f_name")} *`} error={errors.name}>
        <Input value={f.name} onChange={set("name")} className="h-12 rounded-xl" data-testid="appt-name-input" autoComplete="name" />
      </Field>
      <Field label={`${t("f_mobile")} *`} error={errors.mobile}>
        <Input value={f.mobile} onChange={set("mobile")} inputMode="tel" placeholder="98XXXXXXXX" className="h-12 rounded-xl" data-testid="appt-mobile-input" autoComplete="tel" />
      </Field>
      <Field label={t("f_email")}>
        <Input type="email" value={f.email} onChange={set("email")} className="h-12 rounded-xl" data-testid="appt-email-input" autoComplete="email" />
      </Field>
      <Field label={`${t("f_treatment")} *`} error={errors.treatment}>
        <TreatmentSelect value={f.treatment} onChange={set("treatment")} testid="appt-treatment-select" />
      </Field>
      <Field label={`${t("f_date")} *`} error={errors.preferred_date}>
        <Input type="date" min={todayStr()} value={f.preferred_date} onChange={set("preferred_date")} className="h-12 rounded-xl" data-testid="appt-date-input" />
      </Field>
      <Field label={`${t("f_time")} *`} error={errors.preferred_time}>
        <Select value={f.preferred_time} onValueChange={set("preferred_time")}>
          <SelectTrigger data-testid="appt-time-select" className="h-12 rounded-xl"><SelectValue placeholder={t("f_select")} /></SelectTrigger>
          <SelectContent>{TIME_SLOTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label={t("f_notes")}>
          <Textarea value={f.notes} onChange={set("notes")} rows={3} className="rounded-xl" data-testid="appt-notes-input" maxLength={1000} />
        </Field>
      </div>
      {state === "error" && <p className="text-sm text-red-600 sm:col-span-2" data-testid="appt-submit-error">{t("err_generic")}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={state === "sending"} data-testid="appt-submit-btn"
          className="w-full rounded-full bg-teal-700 px-8 py-4 text-base font-semibold text-white shadow-sm transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-lg disabled:opacity-60 sm:w-auto">
          {state === "sending" ? t("f_sending") : t("f_submit")}
        </button>
      </div>
    </form>
  );
}
