import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import AuthLayout from '../../components/auth/AuthLayout';
import FormInput from '../../components/auth/FormInput';
import Button from '../../components/ui/Button';
import { useAuth } from '../../contexts/useAuth';
import { loginDoctor as requestDoctorLogin } from '../../services/authService';

export default function DoctorLoginPage() {
  const navigate = useNavigate();
  const { loginDoctor } = useAuth();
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
      const response = await requestDoctorLogin(form);
      const { token, user } = response.data;
      if (!token || user?.role !== 'doctor') throw new Error('The server did not return a valid doctor session.');
      loginDoctor(user, token);
      navigate('/doctor-dashboard');
    } catch (error) {
      setServerMessage(error.response?.data?.message || error.message || 'Doctor login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Doctor login" subtitle="Access your practice dashboard and queue updates securely." roleLabel="Doctor access">
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormInput label="Registered email" name="email" type="email" value={form.email} onChange={handleChange} error={errors.email} placeholder="doctor@medqueue.in" />
        <FormInput label="Password" name="password" type="password" value={form.password} onChange={handleChange} error={errors.password} placeholder="Enter your password" />

        {serverMessage && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{serverMessage}</div>}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Verifying...' : 'Login as Doctor'}
        </Button>
      </form>
    </AuthLayout>
  );
}
