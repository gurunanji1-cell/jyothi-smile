import { useEffect, useState } from "react";
import { Star, ImageIcon, MessageSquareQuote } from "lucide-react";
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

export function Gallery() {
  const { t } = useLang();
  const items = useList("/gallery");
  const [active, setActive] = useState(null);
  usePageTitle(t("gallery_title"));
  return (
    <>
      <PageHero over={t("nav_gallery")} title={t("gallery_title")} testid="gallery-title" />
      <section className="mx-auto max-w-7xl px-5 pb-24 lg:px-8">
        {items && !items.length && <Empty icon={ImageIcon} text={t("gallery_empty")} testid="gallery-empty" />}
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3" data-testid="gallery-grid">
          {items?.map((g) => (
            <button key={g.id} onClick={() => setActive(g)} data-testid="gallery-item" className="mb-5 block w-full overflow-hidden rounded-3xl">
              <img src={imageUrl(g.image_id)} alt={g.caption || "Jyothi Dental Clinic"} loading="lazy" className="w-full transition-transform duration-500 hover:scale-105" />
              {g.caption && <p className="bg-white px-1 pt-2 text-left text-sm text-slate-600">{g.caption}</p>}
            </button>
          ))}
        </div>
        <Dialog open={!!active} onOpenChange={() => setActive(null)}>
          <DialogContent className="max-w-4xl p-2" data-testid="gallery-lightbox">
            {active && <img src={imageUrl(active.image_id)} alt={active.caption} className="max-h-[80vh] w-full rounded-lg object-contain" />}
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
