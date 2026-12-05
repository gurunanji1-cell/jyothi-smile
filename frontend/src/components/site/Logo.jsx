import { Link } from "react-router-dom";

export const ToothMark = ({ className = "h-10 w-10" }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="18" fill="#0F766E" />
    <path d="M32 17c-3-3-8-4-12-2-5 3-6 9-4 15 2 5 3 9 4 15 1 4 5 4 6 0l2-8c1-3 3-3 4-3s3 0 4 3l2 8c1 4 5 4 6 0 1-6 2-10 4-15 2-6 1-12-4-15-4-2-9-1-12 2z" fill="#fff" />
    <path d="M40 20c3 1 5 4 4 8" stroke="#0F766E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <circle cx="49" cy="14" r="3" fill="#7DD3FC" />
  </svg>
);

export const Logo = ({ light = false }) => (
  <Link to="/" data-testid="site-logo" className="flex items-center gap-3 group">
    <ToothMark className="h-12 w-12 transition-transform duration-300 group-hover:rotate-[-6deg]" />
    <span className="leading-none">
      <span className={`block font-display text-3xl font-bold tracking-tight sm:text-4xl ${light ? "text-white" : "text-slate-900"}`}>Trupti</span>
      <span className={`block font-accent text-xs font-semibold uppercase tracking-[0.28em] ${light ? "text-teal-200" : "text-teal-700"}`}>Dental Clinic</span>
    </span>
  </Link>
);
