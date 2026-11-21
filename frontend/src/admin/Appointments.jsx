import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X, CalendarClock, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAdminApi, PageHeader, StatusBadge, WhatsAppBtn, ExportButton, fmtDate } from "@/admin/shared";
import { TIME_SLOTS } from "@/lib/i18n";

const RescheduleDialog = ({ appt, onClose, onSave }) => {
  const [date, setDate] = useState(appt?.preferred_date || "");
  const [time, setTime] = useState(appt?.preferred_time || "");
  return (
    <Dialog open={!!appt} onOpenChange={onClose}>
      <DialogContent data-testid="reschedule-dialog">
        <DialogHeader><DialogTitle>Reschedule {appt?.name}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="reschedule-date-input" /></div>
          <div className="space-y-2"><Label>Time</Label>
            <Select value={time} onValueChange={setTime}><SelectTrigger data-testid="reschedule-time-select"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>{[...new Set([time, ...TIME_SLOTS].filter(Boolean))].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
          </div>
        </div>
        <DialogFooter><Button className="bg-blue-600 hover:bg-blue-700" disabled={!date || !time} onClick={() => onSave(date, time)} data-testid="reschedule-save-btn">Save &amp; confirm</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default function Appointments() {
  const api = useAdminApi();
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("all");
  const [resched, setResched] = useState(null);
  const load = useCallback(() => api("get", "/admin/appointments").then(setRows).catch(() => toast.error("Could not load appointments")), [api]);
  useEffect(() => {
    load();
  }, [load]);

  const patch = async (id, body, msg) => {
    try {
      const doc = await api("patch", `/admin/appointments/${id}`, body);
      setRows((r) => r.map((x) => (x.id === id ? doc : x)));
      toast.success(msg);
    } catch {
      toast.error("Update failed");
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete appointment for ${r.name}?`)) return;
    try {
      await api("delete", `/admin/appointments/${r.id}`);
      setRows((x) => x.filter((y) => y.id !== r.id));
      toast.success("Appointment deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  const shown = (rows || []).filter((r) => filter === "all" || r.status === filter);
  return (
    <>
      <PageHeader title="Appointments" sub="Confirm, reschedule or cancel appointment requests."><ExportButton kind="appointments" /></PageHeader>
      <div className="mb-4">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48" data-testid="appointments-status-filter"><SelectValue /></SelectTrigger>
          <SelectContent>{["all", "pending", "confirmed", "completed", "cancelled"].map((s) => <SelectItem key={s} value={s} className="capitalize">{s === "all" ? "All statuses" : s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <Table data-testid="appointments-table">
          <TableHeader><TableRow className="bg-slate-50">
            <TableHead>Patient</TableHead><TableHead>Mobile</TableHead><TableHead>Preferred slot</TableHead><TableHead>Treatment</TableHead>
            <TableHead>Requested</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {shown.map((r) => (
              <TableRow key={r.id} data-testid="appointments-table-row">
                <TableCell className="font-medium text-slate-900">{r.name}{r.email && <span className="block text-xs font-normal text-slate-500">{r.email}</span>}</TableCell>
                <TableCell className="whitespace-nowrap">{r.mobile}</TableCell>
                <TableCell className="whitespace-nowrap">{r.preferred_date}<span className="block text-xs text-slate-500">{r.preferred_time}</span></TableCell>
                <TableCell>{r.treatment}{r.doctor_preference && <span className="block text-xs text-slate-500">Doctor: {r.doctor_preference}</span>}{r.notes && <p className="max-w-[14rem] truncate text-xs text-slate-500" title={r.notes}>{r.notes}</p>}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-slate-600">{fmtDate(r.created_at)}<span className="block text-xs capitalize text-slate-400">{r.source}</span></TableCell>
                <TableCell><StatusBadge status={r.status} testid={`appt-status-${r.id}`} /></TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1.5">
                    {r.status !== "confirmed" && r.status !== "completed" && (
                      <button onClick={() => patch(r.id, { status: "confirmed" }, "Appointment confirmed")} data-testid={`appt-confirm-${r.id}`} title="Confirm"
                        className="rounded-md border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"><Check className="h-4 w-4" /></button>
                    )}
                    <button onClick={() => setResched(r)} data-testid={`appt-reschedule-${r.id}`} title="Reschedule"
                      className="rounded-md border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"><CalendarClock className="h-4 w-4" /></button>
                    {r.status !== "cancelled" && (
                      <button onClick={() => patch(r.id, { status: "cancelled" }, "Appointment cancelled")} data-testid={`appt-cancel-${r.id}`} title="Cancel"
                        className="rounded-md border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"><X className="h-4 w-4" /></button>
                    )}
                    {r.status === "confirmed" && (
                      <button onClick={() => patch(r.id, { status: "completed" }, "Marked completed")} data-testid={`appt-complete-${r.id}`}
                        className="rounded-md border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50">Done</button>
                    )}
                    <WhatsAppBtn mobile={r.mobile} name={r.name} testid={`appt-whatsapp-${r.id}`} />
                    <button onClick={() => remove(r)} data-testid={`appt-delete-${r.id}`} title="Delete"
                      className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {rows && !shown.length && <TableRow><TableCell colSpan={7} className="py-10 text-center text-slate-500">No appointments found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      {resched && <RescheduleDialog appt={resched} onClose={() => setResched(null)}
        onSave={async (d, t) => { await patch(resched.id, { preferred_date: d, preferred_time: t, status: "confirmed" }, "Appointment rescheduled"); setResched(null); }} />}
    </>
  );
}
