import { Clock, Headphones, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { SITE_CONFIG } from "../config/site";

export function ContactSupportSection() {
  return (
    <section
      aria-labelledby="contact-support-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Headphones className="h-3.5 w-3.5" />
            <span>{SITE_CONFIG.support.heading}</span>
          </div>
          <h2
            id="contact-support-heading"
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            {SITE_CONFIG.developer.attributedLine}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            {SITE_CONFIG.support.description}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:min-w-[420px]">
          <a
            href={SITE_CONFIG.developer.emailHref}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-brand-500 hover:bg-indigo-50/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white">
              <Mail className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Email Support</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 group-hover:text-brand-600">
                {SITE_CONFIG.developer.email}
              </p>
            </div>
          </a>

          <a
            href={SITE_CONFIG.developer.mobileHref}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-brand-500 hover:bg-indigo-50/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Phone className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Direct Mobile</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-brand-600">
                {SITE_CONFIG.developer.mobile}
              </p>
            </div>
          </a>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400" />
            {SITE_CONFIG.developer.name} ({SITE_CONFIG.developer.role})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {SITE_CONFIG.support.availability}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
            {SITE_CONFIG.support.responseSla}
          </span>
        </div>
        <span>{SITE_CONFIG.legal.copyright}</span>
      </div>
    </section>
  );
}
