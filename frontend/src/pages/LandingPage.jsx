import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  Database,
  FileCheck2,
  FolderLock,
  HardDrive,
  KeyRound,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import PublicFooter from '../components/layout/PublicFooter';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const FEATURES = [
  {
    icon: Building2,
    title: 'True Multi-Tenancy',
    description:
      'Every college, department, or team operates in a logically isolated workspace enforced at the API and PostgreSQL RLS layers.',
  },
  {
    icon: FolderLock,
    title: 'Private Storage Buckets',
    description:
      'Files never sit at public URLs. Access happens exclusively via short-lived, authorized signed URLs after membership checks.',
  },
  {
    icon: Share2,
    title: 'Expiring Share Controls',
    description:
      'Share with colleagues or issue hashed expiring links with view-only or download permissions and instant revocation.',
  },
  {
    icon: HardDrive,
    title: 'Atomic Quota Protection',
    description:
      'Row-locked database storage reservations eliminate concurrent quota bypass and keep tenant usage accurate in real time.',
  },
  {
    icon: Users,
    title: 'Role-Based Access Control',
    description:
      'Fine-grained Super Admin, Organization Admin, and Member roles keep administrative operations strictly scoped.',
  },
  {
    icon: FileCheck2,
    title: 'Upload Safety Pipeline',
    description:
      'Extension allowlists, MIME checks, binary magic-byte inspection, and SVG script rejection safeguard every upload.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Create your organization vault',
    description:
      'Sign up with Supabase Auth and launch a dedicated tenant workspace in seconds with isolated folders and storage limits.',
  },
  {
    step: '02',
    title: 'Invite members & assign roles',
    description:
      'Add classmates, faculty, or teammates with Org Admin or Member permissions using hashed, expiring invitations.',
  },
  {
    step: '03',
    title: 'Store, organize & share safely',
    description:
      'Drag and drop documents, organize nested folders, monitor live analytics, and share securely with audit logs.',
  },
];

