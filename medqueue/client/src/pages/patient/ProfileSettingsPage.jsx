import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/useAuth';
import { getPatientProfile, updatePatientProfile } from '../../services/patientService';

const emptyProfile = { name: '', email: '', phone: '', age: '', gender: '', address: '' };

export default function ProfileSettingsPage() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    getPatientProfile()
      .then((response) => {
        if (!active) return;
        const value = response.data.data.profile;
        setProfile({ ...emptyProfile, ...value, age: value.age == null ? '' : String(value.age), phone: value.phone || '' });
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Profile could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const change = (event) => setProfile((current) => ({ ...current, [event.target.name]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!profile.name.trim()) return setError('Full name is required.');
    if (profile.age && (!/^\d+$/.test(profile.age) || Number(profile.age) < 1 || Number(profile.age) > 120)) return setError('Age must be a whole number between 1 and 120.');
    if (profile.address.length > 500) return setError('Address must be 500 characters or fewer.');

    const payload = { name: profile.name.trim(), gender: profile.gender.trim(), address: profile.address.trim() };
    if (profile.age) payload.age = Number(profile.age);
    setSaving(true);
    try {
      const response = await updatePatientProfile(payload);
      const saved = response.data.data.profile;
      setProfile({ ...emptyProfile, ...saved, age: saved.age == null ? '' : String(saved.age), phone: saved.phone || '' });
      updateUser(saved);
      setMessage('Profile updated.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Profile could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-80 animate-pulse rounded-xl bg-slate-100" />;
  if (error && !profile.email && !profile.phone) return <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Account</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Profile settings</h2><p className="mt-1 text-sm text-slate-500">Review your contact information and update personal details.</p></header>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {message && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
      <form onSubmit={save} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <label className="block text-sm font-medium text-slate-700">Full name<input name="name" value={profile.name} onChange={change} maxLength={120} required className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Email address<input type="email" value={profile.email} readOnly aria-readonly="true" className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-600" /><span className="mt-1 block text-xs text-slate-500">Contact changes require verification and aren’t enabled here.</span></label>
          <label className="block text-sm font-medium text-slate-700">Mobile number<input type="tel" value={profile.phone} readOnly aria-readonly="true" className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-600" /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Age<input name="age" type="number" min="1" max="120" step="1" value={profile.age} onChange={change} className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></label>
          <label className="block text-sm font-medium text-slate-700">Gender<input name="gender" value={profile.gender} onChange={change} maxLength={40} className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></label>
        </div>
        <label className="block text-sm font-medium text-slate-700">Address<textarea name="address" rows="3" maxLength={500} value={profile.address} onChange={change} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></label>
        <div className="flex justify-end border-t border-slate-100 pt-4"><button type="submit" disabled={saving} className="inline-flex h-11 items-center justify-center rounded-lg bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </div>
  );
}
