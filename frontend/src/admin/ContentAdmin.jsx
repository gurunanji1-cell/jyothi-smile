import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, Trash2, Plus, Pencil, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAdminApi, PageHeader } from "@/admin/shared";
import { http, imageUrl } from "@/lib/api";
import { shrinkImage, fmtSize } from "@/lib/shrinkImage";

export function GalleryAdmin() {
  const api = useAdminApi();
  const [items, setItems] = useState([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const load = useCallback(() => http.get("/gallery").then((r) => setItems(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);

  const upload = async (files) => {
    setBusy(true);
    let before = 0, after = 0;
    for (const file of files) {
      const small = await shrinkImage(file);
      before += file.size;
      after += small.size;
      const fd = new FormData();
      fd.append("file", small);
      fd.append("caption", caption);
      try {
        await api("post", "/admin/gallery", fd);
      } catch {
        toast.error(`Upload failed: ${file.name}`);
      }
    }
    setBusy(false);
    setCaption("");
    fileRef.current.value = "";
    toast.success(after < before ? `Gallery updated — photos optimised (${fmtSize(before)} → ${fmtSize(after)})` : "Gallery updated");
    load();
  };
  const del = async (id) => {
    if (!window.confirm("Delete this photo?")) return;
    await api("delete", `/admin/gallery/${id}`);
    setItems((x) => x.filter((g) => g.id !== id));
    toast.success("Photo deleted");
  };

  return (
    <>
      <PageHeader title="Gallery" sub="Upload and delete clinic photographs shown on the public Gallery page." />
      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5"><Label className="text-xs">Caption (optional)</Label><Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Treatment room" data-testid="gallery-caption-input" /></div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files.length && upload([...e.target.files])} data-testid="gallery-file-input" />
        <Button onClick={() => fileRef.current.click()} disabled={busy} className="bg-blue-600 hover:bg-blue-700" data-testid="gallery-upload-btn"><Upload className="mr-2 h-4 w-4" />{busy ? "Uploading…" : "Upload photos"}</Button>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="admin-gallery-grid">
        {items.map((g) => (
          <div key={g.id} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white" data-testid="admin-gallery-item">
            <img src={g.src || imageUrl(g.image_id)} alt={g.caption} className="aspect-square w-full object-cover" loading="lazy" />
            {g.caption && <p className="truncate px-3 py-2 text-xs text-slate-600">{g.caption}</p>}
            <button onClick={() => del(g.id)} data-testid={`gallery-delete-${g.id}`} className="absolute right-2 top-2 rounded-md bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {!items.length && <p className="col-span-full py-10 text-center text-sm text-slate-500">No photos yet. Upload your first clinic photo.</p>}
      </div>
    </>
  );
}

const EMPTY = { name: "", text: "", rating: 5, treatment: "" };

export function TestimonialsAdmin() {
  const api = useAdminApi();
  const [items, setItems] = useState([]);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => http.get("/testimonials").then((r) => setItems(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    const body = { name: edit.name, text: edit.text, rating: Number(edit.rating), treatment: edit.treatment };
    try {
      if (edit.id) await api("put", `/admin/testimonials/${edit.id}`, body);
      else await api("post", "/admin/testimonials", body);
      setEdit(null);
      toast.success("Testimonial saved");
      load();
    } catch {
      toast.error("Please fill name and review");
    }
  };
  const del = async (id) => {
    if (!window.confirm("Delete this testimonial?")) return;
    await api("delete", `/admin/testimonials/${id}`);
    setItems((x) => x.filter((t) => t.id !== id));
    toast.success("Testimonial deleted");
  };

  return (
    <>
      <PageHeader title="Testimonials" sub="Add only genuine reviews shared by your patients, with their permission.">
        <Button onClick={() => setEdit(EMPTY)} className="bg-blue-600 hover:bg-blue-700" data-testid="testimonial-add-btn"><Plus className="mr-1 h-4 w-4" />Add testimonial</Button>
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((t) => (
          <div key={t.id} className="rounded-lg border border-slate-200 bg-white p-5" data-testid="admin-testimonial-card">
            <div className="flex gap-0.5 text-amber-400">{Array.from({ length: t.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
            <p className="mt-3 text-sm text-slate-700">"{t.text}"</p>
            <p className="mt-3 text-sm font-semibold text-slate-900">{t.name}{t.treatment && <span className="font-normal text-slate-500"> · {t.treatment}</span>}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEdit(t)} data-testid={`testimonial-edit-${t.id}`}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button>
              <Button size="sm" variant="outline" onClick={() => del(t.id)} data-testid={`testimonial-delete-${t.id}`}><Trash2 className="mr-1 h-3.5 w-3.5 text-red-600" />Delete</Button>
            </div>
          </div>
        ))}
        {!items.length && <p className="col-span-full py-10 text-center text-sm text-slate-500">No testimonials yet.</p>}
      </div>
      <Dialog open={!!edit} onOpenChange={() => setEdit(null)}>
        <DialogContent data-testid="testimonial-dialog">
          <DialogHeader><DialogTitle>{edit?.id ? "Edit testimonial" : "Add testimonial"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div className="space-y-1.5"><Label>Patient name</Label><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-testid="testimonial-name-input" /></div>
              <div className="space-y-1.5"><Label>Review</Label><Textarea rows={4} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} data-testid="testimonial-text-input" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Rating (1-5)</Label><Input type="number" min={1} max={5} value={edit.rating} onChange={(e) => setEdit({ ...edit, rating: e.target.value })} data-testid="testimonial-rating-input" /></div>
                <div className="space-y-1.5"><Label>Treatment (optional)</Label><Input value={edit.treatment} onChange={(e) => setEdit({ ...edit, treatment: e.target.value })} data-testid="testimonial-treatment-input" /></div>
              </div>
            </div>
          )}
          <DialogFooter><Button className="bg-blue-600 hover:bg-blue-700" onClick={save} data-testid="testimonial-save-btn">Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function UsersAdmin() {
  const api = useAdminApi();
  const [data, setData] = useState(null);
  const load = useCallback(() => api("get", "/users").then(setData), [api]);
  useEffect(() => {
    load();
  }, [load]);
  const setRole = async (uid, role) => {
    try {
      await api("patch", `/users/${uid}/role`, { role });
      toast.success("Role updated");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Update failed");
    }
  };
  return (
    <>
      <PageHeader title="Staff Access" sub="People who have signed in to the dashboard. Only admins can see patient data." />
      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white" data-testid="users-list">
        {data?.users.map((u) => (
          <div key={u.user_id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm" data-testid="user-row">
            <span className="truncate">{u.email || u.user_id}</span>
            <select value={u.role} onChange={(e) => setRole(u.user_id, e.target.value)} className="rounded-md border border-slate-300 px-2 py-1 text-sm" data-testid={`user-role-${u.user_id}`}>
              {data.roles.map((r) => <option key={r} value={r}>{r === "member" ? "member (no access)" : r}</option>)}
            </select>
          </div>
        ))}
      </div>
    </>
  );
}
