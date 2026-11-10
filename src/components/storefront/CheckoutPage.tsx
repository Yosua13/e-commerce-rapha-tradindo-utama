import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Truck, 
  MapPin, 
  Lock, 
  AlertTriangle, 
  QrCode, 
  Building, 
  CreditCard, 
  Upload, 
  CheckCircle2, 
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
  FileText,
  Navigation,
  Check
} from 'lucide-react';
import { 
  CartItem, 
  User, 
  CargoCourier, 
  ShippingAddress, 
  PaymentMethod, 
  Order 
} from '../../types';
import { 
  calculateCargoWeight, 
  calculateShippingCost, 
  calculateB2BDiscount, 
  calculateOrderTotals, 
  isDigitalPaymentAllowed, 
  formatRupiah,
  DIGITAL_PAYMENT_MAX_LIMIT 
} from '../../utils/ecommerceRules';
import { INDONESIA_REGIONS, INITIAL_COURIERS } from '../../data/mockDatabase';

interface CheckoutPageProps {
  cartItems: CartItem[];
  currentUser: User;
  onBackToCart: () => void;
  onOrderCreated: (order: Order) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  cartItems,
  currentUser,
  onBackToCart,
  onOrderCreated,
}) => {
  // Selected Province, City, District
  const [selectedProvinceName, setSelectedProvinceName] = useState('DKI Jakarta');
  const currentProvinceData = INDONESIA_REGIONS.find((p) => p.province === selectedProvinceName) || INDONESIA_REGIONS[0];
  
  const [selectedCityName, setSelectedCityName] = useState(currentProvinceData.cities[0]?.name || '');
  const currentCityData = currentProvinceData.cities.find((c) => c.name === selectedCityName) || currentProvinceData.cities[0];

  const [selectedDistrict, setSelectedDistrict] = useState(currentCityData?.districts[0] || '');

  // Address Inputs & Pinpoint Coordinates
  const [addressLabel, setAddressLabel] = useState<'KANTOR' | 'GUDANG_PROYEK' | 'RUMAH'>('KANTOR');
  const [recipientName, setRecipientName] = useState(currentUser.name || 'Bambang Supriyadi');
  const [companyName, setCompanyName] = useState(currentUser.companyName || 'PT Cikarang Steel Perkasa');
  const [phone, setPhone] = useState(currentUser.phone || '08119876543');
  const [streetAddress, setStreetAddress] = useState('Jl. Kawasan Industri Pulogadung No. 18, Blok C');
  const [postalCode, setPostalCode] = useState('13920');
  const [pinLatitude, setPinLatitude] = useState('-6.2088');
  const [pinLongitude, setPinLongitude] = useState('106.8456');
  const [isPinpointSaved, setIsPinpointSaved] = useState(true);

  // Selected Courier
  const [selectedCourierId, setSelectedCourierId] = useState<string>(INITIAL_COURIERS[0].id);
  const selectedCourier = INITIAL_COURIERS.find((c) => c.id === selectedCourierId) || INITIAL_COURIERS[0];

  // Wood pallet packaging option
  const [usePalletPackaging, setUsePalletPackaging] = useState(true);

  // Tax Invoice / e-Faktur option
  const [requestTaxInvoice, setRequestTaxInvoice] = useState(currentUser.role === 'BUSINESS_CUSTOMER');
  const [npwpNumber, setNpwpNumber] = useState('01.889.345.2-005.000');

  // Selected Payment Method
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VIRTUAL_ACCOUNT');
  const [bankAccount, setBankAccount] = useState<'BCA' | 'MANDIRI'>('BCA');
  const [proofFileUploaded, setProofFileUploaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Totals Calculation
  const totalWeightKg = calculateCargoWeight(cartItems);

  const subtotal = cartItems.reduce((sum, item) => {
    const basePrice = item.selectedBundle ? item.selectedBundle.price : item.product.price;
    return sum + basePrice * item.quantity;
  }, 0);

  const b2bDiscount = calculateB2BDiscount(subtotal, currentUser.role);
  const shippingCost = calculateShippingCost(totalWeightKg, selectedCourier, currentCityData?.multiplier || 1.0);
  const totals = calculateOrderTotals(subtotal, b2bDiscount, shippingCost, 0.11);

  // Digital payment rule check (Rp 10 Juta)
  const digitalAllowed = isDigitalPaymentAllowed(totals.grandTotal);

  useEffect(() => {
    if (!digitalAllowed && paymentMethod !== 'BANK_TRANSFER') {
      setPaymentMethod('BANK_TRANSFER');
    }
  }, [digitalAllowed, paymentMethod]);

  const handleProvinceChange = (provName: string) => {
    setSelectedProvinceName(provName);
    const prov = INDONESIA_REGIONS.find((p) => p.province === provName);
    if (prov && prov.cities.length > 0) {
      setSelectedCityName(prov.cities[0].name);
      setSelectedDistrict(prov.cities[0].districts[0] || '');
    }
  };

  const handleCityChange = (cityName: string) => {
    setSelectedCityName(cityName);
    const c = currentProvinceData.cities.find((item) => item.name === cityName);
    if (c && c.districts.length > 0) {
      setSelectedDistrict(c.districts[0]);
    }
  };

  const handleSimulatePinpoint = () => {
    const randomLat = (-6.2000 - Math.random() * 0.05).toFixed(4);
    const randomLng = (106.8000 + Math.random() * 0.09).toFixed(4);
    setPinLatitude(randomLat);
    setPinLongitude(randomLng);
    setIsPinpointSaved(true);
  };

  const handleConfirmOrder = () => {
    if (!streetAddress || !recipientName || !phone) {
      alert('Mohon lengkapi alamat pengiriman, nama penerima, dan nomor kontak.');
      return;
    }

    if (!digitalAllowed && !proofFileUploaded) {
      alert('Untuk transaksi di atas Rp 10.000.000, Anda wajib mengunggah bukti transfer bank untuk verifikasi.');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const shippingAddress: ShippingAddress = {
        recipientName,
        companyName,
        phone,
        streetAddress: `${streetAddress} (Titik Koordinat: ${pinLatitude}, ${pinLongitude})`,
        district: selectedDistrict,
        city: selectedCityName,
        province: selectedProvinceName,
        postalCode,
        label: addressLabel,
      };

      const newOrder: Order = {
        id: `ord-${Date.now().toString().slice(-6)}`,
        orderNumber: `INV/${new Date().getFullYear()}/${(new Date().getMonth() + 1).toString().padStart(2, '0')}/RTU-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        userId: currentUser.id,
        customerName: recipientName,
        customerEmail: currentUser.email,
        customerPhone: phone,
        companyName: companyName || currentUser.companyName,
        userRole: currentUser.role,
        items: cartItems.map((item) => {
          const itemPrice = item.selectedBundle ? item.selectedBundle.price : item.product.price;
          const itemWeight = item.selectedBundle ? item.selectedBundle.weightKg : item.product.weightKg;
          return {
            productId: item.product.id,
            sku: item.product.sku,
            name: item.product.name,
            unitPrice: itemPrice,
            quantity: item.quantity,
            unitWeightKg: itemWeight,
            subtotal: itemPrice * item.quantity,
            bundleName: item.selectedBundle ? item.selectedBundle.name : undefined,
            selectedBundleName: item.selectedBundle ? item.selectedBundle.name : undefined,
            imageUrl: item.selectedBundle?.imageUrl || item.product.imageUrl,
          };
        }),
        shippingAddress,
        courierName: selectedCourier.name,
        courier: selectedCourier,
        totalWeightKg,
        subtotal: totals.subtotal,
        b2bDiscount: totals.b2bDiscount,
        shippingCost: totals.shippingCost,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        paymentMethod,
        paymentStatus: digitalAllowed ? 'PAID' : 'AWAITING_VERIFICATION',
        orderStatus: digitalAllowed ? 'PROCESSING' : 'PENDING_PAYMENT',
        paymentProofUrl: proofFileUploaded ? 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=400&q=80' : undefined,
        cargoTrackingNumber: `BRK-${Math.floor(100000 + Math.random() * 900000)}`,
        cargoShippedDate: undefined,
      };

      setIsSubmitting(false);
      onOrderCreated(newOrder);
    }, 900);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">
      {/* Top Breadcrumb & Return Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <button
            onClick={onBackToCart}
            className="flex items-center gap-2 text-xs font-semibold text-[#0F3D75] hover:text-blue-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Keranjang / Belanja</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>Keranjang</span>
            <span>&gt;</span>
            <span className="text-[#C81E1E] font-bold">Pengiriman Kargo &amp; Checkout</span>
            <span>&gt;</span>
            <span>Faktur &amp; e-Faktur</span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <span className="w-2.5 h-6 bg-[#C81E1E] rounded-xs" />
              Checkout Pengiriman Kargo &amp; Pembayaran Resmi
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              PT Rapha Tradindo Utama · Spesialis Komponen Mesin &amp; Kargo Terintegrasi
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Transaksi Resmi Dilindungi e-Faktur Pajak</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Forms (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 1. Alamat Pengiriman & Titik Rumah Pengguna (Shopee Style) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#C81E1E]" />
                  Alamat Pengiriman &amp; Titik Rumah / Lokasi Pengguna
                </h2>
                <div className="flex gap-1.5">
                  {(['KANTOR', 'GUDANG_PROYEK', 'RUMAH'] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddressLabel(lbl)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                        addressLabel === lbl
                          ? 'bg-[#0F3D75] text-white border-[#0F3D75]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lbl === 'KANTOR' ? 'Kantor' : lbl === 'GUDANG_PROYEK' ? 'Gudang Proyek' : 'Rumah'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pinpoint Map Interactive Simulator */}
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center text-[#C81E1E] shrink-0">
                    <Navigation className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      Titik Lokasi Pengiriman (Pinpoint GPS Kargo):
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Latitude: {pinLatitude}, Longitude: {pinLongitude}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSimulatePinpoint}
                  className="px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 text-xs font-semibold text-slate-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#C81E1E]" />
                  <span>Perbarui Titik Lokasi / Rumah</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Nama Penerima</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    placeholder="Nama lengkap penerima"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Perusahaan / Entitas</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    placeholder="PT / CV (opsional untuk B2B)"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Nomor Telepon / WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    placeholder="08xxxxxxxxxx"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Kode Pos</label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    placeholder="13920"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Provinsi</label>
                  <select
                    value={selectedProvinceName}
                    onChange={(e) => handleProvinceChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  >
                    {INDONESIA_REGIONS.map((prov) => (
                      <option key={prov.province} value={prov.province}>
                        {prov.province}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Kota / Kabupaten</label>
                  <select
                    value={selectedCityName}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                  >
                    {currentProvinceData.cities.map((city) => (
                      <option key={city.name} value={city.name}>
                        {city.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-600 font-semibold mb-1">Alamat Jalan Lengkap &amp; Patokan</label>
                  <textarea
                    rows={2}
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    placeholder="Nama jalan, nomor gudang, RT/RW, patokan gerbang pabrik"
                  />
                </div>
              </div>
            </div>

            {/* 2. Daftar Barang & Variasi yang Dipesan */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0F3D75]" />
                  Daftar Produk &amp; Variasi Pesanan ({cartItems.length} Produk)
                </h2>
                <span className="text-xs font-mono font-bold text-[#0F3D75]">
                  Total Berat: {totalWeightKg} kg
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {cartItems.map((item, idx) => {
                  const basePrice = item.selectedBundle ? item.selectedBundle.price : item.product.price;
                  const itemWeight = item.selectedBundle ? item.selectedBundle.weightKg : item.product.weightKg;
                  const thumb = item.selectedBundle?.imageUrl || item.product.imageUrl;

                  return (
                    <div key={idx} className="py-3.5 flex items-center gap-4">
                      <img
                        src={thumb}
                        alt={item.product.name}
                        className="w-16 h-16 object-contain rounded-lg border border-slate-200 p-1 bg-slate-50 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-mono text-slate-400 block">{item.product.sku}</span>
                        <h4 className="text-xs font-bold text-slate-900 truncate">{item.product.name}</h4>
                        {item.selectedBundle && (
                          <span className="inline-block px-2 py-0.5 mt-1 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-[#0F3D75]">
                            Variasi: {item.selectedBundle.name}
                          </span>
                        )}
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {item.quantity} unit x {formatRupiah(basePrice)} · Bobot: {itemWeight * item.quantity} kg
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold font-mono text-slate-900">
                          {formatRupiah(basePrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Wood Pallet Option */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={usePalletPackaging}
                    onChange={(e) => setUsePalletPackaging(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0F3D75] focus:ring-0"
                  />
                  <span className="font-semibold text-slate-700">
                    Gunakan Pengemasan Peti / Pallet Kayu Standar Ekspedisi Kargo (Gratis untuk Mesin &amp; Komponen Berat)
                  </span>
                </label>
              </div>
            </div>

            {/* 3. Pilihan Ekspedisi Kargo Berat Spesialis */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#0F3D75]" />
                  Pilihan Ekspedisi Kargo Mesin &amp; Industri Nusantara
                </h2>
                <span className="text-xs text-slate-500">Tarif Berdasarkan Bobot {totalWeightKg} kg</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {INITIAL_COURIERS.map((courier) => {
                  const isSelected = selectedCourier.id === courier.id;
                  const estimatedCost = calculateShippingCost(totalWeightKg, courier, currentCityData?.multiplier || 1.0);

                  return (
                    <button
                      key={courier.id}
                      type="button"
                      onClick={() => setSelectedCourierId(courier.id)}
                      className={`p-3.5 rounded-lg border text-left transition-all flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? 'border-[#0F3D75] bg-blue-50/60 ring-2 ring-[#0F3D75]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">{courier.name}</span>
                          <span className="text-[10px] text-blue-700 font-semibold bg-blue-100 px-1.5 py-0.5 rounded">
                            {courier.estimatedDays}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                          {courier.description}
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] text-slate-400">Min {courier.minChargeKg} kg</span>
                        <span className="font-mono font-bold text-xs text-[#C81E1E]">
                          {formatRupiah(estimatedCost)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Faktur Pajak & Legalitas Perusahaan (B2B) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  Penerbitan Faktur Pajak &amp; e-Faktur Elektronik Resmi
                </h2>
              </div>

              <div className="space-y-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={requestTaxInvoice}
                    onChange={(e) => setRequestTaxInvoice(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-0"
                  />
                  <span className="font-semibold text-slate-800">
                    Terbitkan Faktur Pajak Elektronik PPN 11% (e-Faktur DJP untuk PKP Perusahaan)
                  </span>
                </label>

                {requestTaxInvoice && (
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Nomor Pokok Wajib Pajak (NPWP)</label>
                      <input
                        type="text"
                        value={npwpNumber}
                        onChange={(e) => setNpwpNumber(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs focus:outline-none"
                        placeholder="16 digit NPWP"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Nama PKP / Entitas Pajak</label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs focus:outline-none"
                        placeholder="Nama PT sesuai SK Kemenkeu"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 5. Metode Pembayaran & Ketentuan Threshold Rp 10 Juta */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#C81E1E]" />
                  Pilihan Metode Pembayaran
                </h2>
              </div>

              {!digitalAllowed && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3 text-xs text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      Transaksi Melebihi Batas Pembayaran Otomatis ({formatRupiah(DIGITAL_PAYMENT_MAX_LIMIT)})
                    </span>
                    <p className="mt-0.5 text-amber-800 leading-relaxed">
                      Sesuai regulasi korporat perbankan Indonesia, transaksi di atas Rp 10.000.000 dialihkan ke <strong>Transfer Rekening Koran Perusahaan</strong> demi keamanan dan audit faktur pajak resmi.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {/* Virtual Account */}
                <button
                  type="button"
                  disabled={!digitalAllowed}
                  onClick={() => setPaymentMethod('VIRTUAL_ACCOUNT')}
                  className={`p-3.5 rounded-lg border text-left transition-all ${
                    paymentMethod === 'VIRTUAL_ACCOUNT'
                      ? 'border-[#0F3D75] bg-blue-50/70 ring-2 ring-[#0F3D75]'
                      : digitalAllowed
                      ? 'border-slate-200 bg-white hover:bg-slate-50 cursor-pointer'
                      : 'border-slate-200 bg-slate-100 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Building className="w-4 h-4 text-[#0F3D75]" />
                    <span className="font-bold text-slate-900">Corporate VA</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">BCA &amp; Mandiri Virtual Account</p>
                </button>

                {/* QRIS */}
                <button
                  type="button"
                  disabled={!digitalAllowed}
                  onClick={() => setPaymentMethod('QRIS')}
                  className={`p-3.5 rounded-lg border text-left transition-all ${
                    paymentMethod === 'QRIS'
                      ? 'border-[#0F3D75] bg-blue-50/70 ring-2 ring-[#0F3D75]'
                      : digitalAllowed
                      ? 'border-slate-200 bg-white hover:bg-slate-50 cursor-pointer'
                      : 'border-slate-200 bg-slate-100 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-900">QRIS Dinamis</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Scan langsung via m-Banking</p>
                </button>

                {/* Bank Transfer Manual */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('BANK_TRANSFER')}
                  className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                    paymentMethod === 'BANK_TRANSFER'
                      ? 'border-[#0F3D75] bg-blue-50/70 ring-2 ring-[#0F3D75]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#C81E1E]" />
                    <span className="font-bold text-slate-900">Transfer Bank</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Verifikasi Bukti Transfer</p>
                </button>
              </div>

              {/* Bank Transfer Detail */}
              {paymentMethod === 'BANK_TRANSFER' && (
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3 text-xs">
                  <span className="font-bold text-slate-800 block">
                    Rekening Resmi PT Rapha Tradindo Utama:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-white rounded border border-slate-200">
                      <span className="font-bold text-blue-800 block">Bank Central Asia (BCA)</span>
                      <span className="font-mono font-bold text-sm text-slate-900 block mt-0.5">889-012-7788</span>
                      <span className="text-[11px] text-slate-500">a.n PT Rapha Tradindo Utama (KCP Pulogadung)</span>
                    </div>
                    <div className="p-3 bg-white rounded border border-slate-200">
                      <span className="font-bold text-blue-900 block">Bank Mandiri</span>
                      <span className="font-mono font-bold text-sm text-slate-900 block mt-0.5">125-00-9988-7711</span>
                      <span className="text-[11px] text-slate-500">a.n PT Rapha Tradindo Utama (Cabang Jakarta)</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unggah Bukti Transfer Bank (Wajib untuk validasi bagian Keuangan):
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setProofFileUploaded(true)}
                        className={`px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                          proofFileUploaded
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {proofFileUploaded ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600" />
                            <span>Bukti_Transfer_RTU_Valid.pdf (Terunggah)</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 text-slate-500" />
                            <span>Pilih File Bukti Transfer (PDF / JPG)</span>
                          </>
                        )}
                      </button>

                      {proofFileUploaded && (
                        <button
                          type="button"
                          onClick={() => setProofFileUploaded(false)}
                          className="text-xs text-red-600 underline"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Order Summary & Action (4 cols) */}
          <div className="lg:col-span-4 sticky top-20 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3 uppercase tracking-wide">
                Ringkasan Pembayaran Kargo
              </h3>

              <div className="space-y-2.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal Barang ({cartItems.length} Produk)</span>
                  <span className="font-mono text-slate-900 font-semibold">{formatRupiah(totals.subtotal)}</span>
                </div>

                {totals.b2bDiscount > 0 && (
                  <div className="flex justify-between text-blue-700 font-semibold">
                    <span>Diskon B2B Wholesale (-8%)</span>
                    <span className="font-mono">-{formatRupiah(totals.b2bDiscount)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <div>
                    <span>Biaya Kargo ({totalWeightKg} kg)</span>
                    <span className="block text-[10px] text-slate-400">{selectedCourier.name}</span>
                  </div>
                  <span className="font-mono text-slate-900 font-semibold">{formatRupiah(totals.shippingCost)}</span>
                </div>

                <div className="flex justify-between">
                  <span>PPN 11% (Faktur Resmi)</span>
                  <span className="font-mono text-slate-900 font-semibold">{formatRupiah(totals.taxAmount)}</span>
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
                  <div>
                    <span className="font-bold text-sm text-slate-900 block">Total Tagihan:</span>
                    <span className="text-[10px] text-slate-400">Termasuk PPN &amp; Kargo</span>
                  </div>
                  <span className="font-mono font-extrabold text-xl text-[#C81E1E]">
                    {formatRupiah(totals.grandTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmOrder}
                disabled={isSubmitting}
                className="w-full py-3.5 px-4 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:bg-slate-400"
              >
                <span>{isSubmitting ? 'Memproses Pesanan...' : 'Buat Pesanan & Terbitkan Invoice'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 text-[11px] text-slate-500 space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Jaminan barang asli 100% bergaransi</span>
                </div>
                <div className="flex items-center gap-1.5 text-blue-700">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Koneksi transaksi terenkripsi SSL 256-bit</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
