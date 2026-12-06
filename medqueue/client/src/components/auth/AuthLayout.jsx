import { Link } from 'react-router-dom';

export default function AuthLayout({
  title,
  subtitle,
  children,
  footerText,
  footerLink,
  footerLinkText,
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-50 px-4 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white/80 shadow-xl backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/80">
        <div className="grid min-h-[680px] md:grid-cols-2">
          <div className="hidden bg-gradient-to-br from-primary-600 via-primary-500 to-indigo-600 p-10 text-white md:flex md:flex-col md:justify-between">
            <div>
              <div className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-sm font-medium backdrop-blur">
                MedQueue
              </div>
              <h1 className="mt-8 text-4xl font-bold leading-tight">Healthcare access, simplified.</h1>
              <p className="mt-4 max-w-md text-sm text-sky-50/90">
                Book appointments faster, reduce waiting time, and keep care continuous for patients and staff.
              </p>
            </div>
            <div className="space-y-3 text-sm text-sky-50/90">
              <p>• Secure patient and clinician access</p>
              <p>• Role-based dashboard flows</p>
              <p>• Trusted hospital and queue operations</p>
            </div>
          </div>

          <div className="flex items-center justify-center p-6 sm:p-10">
            <div className="w-full max-w-md">
              <div className="mb-8 text-center md:text-left">
                <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-primary-600">
                  ← Back to home
                </Link>
                <h2 className="mt-4 text-3xl font-bold text-slate-900 dark:text-white">{title}</h2>
                {subtitle && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{subtitle}</p>}
              </div>
              {children}
              {(footerText || footerLink) && (
                <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
                  {footerText}{' '}
                  {footerLink && (
                    <Link to={footerLink} className="font-semibold text-primary-600 hover:text-primary-500">
                      {footerLinkText}
                    </Link>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
