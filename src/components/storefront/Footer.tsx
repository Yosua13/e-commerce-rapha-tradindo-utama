import React from 'react';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Clock 
} from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-auto bg-slate-900 text-slate-400 border-t border-slate-800 text-xs">
      {/* Top Value Proposition Strip - Calm, Minimalist, No Icons */}
      <div className="border-b border-slate-800 bg-slate-950/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-0.5">
            <span className="font-semibold text-slate-200 block text-xs">100% Original &amp; Bergaransi</span>
            <span className="text-[11px] text-slate-400">Distributor resmi pabrikan bersertifikasi</span>
          </div>

          <div className="space-y-0.5">
            <span className="font-semibold text-slate-200 block text-xs">Kargo Spesialis Mesin Berat</span>
            <span className="text-[11px] text-slate-400">Baraka, Indah, Dakota &amp; JTR via darat &amp; laut</span>
          </div>

          <div className="space-y-0.5">
            <span className="font-semibold text-slate-200 block text-xs">Faktur Pajak &amp; PPN 11% Resmi</span>
            <span className="text-[11px] text-slate-400">e-Faktur langsung terbit untuk PKP</span>
          </div>

          <div className="space-y-0.5">
            <span className="font-semibold text-slate-200 block text-xs">B2B Wholesale &amp; Pembayaran Aman</span>
            <span className="text-[11px] text-slate-400">Corporate VA, QRIS &amp; Transfer Bank</span>
          </div>
        </div>
      </div>

      {/* Main Corporate Information Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
        {/* Column 1: Company Profile & Legalities (4 cols) */}
        <div className="lg:col-span-4 space-y-3.5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-black text-base tracking-wider">
              R
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm tracking-tight text-white leading-tight">
                PT RAPHA TRADINDO UTAMA
              </span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                Industrial Supplies &amp; Engineering Solution
              </span>
            </div>
          </div>

          <p className="text-slate-400 leading-relaxed text-[11px]">
            PT Rapha Tradindo Utama adalah perusahaan distributor dan penyedia komponen mekanikal, elektrikal, perpipaan, pompa, transmisi daya, serta keselamatan kerja (K3) untuk sektor manufaktur, pertambangan, minyak &amp; gas, dan industri pengolahan di seluruh Indonesia.
          </p>

          <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] space-y-1">
            <span className="font-semibold text-slate-300 block uppercase tracking-wider text-[10px]">
              Legalitas Badan Usaha Terdaftar:
            </span>
            <div className="grid grid-cols-2 gap-x-2 text-slate-400">
              <span>NIB: 9120004581290</span>
              <span>NPWP: 01.889.345.2-005.000</span>
              <span>SK Menkumham: AHU-0023412</span>
              <span>Standar Mutu: ISO 9001:2015</span>
            </div>
          </div>
        </div>

        {/* Column 2: Facility & Warehouse Hub (3 cols) */}
        <div className="lg:col-span-3 space-y-3">
          <h4 className="font-bold text-white text-xs uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-800 pb-2">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            Kantor &amp; Hub Gudang
          </h4>

          <div className="space-y-3 text-[11px] text-slate-400">
            <div className="space-y-1">
              <strong className="text-slate-200 block flex items-center gap-1 text-[11px]">
                <MapPin className="w-3 h-3 text-slate-400" />
                Kantor Pusat &amp; Gudang Utama Jakarta:
              </strong>
              <p className="pl-4 leading-snug">
                Jl. Kawasan Industri Pulogadung Blok C No. 18, Jatinegara, Cakung, Jakarta Timur 13920.
              </p>
            </div>

            <div className="space-y-1">
              <strong className="text-slate-200 block flex items-center gap-1 text-[11px]">
                <MapPin className="w-3 h-3 text-slate-400" />
                Distribution Hub Jawa Timur:
              </strong>
              <p className="pl-4 leading-snug">
                Kawasan Industri Maspion Unit V, Manyar, Kab. Gresik, Jawa Timur 61151.
              </p>
            </div>

            <div className="space-y-1 pt-1 border-t border-slate-800 text-slate-400">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                Senin – Jumat: 08.00 – 17.00 WIB
              </span>
              <span className="flex items-center gap-1 pl-4">
                Sabtu: 08.00 – 14.00 WIB (Bongkar Kargo)
              </span>
            </div>
          </div>
        </div>

        {/* Column 3: Layanan & Solusi - No Icons, Minimalist Clean List */}
        <div className="lg:col-span-2 space-y-3">
          <h4 className="font-bold text-white text-xs uppercase tracking-wider border-b border-slate-800 pb-2">
            Layanan &amp; Solusi
          </h4>
          <ul className="space-y-1.5 text-[11px] text-slate-400">
            <li className="hover:text-slate-200 transition-colors">Pengadaan MRO Pabrik</li>
            <li className="hover:text-slate-200 transition-colors">Faktur Pajak Elektronik</li>
            <li className="hover:text-slate-200 transition-colors">Diskon Grosir B2B (-8%)</li>
            <li className="hover:text-slate-200 transition-colors">Palletizing Kargo Kayu</li>
            <li className="hover:text-slate-200 transition-colors">Surat Penawaran (SPH)</li>
            <li className="hover:text-slate-200 transition-colors">Sertifikat Kalibrasi KAN</li>
          </ul>
        </div>

        {/* Column 4: Kontak Cepat & Mitra Kargo (3 cols) */}
        <div className="lg:col-span-3 space-y-3">
          <h4 className="font-bold text-white text-xs uppercase tracking-wider border-b border-slate-800 pb-2">
            Kontak Penjualan &amp; Kargo
          </h4>

          <div className="space-y-2 text-[11px]">
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div>
                <span className="text-slate-400 block text-[10px]">Hotline Hunting:</span>
                <span className="text-slate-200 font-mono font-semibold">(021) 460-8899 / 460-8890</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 text-slate-400 flex items-center justify-center font-bold text-xs shrink-0">
                WA
              </span>
              <div>
                <span className="text-slate-400 block text-[10px]">WhatsApp Sales Engineer:</span>
                <span className="text-slate-200 font-mono font-semibold">+62 812-8000-9988</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div>
                <span className="text-slate-400 block text-[10px]">Email Penawaran Resmi:</span>
                <span className="text-slate-200">sales@raphatradindo.co.id</span>
              </div>
            </div>
          </div>

          {/* Mitra Kargo Badges - Calm Monochrome */}
          <div className="pt-2 border-t border-slate-800">
            <span className="text-[10px] text-slate-400 block uppercase font-semibold tracking-wider mb-1.5">
              Mitra Ekspedisi Kargo Terintegrasi:
            </span>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">Baraka Kargo</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">Indah Logistik</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">Dakota Cargo</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">JNE Trucking (JTR)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar: Copyright & System Identity - Single Clean Border Tone */}
      <div className="border-t border-slate-800 bg-slate-950 py-4 text-slate-400 text-[11px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div>
            <span className="text-slate-300 font-semibold">
              © {new Date().getFullYear()} PT Rapha Tradindo Utama.
            </span>
            <span className="text-slate-400 ml-1">
              Seluruh Hak Cipta Dilindungi. Portal E-Commerce Komponen &amp; Manajemen Stok Industri.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