const PLANS = [
  {
    name: 'Free Campus',
    price: '$0',
    period: '/month',
    tagline: 'Ideal for student projects & study groups.',
    features: [
      '512 MB isolated tenant storage',
      '25 MB max file upload size',
      'Up to 10 workspace members',
      'RLS tenant isolation & signed URLs',
      'Expiring share links & trash recovery',
    ],
    cta: 'Start Free',
    highlight: false,
  },
  {
    name: 'Department Pro',
    price: '$19',
    period: '/month',
    tagline: 'Built for labs, clubs & academic departments.',
    features: [
      '25 GB isolated tenant storage',
      '50 MB max file upload size',
      'Unlimited organization members',
      'Full activity audit log history',
      'Custom share-link expiry policies',
    ],
    cta: 'Deploy Workspace',
    highlight: true,
  },
  {
    name: 'University Enterprise',
    price: 'Custom',
    period: '',
    tagline: 'Dedicated oversight across every campus unit.',
    features: [
      'Custom multi-terabyte quotas',
      'Super Admin multi-org console',
      'Organization suspension controls',
      'Priority SLA & security reviews',
      'Dedicated Supabase infrastructure',
    ],
    cta: 'Contact Team',
    highlight: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 grid-backdrop dark:border-slate-900">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-gradient-to-b from-brand-500/15 via-blue-500/10 to-transparent blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 sm:px-6 lg:px-8 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="brand" className="mb-5 px-3 py-1">
              <Sparkles className="h-3 w-3" />
              Multi-Tenant SaaS File Vault
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
              Secure file vaults,{' '}
              <span className="bg-gradient-to-r from-blue-600 to-brand-600 bg-clip-text text-transparent">
                isolated per organization
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
              CampusDrive gives colleges, departments, and teams a private, centralized cloud workspace with PostgreSQL Row Level Security, short-lived signed URLs, and atomic storage quotas.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/register">
                <Button size="lg" className="w-full sm:w-auto px-7">
                  Create Free Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto px-7">
                  Sign In to Vault
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Powered by React · Express · Supabase PostgreSQL · Private Storage
            </p>
          </div>

          {/* Product UI Mockup */}
          <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-modal dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-3 rounded-md bg-slate-100 px-3 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                campusdrive.app/dashboard
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-12">
              <div className="space-y-2 rounded-xl bg-slate-50 p-3 md:col-span-3 dark:bg-slate-800/50">
                <div className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white">
                  Apex Institute Vault
                </div>
                {['Dashboard', 'My Files', 'Recent', 'Shared', 'Members', 'Admin Panel'].map((item, i) => (
                  <div
                    key={item}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      i === 0
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item}
                  </div>
                ))}
              </div>
              <div className="space-y-4 md:col-span-9">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { k: 'Isolation', v: 'RLS Active' },
                    { k: 'Bucket Mode', v: 'Private' },
                    { k: 'URL Policy', v: 'Signed 120s' },
                    { k: 'Quota Lock', v: 'Atomic' },
                  ].map((s) => (
                    <div key={s.k} className="rounded-xl border border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.k}</p>
                      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{s.v}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="inline-flex items-center gap-1.5">
                      <UploadCloud className="h-4 w-4 text-brand-600" />
                      Tenant-Scoped Vault Structure
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400">Verified</span>
                  </div>
                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-slate-900">
                      <span>/apex-institute/semester-6/os-lab-manual.pdf</span>
                      <Badge tone="brand">Org A Only</Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-slate-900">
                      <span>/horizon-robotics/rover-cad-specs.zip</span>
                      <Badge tone="blue">Org B Only</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
            Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Everything modern organizations expect from a file vault
          </h2>
          <p className="mt-3 text-slate-500 dark:text-slate-400">
            Designed from the ground up for strict tenant separation, speed, and operational visibility.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="surface-card p-6 transition hover:-translate-y-0.5 hover:shadow-soft">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/10 to-brand-600/15 text-brand-600 dark:text-brand-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-slate-100 bg-slate-50/70 py-20 dark:border-slate-900 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Launch an isolated workspace in under a minute
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((item) => (
              <div key={item.step} className="surface-card p-6">
                <span className="text-3xl font-extrabold text-brand-600/25 dark:text-brand-400/30">
                  {item.step}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-brand-950 to-slate-900 p-8 text-white sm:p-12 lg:p-14">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Defense-in-Depth Architecture
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Zero cross-tenant leakage by design
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                CampusDrive never trusts client-supplied organization filters. Every request passes through JWT verification, membership enforcement, Zod validation, and PostgreSQL Row Level Security.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { icon: KeyRound, t: 'Supabase Auth JWT', d: 'Verified server-side on every protected request.' },
                { icon: Database, t: 'PostgreSQL RLS', d: 'Tenant predicates enforced inside the database engine.' },
                { icon: Lock, t: 'Private Storage', d: 'Objects stored under {org_id}/{file_id}/ paths.' },
                { icon: ShieldCheck, t: 'Audit Trail', d: 'Immutable logs for uploads, shares & admin actions.' },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                  <Icon className="h-5 w-5 text-indigo-300" />
                  <h3 className="mt-3 text-sm font-semibold">{t}</h3>
                  <p className="mt-1 text-xs text-slate-300">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
            Plans
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Flexible storage plans for every campus team
          </h2>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col justify-between rounded-2xl p-7 ${
                plan.highlight
                  ? 'border-2 border-brand-600 bg-white shadow-soft dark:bg-slate-900'
                  : 'surface-card'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                  {plan.highlight && <Badge tone="brand">Popular</Badge>}
                </div>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{plan.tagline}</p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{plan.price}</span>
                  {plan.period && <span className="text-sm text-slate-500">{plan.period}</span>}
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>
              <Link to="/register" className="mt-8 block">
                <Button variant={plan.highlight ? 'primary' : 'secondary'} className="w-full">
                  {plan.cta}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-16 dark:border-slate-900 dark:bg-slate-900/40">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ready to organize your organization’s digital vault?
          </h2>
          <p className="mt-3 text-slate-500 dark:text-slate-400">
            Create your CampusDrive workspace in minutes with free-tier Vercel, Render, and Supabase deployment support.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link to="/register">
              <Button size="lg">
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
