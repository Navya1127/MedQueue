import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import { register } from '../../services/authService';

const initialState = {
  name: '',
  email: '',
  phone: '',
  age: '',
  gender: '',
  address: '',
  password: '',
  confirmPassword: '',
  termsAccepted: false,
};

export default function RegisterPage() {
  const navigate = useNavigate();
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
    if (!form.name.trim()) nextErrors.name = 'Full name is required';
    if (!form.email.trim()) nextErrors.email = 'Email is required';
    if (!/^\d{10}$/.test(form.phone.trim())) nextErrors.phone = 'Enter a valid 10-digit mobile number';
    if (!form.age || Number(form.age) < 1 || Number(form.age) > 120) nextErrors.age = 'Enter a valid age';
    if (!form.gender) nextErrors.gender = 'Select your gender';
    if (!form.address.trim()) nextErrors.address = 'Address is required';
    if (!form.password) nextErrors.password = 'Password is required';
    if (form.password.length < 8) nextErrors.password = 'Password must be at least 8 characters';
    if (form.confirmPassword !== form.password) nextErrors.confirmPassword = 'Passwords do not match';
    if (!form.termsAccepted) nextErrors.termsAccepted = 'Accept the terms to continue';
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
      await register({
        fullName: form.name.trim(),
        email: form.email.trim(),
        mobile: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        age: Number(form.age),
        gender: form.gender,
        address: form.address.trim(),
        termsAccepted: form.termsAccepted,
      });

      toast.success('Registration successful');
      navigate('/login');
    } catch (error) {
      const serverMessage = error?.response?.data?.message || 'Unable to register right now';
      toast.error(serverMessage);
      setErrors({ general: serverMessage });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="Join MedQueue and manage your care journey."
      footerText="Already have an account?"
      footerLink="/login"
      footerLinkText="Sign in"
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <FormInput
          label="Full name"
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Jane Doe"
          required
          error={errors.name}
        />

        <FormInput
          label="Email address"
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          placeholder="jane@example.com"
          required
          autoComplete="email"
          error={errors.email}
        />

        <FormInput
          label="Phone number"
          name="phone"
          value={form.phone}
          onChange={handleChange}
          placeholder="9876543210"
          required
          autoComplete="tel"
          error={errors.phone}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <FormInput
            label="Age"
            name="age"
            type="number"
            value={form.age}
            onChange={handleChange}
            placeholder="Age in years"
            required
            error={errors.age}
          />
          <div className="space-y-2">
            <label htmlFor="gender" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Gender <span className="text-red-500">*</span>
            </label>
            <select
              id="gender"
              name="gender"
              value={form.gender}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-800 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              <option value="">Select</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
            {errors.gender && <p className="text-xs text-red-500">{errors.gender}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="address" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Address <span className="text-red-500">*</span>
          </label>
          <textarea
            id="address"
            name="address"
            value={form.address}
            onChange={handleChange}
            required
            rows={2}
            className="w-full rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-800 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
          {errors.address && <p className="text-xs text-red-500">{errors.address}</p>}
        </div>

        <FormInput
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          placeholder="Create a password"
          required
          autoComplete="new-password"
          error={errors.password}
        />

        <FormInput
          label="Confirm password"
          name="confirmPassword"
          type="password"
          value={form.confirmPassword}
          onChange={handleChange}
          placeholder="Repeat your password"
          required
          autoComplete="new-password"
          error={errors.confirmPassword}
        />

        <label className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={form.termsAccepted}
            onChange={(event) => setForm((prev) => ({ ...prev, termsAccepted: event.target.checked }))}
            className="mt-1 rounded border-slate-300"
          />
          <span>
            I accept the terms and conditions.
            {errors.termsAccepted && <span className="mt-1 block text-xs text-red-500">{errors.termsAccepted}</span>}
          </span>
        </label>

        {errors.general && <p className="text-sm text-red-500">{errors.general}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-primary-600 px-4 py-3 font-semibold text-white transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
