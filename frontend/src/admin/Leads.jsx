import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useAdminApi, PageHeader, StatusBadge, WhatsAppBtn, ExportButton, fmtDate } from "@/admin/shared";
import LeadDetail from "@/admin/LeadDetail";

const STATUSES = ["new", "contacted", "confirmed", "cancelled"];

export default function Leads() {
  const api = useAdminApi();
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const load = useCallback(() => api("get", "/admin/leads").then(setRows).catch(() => toast.error("Could not load leads")), [api]);
  useEffect(() => {
    load();
  }, [load]);

  const update = async (id, status) => {
    try {
      const doc = await api("patch", `/admin/leads/${id}`, { status });
      setRows((r) => r.map((x) => (x.id === id ? doc : x)));
      toast.success(`Status set to ${status}`);
      return doc;
    } catch {
      toast.error("Update failed");
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete enquiry from ${r.name}?`)) return;
    try {
      await api("delete", `/admin/leads/${r.id}`);
      setRows((x) => x.filter((y) => y.id !== r.id));
      toast.success("Enquiry deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  const shown = useMemo(() => (rows || []).filter((r) =>
    (filter === "all" || r.status === filter) &&
    (!q || `${r.name} ${r.mobile} ${r.treatment}`.toLowerCase().includes(q.toLowerCase()))), [rows, filter, q]);

  return (
    <>
      <PageHeader title="Leads & Enquiries" sub="Every enquiry from the website booking form and the chatbot."><ExportButton kind="leads" /></PageHeader>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, mobile or treatment" className="pl-9" data-testid="leads-search-input" /></div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="sm:w-44" data-testid="leads-status-filter"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <Table data-testid="leads-table">
          <TableHeader><TableRow className="bg-slate-50">
            <TableHead>Patient</TableHead><TableHead>Phone</TableHead><TableHead>Speciality</TableHead><TableHead>Requested date</TableHead>
            <TableHead>Preferred time</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {shown.map((r) => (
              <TableRow key={r.id} data-testid="leads-table-row" className="cursor-pointer" onClick={() => setOpenId(r.id)}>
                <TableCell className="font-medium text-slate-900">{r.name}<span className="block text-xs font-normal capitalize text-slate-500">{r.request_type} · {r.source} · {fmtDate(r.created_at)}</span></TableCell>
                <TableCell className="whitespace-nowrap">{r.mobile}</TableCell>
                <TableCell>{r.treatment}{r.doctor_preference && <span className="block text-xs text-slate-500">Doctor: {r.doctor_preference}</span>}</TableCell>
                <TableCell className="whitespace-nowrap text-sm">{r.preferred_date || "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-sm">{r.preferred_time || "—"}</TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Select value={r.status} onValueChange={(v) => update(r.id, v)}>
                    <SelectTrigger className="h-8 w-36 border-0 bg-transparent p-0 shadow-none" data-testid={`lead-status-select-${r.id}`}><StatusBadge status={r.status} /></SelectTrigger>
                    <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize" data-testid={`lead-status-option-${s}`}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}><div className="flex justify-end gap-1.5"><WhatsAppBtn mobile={r.mobile} name={r.name} testid={`lead-whatsapp-${r.id}`} />
                  <button onClick={() => remove(r)} data-testid={`lead-delete-${r.id}`} title="Delete" className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div></TableCell>
              </TableRow>
            ))}
            {rows && !shown.length && <TableRow><TableCell colSpan={7} className="py-10 text-center text-slate-500">No enquiries found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <LeadDetail id={openId} onClose={() => setOpenId(null)} onStatus={update} />
    </>
  );
}
