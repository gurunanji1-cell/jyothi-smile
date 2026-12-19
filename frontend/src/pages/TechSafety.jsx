import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldPlus, ScanLine, Sparkles, MessageCircle, ArrowRight, Check } from "lucide-react";
import { WaLink } from "@/components/site/WhatsAppCta";
import { usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";

const ART = "https://customer-assets-v7afamib.emergentagent.net/job_jyothi-smile--1h9v792x/artifacts/191d9cd010b9f8fd_Advanced%20Dental%20Technology%2C%20Exceptional%20Care.png";
const crop = (x) => ({ backgroundImage: `url("${ART}")`, backgroundSize: "314% auto", backgroundPosition: `${x}% 62.7%` });

export const TECH_CARDS = [
  { id: "sterilisation", icon: ShieldPlus, title: "B-Class Autoclave Sterilisation", style: crop(2.9), alt: "B-Class dental autoclave",
    desc: "We use advanced B-Class autoclave technology for sterilising reusable dental instruments through appropriate sterilisation cycles, supporting high standards of clinical hygiene and patient safety." },
  { id: "scanner", icon: ScanLine, title: "Advanced Intraoral Digital Scanner", style: crop(74.9), alt: "Intraoral digital scanner with 3D dental scan",
    desc: "Experience modern digital dentistry with intraoral scanning technology. Digital impressions offer a comfortable alternative to conventional impression materials in suitable dental procedures." },
  { id: "hygiene", icon: Sparkles, title: "A Clean and Safe Dental Environment", img: "/images/hero.jpg", alt: "Clean, modern dental treatment room",
    desc: "We follow appropriate instrument handling, disinfection, sterilisation and clinical hygiene protocols to maintain a clean and reassuring environment for our patients." },
];

const CardImage = ({ c }) => (
  <div className="relative aspect-[1.18] overflow-hidden">
    {c.img ? <img src={c.img} alt={c.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
      : <div role="img" aria-label={c.alt} style={c.style} className="h-full w-full bg-no-repeat transition-transform duration-700 group-hover:scale-105" />}
  </div>
);

const TechCard = ({ c, i }) => (
  <motion.article initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
    data-testid={`tech-card-${c.id}`}
    className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_-20px_rgba(15,23,42,0.25)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-24px_rgba(15,118,110,0.35)]">
    <CardImage c={c} />
    <div className="p-7">
      <span className="-mt-14 relative flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-lg"><c.icon className="h-6 w-6" strokeWidth={1.6} /></span>
      <h3 className="mt-5 font-display text-2xl font-semibold leading-tight text-slate-900">{c.title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">{c.desc}</p>
    </div>
  </motion.article>
);

const Intro = ({ as: H = "h2" }) => (
  <>
    <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">Advanced Technology &amp; Patient Safety</p>
    <H className="mt-3 max-w-3xl font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">Advanced Technology. Thoughtful Care. Your Safety Matters.</H>
    <p className="mt-4 max-w-2xl text-base text-slate-600 md:text-lg">At Trupti Dental Clinic, we combine modern dental technology with careful hygiene practices to provide comfortable, precise and reassuring dental care.</p>
  </>
);

export function TechSection() {
  return (
    <section className="relative bg-white py-24" data-testid="home-tech-safety">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-sky-50/70 to-transparent" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div><Intro /></div>
          <Link to="/technology" data-testid="home-tech-link" className="inline-flex shrink-0 items-center gap-1 font-semibold text-teal-700 transition-[gap] hover:gap-2">Learn more <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">{TECH_CARDS.map((c, i) => <TechCard key={c.id} c={c} i={i} />)}</div>
      </div>
    </section>
  );
}

const DETAILS = [
  { card: 0, heading: "How we sterilise instruments", points: [
    "Reusable instruments are cleaned, packed and sterilised in a B-Class autoclave between patients.",
    "B-Class autoclaves use vacuum steam cycles designed for wrapped and hollow dental instruments.",
    "Appropriate sterilisation cycles are selected for each type of instrument load.",
    "Sterilised instruments stay in sealed pouches until they are opened for your treatment.",
  ] },
  { card: 1, heading: "Benefits of digital intraoral scanning", points: [
    "A small handheld scanner captures a 3D image of your teeth, instead of traditional impression trays in suitable cases.",
    "Many patients find it more comfortable, with less gagging than conventional impression material.",
    "You can see your scan on screen while the dentist explains your treatment.",
    "The dentist will advise whether digital scanning is suitable for your specific procedure.",
  ] },
  { card: 2, heading: "Our clinic hygiene practices", points: [
    "Treatment surfaces are cleaned and disinfected between patients.",
    "Single-use items such as gloves, masks and suction tips are used where appropriate.",
    "Careful hand hygiene and instrument handling protocols are followed by our team.",
    "Clinical waste is segregated and disposed of according to applicable guidelines.",
  ] },
];

export default function TechPage() {
  usePageTitle("Technology & Safety");
  return (
    <>
      <PageHero over="Technology & Safety" title="Advanced Technology. Thoughtful Care. Your Safety Matters." testid="tech-title"
        sub="At Trupti Dental Clinic, we combine modern dental technology with careful hygiene practices to provide comfortable, precise and reassuring dental care." />
      <section className="mx-auto max-w-7xl space-y-20 px-5 pb-20 lg:px-8">
        {DETAILS.map((d, i) => {
          const c = TECH_CARDS[d.card];
          return (
            <div key={c.id} className="grid items-center gap-10 lg:grid-cols-2" data-testid={`tech-detail-${c.id}`}>
              <div className={`overflow-hidden rounded-[2rem] shadow-xl shadow-slate-900/10 ${i % 2 ? "lg:order-2" : ""}`}><CardImage c={c} /></div>
              <div>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><c.icon className="h-6 w-6" strokeWidth={1.6} /></span>
                <h2 className="mt-5 font-display text-3xl font-medium text-slate-900 sm:text-4xl">{c.title}</h2>
                <p className="mt-3 text-slate-600">{c.desc}</p>
                <h3 className="mt-6 font-semibold text-slate-900">{d.heading}</h3>
                <ul className="mt-3 space-y-2.5">
                  {d.points.map((p) => <li key={p} className="flex gap-3 text-slate-700"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white"><Check className="h-3 w-3" /></span>{p}</li>)}
                </ul>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-slate-400">Images are representative of the technology used. Photos of the clinic's own equipment can be added in the Gallery.</p>
      </section>
      <section className="bg-teal-700 grain relative overflow-hidden">
        <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-16 md:flex-row md:items-center lg:px-8">
          <div>
            <h2 className="font-display text-4xl font-medium text-white">Ready for comfortable, careful dental care?</h2>
            <p className="mt-2 text-teal-50">Message us on WhatsApp and our team will get back to you.</p>
          </div>
          <WaLink testid="tech-whatsapp-btn" className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-base font-semibold text-teal-800 shadow-lg transition-transform hover:-translate-y-1">
            <MessageCircle className="h-5 w-5" /> Enquire on WhatsApp
          </WaLink>
        </div>
      </section>
    </>
  );
}
