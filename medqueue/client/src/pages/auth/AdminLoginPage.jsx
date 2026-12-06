import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import Button from '../../components/ui/Button';
import { useAuth } from '../../contexts/useAuth';
import { loginAdmin as requestAdminLogin } from '../../services/authService';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverMessage, setServerMessage] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.email) nextErrors.email = 'Email is required.';
    if (!form.password) nextErrors.password = 'Password is required.';
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    setServerMessage('');

    try {
      const response = await requestAdminLogin(form);
      const { token, user } = response.data;
      if (!token || user?.role !== 'admin') throw new Error('The server did not return a valid administrator session.');
      loginAdmin(user, token);
      navigate('/admin-dashboard');
    } catch (error) {
      setServerMessage(error.response?.data?.message || error.message || 'Admin login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Admin login" subtitle="Secure hospital operations and oversight access." roleLabel="Admin access">
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormInput label="Admin email" name="email" type="email" value={form.email} onChange={handleChange} error={errors.email} placeholder="admin@medqueue.in" />
        <FormInput label="Password" name="password" type="password" value={form.password} onChange={handleChange} error={errors.password} placeholder="Enter administrator password" />

        {serverMessage && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{serverMessage}</div>}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Authenticating...' : 'Login as Admin'}
        </Button>
      </form>
    </AuthLayout>
  );
}
