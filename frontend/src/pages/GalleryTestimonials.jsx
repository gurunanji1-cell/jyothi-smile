import { useEffect, useState } from "react";
import { Star, ImageIcon, MessageSquareQuote, ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useLang, usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";
import { http, imageUrl } from "@/lib/api";

const useList = (path) => {
  const [items, setItems] = useState(null);
  useEffect(() => {
    http.get(path).then((r) => setItems(r.data)).catch(() => setItems([]));
  }, [path]);
  return items;
};

const Empty = ({ icon: Icon, text, testid }) => (
  <div className="flex flex-col items-center rounded-[2rem] border border-dashed border-slate-300 py-20 text-center text-slate-500" data-testid={testid}>
    <Icon className="h-10 w-10 text-slate-300" strokeWidth={1.4} /><p className="mt-4">{text}</p>
  </div>
);

const srcOf = (g) => g.src || imageUrl(g.image_id);

const Tile = ({ g, onOpen, featured }) => (
  <button onClick={onOpen} data-testid={featured ? "gallery-featured" : "gallery-item"}
    className={`group relative block w-full overflow-hidden rounded-3xl bg-slate-100 text-left shadow-sm ring-1 ring-slate-200 transition-shadow duration-300 hover:shadow-xl ${featured ? "md:col-span-2" : ""}`}>
    <img src={srcOf(g)} alt={g.caption || "Trupti Dental Clinic"} loading={featured ? "eager" : "lazy"} decoding="async"
      className={`w-full transition-transform duration-700 group-hover:scale-[1.03] ${featured ? "max-h-[78vh] object-contain" : "aspect-[4/3] object-cover"}`} />
    {g.caption && (
      <span className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-4 pt-10 text-sm text-white ${featured ? "" : "opacity-0 transition-opacity duration-300 group-hover:opacity-100"}`}>{g.caption}</span>
    )}
  </button>
);

export function Gallery() {
  const { t } = useLang();
  const items = useList("/gallery");
  const [idx, setIdx] = useState(null);
  usePageTitle(t("gallery_title"));
  const n = items?.length || 0;
  const go = (d) => setIdx((i) => (i + d + n) % n);
  useEffect(() => {
    if (idx === null) return undefined;
    const k = (e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const active = idx !== null ? items[idx] : null;
  return (
    <>
      <PageHero over={t("nav_gallery")} title={t("gallery_title")} testid="gallery-title" />
      <section className="mx-auto max-w-7xl px-5 pb-24 lg:px-8">
        {items && !items.length && <Empty icon={ImageIcon} text={t("gallery_empty")} testid="gallery-empty" />}
        <div className="grid gap-5 md:grid-cols-2" data-testid="gallery-grid">
          {items?.map((g, i) => <Tile key={g.id} g={g} featured={i === 0 && g.featured} onOpen={() => setIdx(i)} />)}
        </div>
        <Dialog open={!!active} onOpenChange={() => setIdx(null)}>
          <DialogContent className="max-w-5xl border-0 bg-slate-950 p-3" data-testid="gallery-lightbox">
            {active && (
              <div className="relative">
                <img src={srcOf(active)} alt={active.caption} className="max-h-[80vh] w-full rounded-lg object-contain" />
                {active.caption && <p className="px-2 pt-3 text-sm text-slate-300">{active.caption} <span className="text-slate-500">· {idx + 1} / {n}</span></p>}
                {n > 1 && (<>
                  <button onClick={() => go(-1)} aria-label="Previous photo" data-testid="lightbox-prev" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-slate-900 shadow hover:bg-white"><ChevronLeft className="h-5 w-5" /></button>
                  <button onClick={() => go(1)} aria-label="Next photo" data-testid="lightbox-next" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-slate-900 shadow hover:bg-white"><ChevronRight className="h-5 w-5" /></button>
                </>)}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </section>
    </>
  );
}

export function Testimonials() {
  const { t } = useLang();
  const items = useList("/testimonials");
  usePageTitle(t("testimonials_title"));
  return (
    <>
      <PageHero over={t("nav_testimonials")} title={t("testimonials_title")} testid="testimonials-title" />
      <section className="mx-auto max-w-7xl px-5 pb-24 lg:px-8">
        {items && !items.length && <Empty icon={MessageSquareQuote} text={t("testimonials_empty")} testid="testimonials-empty" />}
        <div className="columns-1 gap-6 md:columns-2 lg:columns-3">
          {items?.map((x) => (
            <figure key={x.id} className="mb-6 break-inside-avoid rounded-3xl border border-slate-200 bg-white p-8" data-testid="testimonial-card">
              <div className="flex gap-1 text-amber-400">{Array.from({ length: x.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
              <blockquote className="mt-4 leading-relaxed text-slate-700">"{x.text}"</blockquote>
              <figcaption className="mt-6">
                <span className="block font-semibold text-slate-900">{x.name}</span>
                {x.treatment && <span className="text-sm text-teal-700">{x.treatment}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}
