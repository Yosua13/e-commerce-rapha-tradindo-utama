import React, { useState } from 'react';
import { Lock, X, Building2, Mail, Phone, User as UserIcon, ArrowRight, ShieldCheck } from 'lucide-react';
import { User } from '../../types';

interface AuthGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
  existingUsers: User[];
}

/**
 * PRD v2 Section 4.2: Checkout Auth Gate & Guest Cart Migration Modal
 * Triggered when a Guest clicks Checkout. Preserves Redis Guest Cart (`cart:guest:{session_id}`)
 * and migrates it to the authenticated User account upon Login or Registration.
 */
export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  existingUsers,
}) => {
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('procurement@cikarangsteel.co.id');
  const [password, setPassword] = useState('rapha123');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const matched = existingUsers.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!matched) {
      setError('Email belum terdaftar. Silakan gunakan tab Registrasi Akun Baru.');
      return;
    }
    onAuthenticated(matched);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setError('Nama Lengkap, Email, dan Nomor HP/WhatsApp wajib diisi.');
      return;
    }
    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      companyName: companyName.trim() || undefined,
      role: 'CUSTOMER', // PRD 4.2: Initial role is always CUSTOMER (Pelanggan Reguler)
      isBusinessApproved: false,
    };
    onAuthenticated(newUser);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#0F3D75] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-300" />
            <div>
              <h3 className="text-sm font-bold">Checkout Auth Gate</h3>
              <p className="text-[11px] text-blue-200">
                Keranjang Guest Anda di Redis otomatis disinkronkan setelah masuk
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-blue-800 text-blue-200 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setTab('LOGIN');
              setError(null);
            }}
            className={`py-2.5 text-center transition-colors ${
              tab === 'LOGIN'
                ? 'bg-white text-[#0F3D75] border-b-2 border-[#0F3D75]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Masuk Akun (Login)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('REGISTER');
              setError(null);
            }}
            className={`py-2.5 text-center transition-colors ${
              tab === 'REGISTER'
                ? 'bg-white text-[#0F3D75] border-b-2 border-[#0F3D75]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Registrasi Pelanggan
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-medium">
              {error}
            </div>
          )}

          {tab === 'LOGIN' ? (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Email Perusahaan / Pelanggan
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                />
              </div>

              {/* Quick Demo Account Pills */}
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">
                  Pilih Cepat Akun Demo:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEmail('procurement@cikarangsteel.co.id')}
                    className="px-2 py-1 rounded bg-blue-50 border border-blue-200 text-[#0F3D75] font-semibold flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    B2B (PT Cikarang Steel)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmail('hendra.gunawan@gmail.com')}
                    className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 font-medium"
                  >
                    Reguler (Hendra)
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Login &amp; Migrasi Keranjang ke Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <UserIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Ir. Budi Hartono"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Alamat Email Aktif *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="purchasing@perusahaan.co.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nomor HP / WhatsApp (Wajib) *
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    placeholder="0812xxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Perusahaan (Opsional - Untuk Upgrade B2B)
                </label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="PT / CV Nama Perusahaan"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Daftar &amp; Lanjut ke Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

