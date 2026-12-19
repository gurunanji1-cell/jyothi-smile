import { useCallback } from "react";
import axios from "axios";
import { useAuth } from "@clerk/react";
import { MessageCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { API, waLink } from "@/lib/api";
import { LOCAL_AUTH, useLocalAdminApi } from "@/admin/LocalAuth";

function useClerkAdminApi() {
  const { getToken } = useAuth();
  return useCallback(async (method, url, data, extra = {}) => {
    const token = await getToken();
    try {
      const res = await axios({ method, url: `${API}${url}`, data, headers: { Authorization: `Bearer ${token}` }, ...extra });
      return res.data;
    } catch (e) {
      const detail = e.response?.data?.detail;
      if (e.response?.status === 401 && (detail === "2fa_required" || detail === "idle_timeout")) {
        window.dispatchEvent(new CustomEvent("admin-auth", { detail }));
      }
      throw e;
    }
  }, [getToken]);
}

export const useAdminApi = LOCAL_AUTH ? useLocalAdminApi : useClerkAdminApi;

export const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const STATUS = {
  new: "bg-blue-50 text-blue-700 ring-blue-200", contacted: "bg-amber-50 text-amber-700 ring-amber-200",
  converted: "bg-emerald-50 text-emerald-700 ring-emerald-200", closed: "bg-slate-100 text-slate-600 ring-slate-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200", confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200", completed: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const StatusBadge = ({ status, testid }) => (
  <span data-testid={testid} className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${STATUS[status] || STATUS.closed}`}>{status}</span>
);

export const WhatsAppBtn = ({ mobile, name, testid }) => {
  const num = (mobile || "").replace(/\D/g, "");
  const full = num.length === 10 ? `91${num}` : num;
  return (
    <a href={waLink(full, `Hello ${name || ""}, this is Trupti Dental Clinic regarding your enquiry.`)} target="_blank" rel="noreferrer" data-testid={testid}
      className="inline-flex items-center gap-1 rounded-md bg-[#25D366] px-2.5 py-1.5 text-xs font-semibold text-white hover:brightness-95" title="Chat on WhatsApp">
      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
    </a>
  );
};

export const PageHeader = ({ title, sub, children }) => (
  <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900" data-testid="admin-page-title">{title}</h1>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export function ExportButton({ kind }) {
  const api = useAdminApi();
  const run = async () => {
    try {
      const blob = await api("get", `/admin/export/${kind}`, undefined, { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `trupti-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Export failed");
    }
  };
  return (
    <button onClick={run} data-testid={`export-${kind}-btn`}
      className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
      <Download className="h-4 w-4" /> Export CSV
    </button>
  );
}
