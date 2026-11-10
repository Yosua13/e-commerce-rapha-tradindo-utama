import React, { useState } from 'react';
import { Users, ShieldCheck, UserCheck, Search, Building2, Phone, Mail } from 'lucide-react';
import { User, UserRole } from '../../types';

interface CustomersManagerViewProps {
  users: User[];
  onUpdateUserRole: (userId: string, newRole: UserRole) => void;
}

export const CustomersManagerView: React.FC<CustomersManagerViewProps> = ({
  users,
  onUpdateUserRole,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.companyName && u.companyName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleToggleRole = (user: User) => {
    const targetRole: UserRole = user.role === 'BUSINESS_CUSTOMER' ? 'CUSTOMER' : 'BUSINESS_CUSTOMER';
    onUpdateUserRole(user.id, targetRole);

    const msg = targetRole === 'BUSINESS_CUSTOMER'
      ? `Hak Akses B2B Berhasil Diberikan ke ${user.name} (${user.companyName || 'Perusahaan'}). Diskon 8% otomatis aktif!`
      : `Status ${user.name} dikembalikan ke Pelanggan Reguler.`;
    
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Alert Notification if updated */}
      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notification}</span>
          <button onClick={() => setNotification(null)} className="text-emerald-600 hover:text-emerald-900">
            ✕
          </button>
        </div>
      )}

      {/* Top Search Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0F3D75]" />
            Manajemen Pengguna &amp; Upgrade Role B2B (Modul 2)
          </h3>
          <p className="text-[11px] text-slate-500">
            Persetujuan akun enterprise berbadan hukum (PT/CV) untuk fasilitas termin PO &amp; diskon kargo
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari Pelanggan / Perusahaan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F3D75]"
          />
        </div>
      </div>

      {/* Customer List Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
          Daftar Pengguna Terdaftar (Sinkronisasi Redis Session Role)
        </div>

        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-semibold">
            <tr>
              <th className="px-3.5 py-2.5">Nama &amp; Perusahaan</th>
              <th className="px-3.5 py-2.5">Kontak (Email &amp; HP)</th>
              <th className="px-3.5 py-2.5 text-center">Status Akun</th>
              <th className="px-3.5 py-2.5 text-center">Hak Akses B2B</th>
              <th className="px-3.5 py-2.5 text-center">Aksi Upgrade Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const isBusiness = u.role === 'BUSINESS_CUSTOMER';
              const isAdmin = u.role === 'ADMIN';

              return (
                <tr key={u.id} className="hover:bg-slate-50/60">
                  <td className="px-3.5 py-3">
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    {u.companyName && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3 text-[#0F3D75]" />
                        <span>{u.companyName}</span>
                      </div>
                    )}
                  </td>

                  <td className="px-3.5 py-3 space-y-0.5 text-[11px]">
                    <div className="flex items-center gap-1 text-slate-600">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{u.email}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-600 font-mono">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{u.phone}</span>
                    </div>
                  </td>

                  <td className="px-3.5 py-3 text-center">
                    {isAdmin ? (
                      <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-white">
                        Administrator
                      </span>
                    ) : isBusiness ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-blue-100 text-[#0F3D75] border border-blue-200">
                        <ShieldCheck className="w-3 h-3 text-blue-700" />
                        Pelanggan Bisnis
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded bg-slate-100 text-slate-600">
                        Pelanggan Reguler
                      </span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 text-center text-[11px]">
                    {isBusiness ? (
                      <span className="text-emerald-700 font-medium">Diskon 8% + Faktur Pajak</span>
                    ) : (
                      <span className="text-slate-400">Harga Katalog Standar</span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 text-center">
                    {!isAdmin && (
                      <button
                        onClick={() => handleToggleRole(u)}
                        className={`px-3 py-1 rounded text-[11px] font-semibold transition-colors ${
                          isBusiness
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                            : 'bg-[#0F3D75] hover:bg-blue-900 text-white shadow-xs'
                        }`}
                      >
                        {isBusiness ? 'Turunkan ke Reguler' : 'Ubah Jadi Pelanggan Bisnis'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
