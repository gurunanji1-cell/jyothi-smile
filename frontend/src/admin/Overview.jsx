import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Inbox, Sparkle, CalendarDays, Clock } from "lucide-react";
import { useAdminApi, PageHeader, StatusBadge, WhatsAppBtn, fmtDate } from "@/admin/shared";

const Stat = ({ label, value, icon: Icon, testid }) => (
  <div className="rounded-lg border border-slate-200 bg-white p-5">
    <div className="flex items-center justify-between text-sm text-slate-500">{label}<Icon className="h-4 w-4 text-blue-600" /></div>
    <p className="mt-3 text-3xl font-bold text-slate-900" data-testid={testid}>{value ?? "—"}</p>
  </div>
);

export default function Overview() {
  const api = useAdminApi();
  const [s, setS] = useState(null);
  useEffect(() => {
    api("get", "/admin/stats").then(setS).catch(() => {});
  }, [api]);
  return (
    <>
      <PageHeader title="Overview" sub="A snapshot of enquiries and appointments from the website and chatbot." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total enquiries" value={s?.total_enquiries} icon={Inbox} testid="stat-total-enquiries" />
        <Stat label="New appointment requests" value={s?.new_requests} icon={Sparkle} testid="stat-new-requests" />
        <Stat label="Confirmed appointments" value={s?.confirmed_appointments} icon={CalendarDays} testid="stat-confirmed-appointments" />
        <Stat label="Pending follow-ups" value={s?.pending_followups} icon={Clock} testid="stat-pending-followups" />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3"><h2 className="font-semibold">Recent enquiries</h2><Link to="/admin/leads" className="text-sm text-blue-700">View all</Link></div>
          <ul className="divide-y divide-slate-100" data-testid="recent-leads">
            {s?.recent_leads.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div><p className="font-medium text-slate-900">{l.name} <span className="text-slate-500">· {l.mobile}</span></p><p className="text-xs text-slate-500">{l.treatment} · {fmtDate(l.created_at)}</p></div>
                <div className="flex items-center gap-2"><StatusBadge status={l.status} /><WhatsAppBtn mobile={l.mobile} name={l.name} testid={`recent-lead-wa-${l.id}`} /></div>
              </li>
            ))}
            {s && !s.recent_leads.length && <li className="px-5 py-8 text-center text-sm text-slate-500">No enquiries yet.</li>}
          </ul>
        </section>
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3"><h2 className="font-semibold">Upcoming appointments</h2><Link to="/admin/appointments" className="text-sm text-blue-700">Manage</Link></div>
          <ul className="divide-y divide-slate-100" data-testid="upcoming-appointments">
            {s?.upcoming.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div><p className="font-medium text-slate-900">{a.name}</p><p className="text-xs text-slate-500">{a.preferred_date} · {a.preferred_time} · {a.treatment}</p></div>
                <StatusBadge status={a.status} />
              </li>
            ))}
            {s && !s.upcoming.length && <li className="px-5 py-8 text-center text-sm text-slate-500">No upcoming appointments.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}
