import { Menu, X, HeartPulse } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';

const links = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/#about' },
  { label: 'How It Works', to: '/#how-it-works' },
  { label: 'Contact', to: '/#contact' },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, doctor, logout, loading } = useAuth();
  const navigate = useNavigate();
  const currentUser = user || doctor;
  const dashboardPath = currentUser?.role === 'admin'
    ? '/admin-dashboard'
    : currentUser?.role === 'doctor'
      ? '/doctor-dashboard'
      : '/dashboard';
  const closeMenu = () => setIsOpen(false);
  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="MedQueue home">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight text-navy">MedQueue</div>
          </div>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map(({ label, to }) => (
            <Link key={label} to={to} className="text-sm font-medium text-slate-600 transition hover:text-primary">
              {label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {!loading && (currentUser ? (
            <>
              <Link to={dashboardPath} className="text-sm font-semibold text-slate-700 transition hover:text-primary">Dashboard</Link>
              <button type="button" onClick={handleLogout} className="inline-flex items-center justify-center rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-semibold text-slate-700 transition hover:text-primary">Login</Link>
              <Link to="/register" className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-blue-700">Get Started</Link>
            </>
          ))}
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 md:hidden"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Toggle menu"
          aria-expanded={isOpen}
          aria-controls="mobile-navigation"
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {isOpen && (
        <div id="mobile-navigation" className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {links.map(({ label, to }) => (
              <Link key={label} to={to} onClick={closeMenu} className="text-sm font-medium text-slate-600">
                {label}
              </Link>
            ))}
            {!loading && (currentUser ? (
              <>
                <Link to={dashboardPath} onClick={closeMenu} className="text-sm font-semibold text-slate-700">Dashboard</Link>
                <button type="button" onClick={handleLogout} className="inline-flex w-full items-center justify-center rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700">Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={closeMenu} className="text-sm font-semibold text-slate-700">Login</Link>
                <Link to="/register" onClick={closeMenu} className="inline-flex w-full items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-blue-700">Get Started</Link>
              </>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
