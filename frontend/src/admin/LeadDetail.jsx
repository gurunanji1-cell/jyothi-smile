import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, MessageCircle } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useAdminApi, StatusBadge, fmtDate } from "@/admin/shared";
import { useSite } from "@/context/AppContext";
import { waLink } from "@/lib/api";

const STATUSES = ["new", "contacted", "confirmed", "cancelled"];

const followUp = (l, s) => {
  const slot = l.preferred_date ? ` for ${l.preferred_date}${l.preferred_time ? ` at ${l.preferred_time}` : ""}` : "";
  const ask = l.request_type === "appointment"
    ? `We received your appointment request for ${l.treatment}${slot}. Could you please confirm if this time works for you? We'll then confirm your visit.`
    : `We received your callback request about ${l.treatment}. When would be a good time for us to call you?`;
  return `Hello ${l.name},\nThank you for contacting ${s?.clinic_name || "our clinic"}! ${ask}\n\nWarm regards,\n${s?.clinic_name || ""}\n${s?.phone || ""}`;
};

export default function LeadDetail({ id, onClose, onStatus }) {
  const api = useAdminApi();
  const { settings } = useSite();
  const [lead, setLead] = useState(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!id) { setLead(null); return; }
    api("get", `/admin/leads/${id}`).then((d) => { setLead(d); setMsg(followUp(d, settings)); }).catch(() => toast.error("Could not load enquiry"));
  }, [id, api, settings]);

  const num = (lead?.mobile || "").replace(/\D/g, "");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg);
      toast.success("Message copied");
    } catch {
      toast.error("Copy failed — select the text and copy manually");
    }
  };
  const setStatus = async (s) => {
    const doc = await onStatus(lead.id, s);
    if (doc) setLead({ ...lead, status: doc.status });
  };

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg" data-testid="lead-detail">
        <SheetHeader><SheetTitle>{lead?.name || "Enquiry"}</SheetTitle></SheetHeader>
        {lead && (
          <div className="mt-4 space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4">
              <p><span className="block text-xs text-slate-500">Phone</span>{lead.mobile}</p>
              <p><span className="block text-xs text-slate-500">Speciality</span>{lead.treatment}</p>
              <p><span className="block text-xs text-slate-500">Requested date</span>{lead.preferred_date || "—"}</p>
              <p><span className="block text-xs text-slate-500">Preferred time</span>{lead.preferred_time || "—"}</p>
              <p><span className="block text-xs text-slate-500">Doctor</span>{lead.doctor_preference || "—"}</p>
              <p><span className="block text-xs text-slate-500">Received</span>{fmtDate(lead.created_at)}</p>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <button key={s} onClick={() => setStatus(s)} data-testid={`lead-detail-status-${s}`}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ${lead.status === s ? "bg-blue-600 text-white ring-blue-600" : "text-slate-600 ring-slate-300 hover:bg-slate-50"}`}>{s}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Summary</p>
              <p className="whitespace-pre-line rounded-lg border border-slate-200 p-3 text-slate-700" data-testid="lead-detail-summary">{lead.summary || lead.notes || "No summary."}</p>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Conversation</p>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-3" data-testid="lead-detail-conversation">
                {lead.conversation.length ? lead.conversation.map((m, i) => (
                  <div key={i} className={`rounded-lg px-3 py-2 ${m.role === "visitor" ? "ml-8 bg-blue-50" : "mr-8 bg-slate-100"}`}>
                    <span className="block text-[10px] uppercase text-slate-400">{m.role === "visitor" ? "Patient" : "Meera"}</span>
                    <span className="whitespace-pre-wrap">{m.text.replace("[SHOW_FORM]", "").trim()}</span>
                  </div>
                )) : <p className="text-slate-500">{lead.source === "chatbot" ? "No chat messages were recorded." : "Submitted through the website booking form."}</p>}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">WhatsApp follow-up</p>
              <Textarea rows={7} value={msg} onChange={(e) => setMsg(e.target.value)} data-testid="lead-detail-wa-message" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={copy} data-testid="lead-detail-copy-btn" className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"><Copy className="h-4 w-4" />Copy message</button>
                <a href={waLink(num.length === 10 ? `91${num}` : num, msg)} target="_blank" rel="noreferrer" data-testid="lead-detail-wa-btn"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 py-2 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" />Open in WhatsApp</a>
              </div>
            </div>
            <StatusBadge status={lead.status} testid="lead-detail-status" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
