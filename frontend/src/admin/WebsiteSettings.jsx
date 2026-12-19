import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Upload, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminApi, PageHeader } from "@/admin/shared";
import { useSite } from "@/context/AppContext";
import { imageUrl } from "@/lib/api";
import { shrinkImage } from "@/lib/shrinkImage";
import { ServiceIcon, ICON_NAMES } from "@/components/site/ServiceIcon";

const F = ({ label, children, full }) => (
  <div className={`space-y-1.5 ${full ? "sm:col-span-2" : ""}`}><Label className="text-xs font-semibold text-slate-600">{label}</Label>{children}</div>
);

const Card = ({ title, children }) => (
  <section className="rounded-lg border border-slate-200 bg-white p-5"><h2 className="mb-4 font-semibold text-slate-900">{title}</h2><div className="grid gap-4 sm:grid-cols-2">{children}</div></section>
);

function SettingsForm() {
  const api = useAdminApi();
  const { settings, reload } = useSite();
  const [s, setS] = useState(null);
  const fileRef = useRef(null);
  useEffect(() => {
    if (settings && !s) setS(settings);
  }, [settings, s]);
  if (!s) return null;
  const inp = (k, props = {}) => <Input value={s[k] || ""} onChange={(e) => setS({ ...s, [k]: e.target.value })} data-testid={`settings-${k}`} {...props} />;
  const area = (k) => <Textarea rows={4} value={s[k] || ""} onChange={(e) => setS({ ...s, [k]: e.target.value })} data-testid={`settings-${k}`} />;
  const setTiming = (i, k, v) => setS({ ...s, timings: s.timings.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const setTeam = (i, k, v) => setS({ ...s, team_members: s.team_members.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });

  const save = async () => {
    try {
      const { dentist_photo_id, ...body } = s;
      body.team_members = (body.team_members || []).filter((m) => m.name.trim());
      await api("put", "/admin/settings", body);
      await reload();
      toast.success("Website details saved");
    } catch {
      toast.error("Save failed — check the fields");
    }
  };
  const uploadPhoto = async (file) => {
    const fd = new FormData();
    fd.append("file", await shrinkImage(file));
    try {
      const r = await api("post", "/admin/dentist-photo", fd);
      setS({ ...s, dentist_photo_id: r.dentist_photo_id });
      await reload();
      toast.success("Dentist photo updated");
    } catch {
      toast.error("Upload failed");
    }
  };

  return (
    <div className="space-y-4">
      <Card title="Clinic details">
        <F label="Clinic name">{inp("clinic_name")}</F>
        <F label="Map search / location (used for Google Maps)">{inp("map_query")}</F>
        <F label="Headline (English)">{inp("tagline_en")}</F>
        <F label="Headline (Kannada)">{inp("tagline_kn")}</F>
        <F label="About the clinic (English)" full>{area("about_en")}</F>
        <F label="About the clinic (Kannada)" full>{area("about_kn")}</F>
      </Card>
      <Card title="Dentist profile">
        <F label="Dentist name">{inp("dentist_name")}</F>
        <F label="Years of experience">{inp("dentist_experience")}</F>
        <F label="Qualifications (shown under the name; leave empty if not needed)" full>{inp("dentist_qualification")}</F>
        <F label="Profile (English)" full>{area("dentist_bio_en")}</F>
        <F label="Profile (Kannada)" full>{area("dentist_bio_kn")}</F>
        <F label="Dentist photo" full>
          <div className="flex items-center gap-4">
            {s.dentist_photo_id ? <img src={imageUrl(s.dentist_photo_id)} alt="Dentist" className="h-16 w-16 rounded-md object-cover" /> : <span className="text-sm text-slate-500">No photo yet — initials are shown.</span>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && uploadPhoto(e.target.files[0])} data-testid="dentist-photo-input" />
            <Button variant="outline" size="sm" onClick={() => fileRef.current.click()} data-testid="dentist-photo-upload-btn"><Upload className="mr-2 h-4 w-4" />Upload photo</Button>
          </div>
        </F>
      </Card>
      <section className="rounded-lg border border-slate-200 bg-white p-5" data-testid="team-editor">
        <h2 className="mb-4 font-semibold text-slate-900">Other doctors</h2>
        <div className="space-y-3">
          {(s.team_members || []).map((m, i) => (
            <div key={i} className="flex flex-col gap-2 sm:flex-row" data-testid={`team-row-${i}`}>
              <Input value={m.name} onChange={(e) => setTeam(i, "name", e.target.value)} placeholder="Doctor name" data-testid={`team-name-${i}`} />
              <Input value={m.qualification || ""} onChange={(e) => setTeam(i, "qualification", e.target.value)} placeholder="Qualifications (optional)" data-testid={`team-qualification-${i}`} />
              <Button variant="ghost" size="icon" onClick={() => setS({ ...s, team_members: s.team_members.filter((_, j) => j !== i) })} data-testid={`team-remove-${i}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setS({ ...s, team_members: [...(s.team_members || []), { name: "", qualification: "" }] })} data-testid="team-add-btn"><Plus className="mr-1 h-4 w-4" />Add doctor</Button>
        </div>
      </section>
      <Card title="Website announcement (shown as a banner on top of every page; leave empty to hide)">
        <F label="Announcement (English)" full>{inp("announcement_en")}</F>
        <F label="Announcement (Kannada)" full>{inp("announcement_kn")}</F>
      </Card>
      <Card title="Contact information">
        <F label="Phone">{inp("phone")}</F>
        <F label="WhatsApp number (with country code)">{inp("whatsapp")}</F>
        <F label="Email">{inp("email")}</F>
        <F label="Address">{inp("address")}</F>
      </Card>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Clinic timings</h2>
        <div className="space-y-3">
          {s.timings.map((x, i) => (
            <div key={i} className="flex gap-2" data-testid={`timing-row-${i}`}>
              <Input value={x.days} onChange={(e) => setTiming(i, "days", e.target.value)} placeholder="Days" data-testid={`timing-days-${i}`} />
              <Input value={x.hours} onChange={(e) => setTiming(i, "hours", e.target.value)} placeholder="Hours" data-testid={`timing-hours-${i}`} />
              <Button variant="ghost" size="icon" onClick={() => setS({ ...s, timings: s.timings.filter((_, j) => j !== i) })} data-testid={`timing-remove-${i}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setS({ ...s, timings: [...s.timings, { days: "", hours: "" }] })} data-testid="timing-add-btn"><Plus className="mr-1 h-4 w-4" />Add row</Button>
        </div>
      </section>
      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={save} className="bg-blue-600 shadow-lg hover:bg-blue-700" data-testid="settings-save-btn"><Save className="mr-2 h-4 w-4" />Save changes</Button>
      </div>
    </div>
  );
}

const ServiceRow = ({ svc, onSaved, onDeleted }) => {
  const api = useAdminApi();
  const [v, setV] = useState(svc);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const save = async () => {
    try {
      const body = { title_en: v.title_en, title_kn: v.title_kn, desc_en: v.desc_en, desc_kn: v.desc_kn, icon: v.icon, order: Number(v.order) || 0 };
      const doc = svc.id ? await api("put", `/admin/services/${svc.id}`, body) : await api("post", "/admin/services", body);
      onSaved(doc);
      toast.success("Service saved");
    } catch {
      toast.error("Save failed");
    }
  };
  const del = async () => {
    if (!window.confirm(`Delete "${svc.title_en}"?`)) return;
    if (svc.id) await api("delete", `/admin/services/${svc.id}`);
    onDeleted();
    toast.success("Service deleted");
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4" data-testid="service-edit-row">
      <div className="grid gap-3 md:grid-cols-2">
        <Input value={v.title_en} onChange={set("title_en")} placeholder="Title (English)" data-testid="service-title-en" />
        <Input value={v.title_kn} onChange={set("title_kn")} placeholder="Title (Kannada)" data-testid="service-title-kn" />
        <Textarea rows={2} value={v.desc_en} onChange={set("desc_en")} placeholder="Description (English)" data-testid="service-desc-en" />
        <Textarea rows={2} value={v.desc_kn} onChange={set("desc_kn")} placeholder="Description (Kannada)" data-testid="service-desc-kn" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select value={v.icon} onValueChange={(icon) => setV({ ...v, icon })}>
          <SelectTrigger className="w-44" data-testid="service-icon-select"><SelectValue /></SelectTrigger>
          <SelectContent>{ICON_NAMES.map((n) => <SelectItem key={n} value={n}><span className="flex items-center gap-2"><ServiceIcon name={n} className="h-4 w-4" />{n}</span></SelectItem>)}</SelectContent>
        </Select>
        <Input type="number" value={v.order} onChange={set("order")} className="w-24" title="Display order" data-testid="service-order" />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={del} data-testid="service-delete-btn"><Trash2 className="mr-1 h-4 w-4 text-red-600" />Delete</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={save} data-testid="service-save-btn"><Save className="mr-1 h-4 w-4" />Save</Button>
        </div>
      </div>
    </div>
  );
};

function ServicesEditor() {
  const { services, reload } = useSite();
  const [draft, setDraft] = useState(null);
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => setDraft({ title_en: "", title_kn: "", desc_en: "", desc_kn: "", icon: "sparkles", order: services.length })} data-testid="service-add-btn"><Plus className="mr-1 h-4 w-4" />Add service</Button>
      </div>
      {draft && <ServiceRow svc={draft} onSaved={() => { setDraft(null); reload(); }} onDeleted={() => setDraft(null)} />}
      {services.map((s) => <ServiceRow key={s.id} svc={s} onSaved={reload} onDeleted={reload} />)}
    </div>
  );
}

function BackupButton() {
  const api = useAdminApi();
  const run = async () => {
    try {
      const data = await api("get", "/admin/backup");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `trupti-website-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded");
    } catch {
      toast.error("Backup failed");
    }
  };
  return <Button variant="outline" onClick={run} data-testid="backup-download-btn">Download content backup</Button>;
}

export default function WebsiteSettings() {
  return (
    <>
      <PageHeader title="Website Content" sub="Edit clinic details, doctors, services, timings, announcements and contact information shown on the website."><BackupButton /></PageHeader>
      <Tabs defaultValue="details">
        <TabsList className="mb-4"><TabsTrigger value="details" data-testid="tab-details">Clinic &amp; contact</TabsTrigger><TabsTrigger value="services" data-testid="tab-services">Services</TabsTrigger></TabsList>
        <TabsContent value="details"><SettingsForm /></TabsContent>
        <TabsContent value="services"><ServicesEditor /></TabsContent>
      </Tabs>
    </>
  );
}
