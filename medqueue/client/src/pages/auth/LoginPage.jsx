import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import { login } from '../../services/authService';
import { useAuth } from '../../contexts/useAuth';

const initialState = {
  email: '',
  password: '',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { loginPatient } = useAuth();
  const [form, setForm] = useState(initialState);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim()) nextErrors.email = 'Email is required';
    if (!form.password) nextErrors.password = 'Password is required';
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      const response = await login({
        email: form.email,
        password: form.password,
      });

      const { token, user } = response.data;
      if (!token || user?.role !== 'patient') {
        throw new Error('The server did not return a valid patient session.');
      }

      loginPatient(user, token);
      toast.success('Login successful');
      navigate('/dashboard');
    } catch (error) {
      const serverMessage = error?.response?.data?.message || error.message || 'Unable to log in. Please try again.';
      toast.error(serverMessage);
      setErrors({ general: serverMessage });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Access your patient dashboard and queue updates."
      footerText="New to MedQueue?"
      footerLink="/register"
      footerLinkText="Create account"
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <FormInput
          label="Email address"
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          placeholder="you@example.com"
          required
          autoComplete="email"
          error={errors.email}
        />

        <FormInput
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          placeholder="Enter your password"
          required
          autoComplete="current-password"
          error={errors.password}
        />

        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <input type="checkbox" className="rounded border-slate-300" />
            Remember me
          </label>
          <Link to="/forgot-password" className="font-medium text-primary-600 hover:text-primary-500">
            Forgot password?
          </Link>
        </div>

        {errors.general && <p className="text-sm text-red-500">{errors.general}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-primary-600 px-4 py-3 font-semibold text-white transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>

        <div className="relative flex items-center justify-center">
          <span className="absolute inset-x-0 border-t border-slate-200 dark:border-slate-700" />
          <span className="relative bg-white px-3 text-xs uppercase tracking-[0.2em] text-slate-400 dark:bg-slate-900 dark:text-slate-300">
            Or continue as
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link to="/doctor-login" className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-medium text-slate-700 transition hover:border-primary-200 hover:bg-primary-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            Doctor login
          </Link>
          <Link to="/admin-login" className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-medium text-slate-700 transition hover:border-primary-200 hover:bg-primary-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            Admin login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
