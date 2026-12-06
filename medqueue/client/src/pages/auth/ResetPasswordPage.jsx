import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import Button from '../../components/ui/Button';
import { resetPassword } from '../../services/authService';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [requestError, setRequestError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};

    if (!token) nextErrors.token = 'A password recovery link is required.';
    if (!form.password) nextErrors.password = 'Password is required.';
    if (form.password && (form.password.length < 8 || new TextEncoder().encode(form.password).length > 72)) nextErrors.password = 'Password must be at least 8 characters and no more than 72 bytes.';
    if (!form.confirmPassword) nextErrors.confirmPassword = 'Please confirm your password.';
    if (form.password && form.confirmPassword && form.password !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    setMessage('');
    setRequestError('');

    try {
      const response = await resetPassword({ token, password: form.password, confirmPassword: form.confirmPassword });
      setMessage(response.data.message);
    } catch (error) {
      setRequestError(error.response?.data?.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Reset password" subtitle="Set a new secure password for your account." roleLabel="Password recovery">
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormInput label="New password" name="password" type="password" value={form.password} onChange={handleChange} error={errors.password} placeholder="Enter new password" />
        <FormInput label="Confirm new password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword} placeholder="Confirm new password" />

        {errors.token && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errors.token}</div>}
        {message && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}
        {requestError && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{requestError}</div>}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Updating password...' : 'Reset password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
