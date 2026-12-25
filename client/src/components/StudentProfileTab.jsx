import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import ThemedSelect from './ThemedSelect.jsx';
import WhatsAppButton from './WhatsAppButton.jsx';
import { apiRequest } from '../api/client.js';
import { COURSE_BOARDS } from '../config/site.js';

export default function StudentProfileTab({
  user,
  setUser,
  unlockedCoursesCount = 0,
  totalCoursesCount = 0,
}) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [board, setBoard] = useState(user?.board || 'ICSE');
  const [studentClass, setStudentClass] = useState(user?.studentClass || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setBoard(user.board || 'ICSE');
    setStudentClass(user.studentClass || '');
  }, [user]);

  const boardOptions = useMemo(() => {
    const base = COURSE_BOARDS.map((b) => ({ value: b, label: b }));
    if (board && !COURSE_BOARDS.includes(board)) {
      base.unshift({ value: board, label: board });
    }
    return base;
  }, [board]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    if (name.trim().length < 2) {
      setProfileMsg({ type: 'error', text: 'Full name must be at least 2 characters long.' });
      return;
    }
    setProfileBusy(true);
    try {
      const res = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: {
          name: name.trim(),
          phone: phone.trim(),
          board,
          studentClass: studentClass.trim(),
        },
      });
      if (res.user) setUser(res.user);
      setProfileMsg({
        type: 'success',
        text: res.message || 'Profile details updated successfully.',
      });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'Could not update profile.' });
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPassMsg({ type: '', text: '' });
    if (newPassword.length < 6) {
      setPassMsg({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    setPassBusy(true);
    try {
      const res = await apiRequest('/auth/password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg({
        type: 'success',
        text: res.message || 'Password updated successfully.',
      });
    } catch (err) {
      setPassMsg({ type: 'error', text: err.message || 'Could not update password.' });
    } finally {
      setPassBusy(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Identity Overview Banner */}
      <div className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs">
        <div className="h-20 bg-navy-mesh border-b-2 border-gold" />
        <div className="px-6 sm:px-8 pb-6 -mt-10 relative flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-gold to-[#86611c] text-2xl font-bold text-white border-4 border-white shadow-lg">
              {(user?.name || 'S').slice(0, 2).toUpperCase()}
            </div>
            <div className="pb-1">
              <h2 className="font-display text-xl font-bold text-navy">{user?.name}</h2>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Email Verified Student
            </span>
            <span className="rounded-full bg-parchment border border-line px-3 py-1 text-xs font-semibold text-navy">
              {unlockedCoursesCount} of {totalCoursesCount} Books Unlocked
            </span>
          </div>
        </div>
      </div>

      {/* Edit Profile & Change Password Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Edit Profile Details */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="flex items-start gap-3 border-b border-line pb-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
              <User className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-navy">Edit Profile Details</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Correct spelling mistakes or update your board, class, and phone number.
              </p>
            </div>
          </div>

          {profileMsg.text && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                profileMsg.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          {/* Read-only Registered Email */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Registered Email ID
              </label>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500">
                <Lock className="h-3 w-3 text-gold" /> Locked
              </span>
            </div>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className="w-full rounded-xl border border-line bg-parchment/70 pl-9 pr-3 py-2.5 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Email ID cannot be changed because your course access, study materials, and tests are
              linked to it.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name *
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative z-20">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Board / Track
              </label>
              <ThemedSelect
                value={board}
                onChange={setBoard}
                options={boardOptions}
                variant="light"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Class / Level
              </label>
              <input
                type="text"
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                placeholder="e.g., Class XI"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileBusy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
          >
            <Save className="h-4 w-4 text-gold-light" />
            <span>{profileBusy ? 'Saving Profile...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        {/* Change Password + WhatsApp Help */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-xs space-y-4"
          >
            <div className="flex items-start gap-3 border-b border-line pb-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-parchment border border-gold/30 text-navy">
                <KeyRound className="h-5 w-5 text-gold" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-navy">Change Password</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update your sign-in password anytime.
                </p>
              </div>
            </div>

            {passMsg.text && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  passMsg.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {passMsg.text}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password *
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={passBusy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-gold-light" />
              <span>{passBusy ? 'Updating Password...' : 'Update Password'}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-gold/40 bg-parchment p-5 space-y-3">
            <p className="text-xs text-slate-700 leading-relaxed">
              Need help unlocking a course book, study material, or correcting your registered
              email? Message the teacher directly on WhatsApp with{' '}
              <strong className="text-navy">{user?.email}</strong>.
            </p>
            <WhatsAppButton
              size="sm"
              label="WhatsApp Teacher"
              message={`Hello Sir/Ma'am, I am ${user?.name} (${user?.email}). I have a question regarding my student account / course access at THE CONCEPT.`}
              className="rounded-lg"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
