import { useState } from 'react';

import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import Button from '../../components/ui/Button';
import { forgotPassword } from '../../services/authService';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!email) {
      setError('Email is required.');
      return;
    }

    setLoading(true);

    try {
      const response = await forgotPassword({ email });
      setMessage(response.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Forgot password" subtitle="Reset your password securely using your registered account email." roleLabel="Account recovery">
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormInput label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" error={error} />

        {message && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Sending reset link...' : 'Send reset instructions'}
        </Button>
      </form>
    </AuthLayout>
  );
}
