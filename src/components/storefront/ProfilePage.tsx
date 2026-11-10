import React, { useState } from 'react';
import { 
  User as UserIcon, 
  MapPin, 
  ClipboardList, 
  Star, 
  ShieldCheck, 
  Edit3, 
  Phone, 
  Mail, 
  Building2, 
  CheckCircle2, 
  Navigation, 
  Plus, 
  Trash2, 
  Truck, 
  FileText, 
  ArrowLeft,
  Calendar,
  Camera,
  ExternalLink,
  Save,
  Clock,
  Lock,
  Eye,
  EyeOff,
  Search,
  MessageCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Package,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { User, Order, Product, ShippingAddress, UserRole } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';
import { validateAddressInput, validatePasswordChange } from '../../utils/adminAndProfileOps';

interface ProfilePageProps {
  currentUser: User;
  onUpdateUser: (updatedUser: Partial<User>) => void;
  orders: Order[];
  onBackToStore: () => void;
  onViewInvoice: (order: Order) => void;
  onReorderProduct?: (productId: string) => void;
}

export type ProfileTab = 
  | 'PROFILE' 
  | 'ADDRESSES' 
  | 'CHANGE_PASSWORD' 
  | 'ORDERS' 
  | 'RATINGS' 
  | 'B2B_MEMBER';

export type OrdersSubTab = 'CARGO_HISTORY' | 'ITEMS_HISTORY';

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  onUpdateUser,
  orders: initialOrders,
  onBackToStore,
  onViewInvoice,
}) => {
  // Navigation State
  const [activeTab, setActiveTab] = useState<ProfileTab>('PROFILE');
  const [ordersSubTab, setOrdersSubTab] = useState<OrdersSubTab>('ITEMS_HISTORY');
  const [saveSuccessToast, setSaveSuccessToast] = useState<string | null>(null);

  // Orders State (allows marking order as finished or reviewed)
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [reviewedOrderIds, setReviewedOrderIds] = useState<Set<string>>(new Set());

  // Profile Form State
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState(currentUser.phone || '08119876543');
  const [companyName, setCompanyName] = useState(currentUser.companyName || 'PT Cikarang Steel Perkasa');
  const [gender, setGender] = useState<'LAKI_LAKI' | 'PEREMPUAN'>('LAKI_LAKI');
  const [birthDate, setBirthDate] = useState('1988-06-15');
  const [avatarUrl, setAvatarUrl] = useState(
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
  );

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Addresses State with GPS Pinpoint (Titik Rumah Pengguna)
  const [addresses, setAddresses] = useState<Array<ShippingAddress & { id: string; isDefault: boolean; lat: string; lng: string; note: string }>>([
    {
      id: 'addr-1',
      recipientName: currentUser.name,
      companyName: currentUser.companyName || 'PT Cikarang Steel Perkasa',
      phone: currentUser.phone || '08119876543',
      streetAddress: 'Jl. Kawasan Industri Pulogadung Blok C No. 18, RT 04 / RW 02',
      district: 'Cakung',
      city: 'Jakarta Timur',
      province: 'DKI Jakarta',
      postalCode: '13920',
      label: 'KANTOR',
      isDefault: true,
      lat: '-6.2088',
      lng: '106.8456',
      note: 'Gerbang Biru samping pos satpam utama, dekat gudang logistik loading kontainer.',
    },
    {
      id: 'addr-2',
      recipientName: currentUser.name,
      companyName: '',
      phone: currentUser.phone || '08119876543',
      streetAddress: 'Komplek Permata Hijau Residence Blok D2 No. 15',
      district: 'Kebon Jeruk',
      city: 'Jakarta Barat',
      province: 'DKI Jakarta',
      postalCode: '11530',
      label: 'RUMAH',
      isDefault: false,
      lat: '-6.1824',
      lng: '106.7721',
      note: 'Titik Rumah: Rumah cat putih pagar hitam, bel samping pintu.',
    },
  ]);

  // Address edit modal / form inside tab
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrLabel, setAddrLabel] = useState<'KANTOR' | 'GUDANG_PROYEK' | 'RUMAH'>('RUMAH');
  const [addrLat, setAddrLat] = useState('-6.2000');
  const [addrLng, setAddrLng] = useState('106.8166');
  const [addrNote, setAddrNote] = useState('');
  const [isAddingNewAddr, setIsAddingNewAddr] = useState(false);

  // Orders Tab Filter (Shopee Style)
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | 'UNPAID' | 'PROCESSING' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [cargoStatusFilter, setCargoStatusFilter] = useState<'ALL' | 'UNPAID' | 'PROCESSING' | 'SHIPPED' | 'COMPLETED'>('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');

  // Active Review Modal State (Untuk Menambahkan Ulasan Pesanan Selesai)
  const [reviewingOrder, setReviewingOrder] = useState<Order | null>(null);
  const [reviewRatingProduct, setReviewRatingProduct] = useState(5);
  const [reviewRatingShipping, setReviewRatingShipping] = useState(5);
  const [reviewRatingService, setReviewRatingService] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [selectedQuickTags, setSelectedQuickTags] = useState<string[]>(['Barang Asli 100%', 'Packing Pallet Kayu Rapi']);
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=400&q=80'
  ]);

  // Tracking Modal State for Cargo
  const [selectedTrackingOrder, setSelectedTrackingOrder] = useState<Order | null>(null);
  const [copiedResi, setCopiedResi] = useState<string | null>(null);

  // Reviews List
  const [reviewsList, setReviewsList] = useState([
    {
      id: 'rev-01',
      productName: 'Deep Groove Ball Bearing 6312-2RS C3 High Temperature',
      bundleBought: 'Box Hemat Isi 5 Pcs',
      rating: 5,
      date: '2026-02-05 14:20',
      comment: 'Barang asli SKF bergaransi dan nomor seri tercetak jelas. Dipasang di motor induksi 15kW putarannya halus dan stabil. Kargo Baraka cepat sampai.',
      reply: 'Terima kasih telah berbelanja di PT Rapha Tradindo Utama! Semoga mesin produksi lancar selalu.',
      photos: ['https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=300&q=80']
    },
    {
      id: 'rev-02',
      productName: 'Ball Valve Flange Stainless Steel SS304 2 Inch ANSI 150',
      bundleBought: 'Standar Unit',
      rating: 5,
      date: '2026-01-28 09:15',
      comment: 'Material SS304 asli tebal, sertifikat uji pabrik terlampir dalam kardus kargo. Respon sales engineer sangat memuaskan.',
      reply: 'Siap melayani kembali untuk kebutuhan project industri Anda.',
      photos: []
    },
  ]);

  // Toast trigger helper
  const triggerToast = (msg: string) => {
    setSaveSuccessToast(msg);
    setTimeout(() => setSaveSuccessToast(null), 3000);
  };

  // Save Profile Handler
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      name,
      email,
      phone,
      companyName,
    });
    triggerToast('Perubahan profil berhasil disimpan!');
  };

  // Save Change Password Handler
  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    const validation = validatePasswordChange(currentPassword, newPassword, confirmPassword);
    if (!validation.valid) {
      setPasswordError(validation.error || 'Password tidak valid');
      return;
    }

    // Success
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    triggerToast('Password akun Anda berhasil diperbarui!');
  };

  // Add / Save Address
  const handleSaveAddress = () => {
    const addrCheck = validateAddressInput({
      recipientName: addrRecipient,
      streetAddress: addrStreet,
      city: addrCity,
    });
    if (!addrCheck.valid) {
      alert(addrCheck.error);
      return;
    }

    if (editingAddrId) {
      setAddresses((prev) =>
        prev.map((a) =>
          a.id === editingAddrId
            ? {
                ...a,
                recipientName: addrRecipient,
                phone: addrPhone,
                streetAddress: addrStreet,
                city: addrCity,
                postalCode: addrPostal,
                label: addrLabel,
                lat: addrLat,
                lng: addrLng,
                note: addrNote,
              }
            : a
        )
      );
    } else {
      const newAddr = {
        id: `addr-${Date.now()}`,
        recipientName: addrRecipient,
        companyName: currentUser.companyName,
        phone: addrPhone || currentUser.phone || '08123456789',
        streetAddress: addrStreet,
        district: 'Kecamatan Terpilih',
        city: addrCity,
        province: 'DKI Jakarta',
        postalCode: addrPostal || '13920',
        label: addrLabel,
        isDefault: addresses.length === 0,
        lat: addrLat,
        lng: addrLng,
        note: addrNote,
      };
      setAddresses([...addresses, newAddr]);
    }

    setIsAddingNewAddr(false);
    setEditingAddrId(null);
    triggerToast('Alamat dan titik koordinat rumah berhasil disimpan!');
  };

  const handleStartEditAddr = (addr: typeof addresses[0]) => {
    setEditingAddrId(addr.id);
    setAddrRecipient(addr.recipientName);
    setAddrPhone(addr.phone);
    setAddrStreet(addr.streetAddress);
    setAddrCity(addr.city);
    setAddrPostal(addr.postalCode);
    setAddrLabel(addr.label as any);
    setAddrLat(addr.lat);
    setAddrLng(addr.lng);
    setAddrNote(addr.note);
    setIsAddingNewAddr(true);
  };

  const handleSetDefaultAddr = (id: string) => {
    setAddresses((prev) =>
      prev.map((a) => ({ ...a, isDefault: a.id === id }))
    );
    triggerToast('Alamat utama berhasil diperbarui.');
  };

  const handleDeleteAddr = (id: string) => {
    if (confirm('Hapus alamat ini dari daftar tersimpan?')) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      triggerToast('Alamat berhasil dihapus.');
    }
  };

  // Submit Review Modal Handler
  const handleOpenReviewModal = (ord: Order) => {
    setReviewingOrder(ord);
    setReviewRatingProduct(5);
    setReviewRatingShipping(5);
    setReviewRatingService(5);
    setReviewComment('');
    setSelectedQuickTags(['Barang Asli 100%', 'Packing Pallet Kayu Rapi']);
  };

  const handleToggleTag = (tag: string) => {
    if (selectedQuickTags.includes(tag)) {
      setSelectedQuickTags(selectedQuickTags.filter((t) => t !== tag));
    } else {
      setSelectedQuickTags([...selectedQuickTags, tag]);
    }
  };

  const handleSubmitReview = () => {
    if (!reviewingOrder) return;

    const firstItem = reviewingOrder.items[0];
    const newRev = {
      id: `rev-${Date.now()}`,
      productName: firstItem?.name || 'Komponen Mesin Industri PT Rapha Tradindo',
      bundleBought: firstItem?.selectedBundleName || firstItem?.bundleName || 'Standar Unit',
      rating: reviewRatingProduct,
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      comment: reviewComment || `${selectedQuickTags.join(', ')}. Barang tiba sesuai pesanan dan kualitas sangat memuaskan.`,
      reply: 'Terima kasih atas ulasan berharga Anda! Tim teknis PT Rapha Tradindo siap melayani pengadaan selanjutnya.',
      photos: reviewPhotos,
    };

    setReviewsList([newRev, ...reviewsList]);
    setReviewedOrderIds((prev) => new Set([...prev, reviewingOrder.id]));
    setReviewingOrder(null);
    triggerToast('Penilaian pesanan Anda berhasil dikirim dan dipublikasikan!');
  };

  // Copy tracking number
  const handleCopyResi = (resi: string) => {
    navigator.clipboard?.writeText(resi);
    setCopiedResi(resi);
    setTimeout(() => setCopiedResi(null), 2000);
  };

  // Filtered Orders for Riwayat Barang
  const filteredOrders = orders.filter((o) => {
    // Status filter
    if (orderStatusFilter === 'UNPAID' && o.paymentStatus !== 'UNPAID' && o.paymentStatus !== 'AWAITING_VERIFICATION') return false;
    if (orderStatusFilter === 'PROCESSING' && o.orderStatus !== 'PROCESSING') return false;
    if (orderStatusFilter === 'SHIPPED' && o.orderStatus !== 'SHIPPED_CARGO') return false;
    if (orderStatusFilter === 'COMPLETED' && o.orderStatus !== 'DELIVERED') return false;
    
    // Search query filter
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase();
      const matchOrderNum = o.orderNumber.toLowerCase().includes(q);
      const matchItem = o.items.some((it) => it.name.toLowerCase().includes(q) || it.sku.toLowerCase().includes(q));
      const matchTracking = (o.cargoTrackingNumber || '').toLowerCase().includes(q);
      return matchOrderNum || matchItem || matchTracking;
    }

    return true;
  });

  // Filtered Orders for Riwayat Kargo (Format Shopee Status)
  const filteredCargoOrders = orders.filter((o) => {
    if (cargoStatusFilter === 'UNPAID' && o.paymentStatus !== 'AWAITING_VERIFICATION' && o.paymentStatus !== 'UNPAID') return false;
    if (cargoStatusFilter === 'PROCESSING' && o.orderStatus !== 'PROCESSING') return false;
    if (cargoStatusFilter === 'SHIPPED' && o.orderStatus !== 'SHIPPED_CARGO') return false;
    if (cargoStatusFilter === 'COMPLETED' && o.orderStatus !== 'DELIVERED') return false;

    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase();
      const matchOrderNum = o.orderNumber.toLowerCase().includes(q);
      const matchItem = o.items.some((it) => it.name.toLowerCase().includes(q) || it.sku.toLowerCase().includes(q));
      const matchTracking = (o.cargoTrackingNumber || '').toLowerCase().includes(q);
      const matchCourier = (o.courierName || o.courier?.name || '').toLowerCase().includes(q);
      return matchOrderNum || matchItem || matchTracking || matchCourier;
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-[#F5F5F5] pb-16 font-sans text-slate-800">
      {/* Toast Notification Banner */}
      {saveSuccessToast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-700 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs animate-bounce font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccessToast}</span>
        </div>
      )}

      {/* Top Header / Breadcrumb */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <button
            onClick={onBackToStore}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#0F3D75] hover:text-[#C81E1E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Katalog Produk</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Beranda</span>
            <span>&gt;</span>
            <span className="text-slate-700">Akun Saya</span>
            <span>&gt;</span>
            <span className="text-[#C81E1E] font-bold">
              {activeTab === 'PROFILE' && 'Profil'}
              {activeTab === 'ADDRESSES' && 'Alamat'}
              {activeTab === 'CHANGE_PASSWORD' && 'Ubah Password'}
              {activeTab === 'ORDERS' && (ordersSubTab === 'CARGO_HISTORY' ? 'Riwayat Kargo' : 'Riwayat Barang')}
              {activeTab === 'RATINGS' && 'Penilaian Saya'}
              {activeTab === 'B2B_MEMBER' && 'Keanggotaan B2B'}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* ================= LEFT COLUMN: SHOPEE-STYLE CLEAN PROFILE SIDEBAR ================= */}
          <div className="md:col-span-4 lg:col-span-3 space-y-4">
            
            {/* User Profile Mini Header (Shopee Style) */}
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-2xs flex items-center gap-3">
              <div className="relative shrink-0">
                <img
                  src={avatarUrl}
                  alt={currentUser.name}
                  className="w-12 h-12 rounded-full object-cover border border-slate-200"
                />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-xs text-slate-900 truncate">{currentUser.name}</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('PROFILE')}
                  className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#C81E1E] transition-colors mt-0.5 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3 text-slate-400" />
                  <span>Ubah Profil</span>
                </button>
              </div>
            </div>

            {/* Shopee-style Minimal Sidebar Menu List */}
            <nav className="bg-white rounded-lg border border-slate-200 p-3 shadow-2xs text-xs space-y-3">
              
              {/* Group 1: Akun Saya */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('PROFILE')}
                  className="w-full text-left font-bold text-slate-800 flex items-center gap-2.5 py-1.5 px-2 hover:text-[#C81E1E] transition-colors cursor-pointer"
                >
                  <UserIcon className="w-4 h-4 text-[#1877F2] shrink-0" strokeWidth={1.8} />
                  <span>Akun Saya</span>
                </button>

                {/* Submenu under Akun Saya */}
                <div className="pl-8 space-y-1 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('PROFILE')}
                    className={`block w-full text-left py-1 transition-colors cursor-pointer ${
                      activeTab === 'PROFILE'
                        ? 'text-[#C81E1E] font-bold'
                        : 'text-slate-600 hover:text-[#C81E1E]'
                    }`}
                  >
                    Profil
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ADDRESSES')}
                    className={`block w-full text-left py-1 transition-colors cursor-pointer ${
                      activeTab === 'ADDRESSES'
                        ? 'text-[#C81E1E] font-bold'
                        : 'text-slate-600 hover:text-[#C81E1E]'
                    }`}
                  >
                    Alamat &amp; Titik Rumah
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('CHANGE_PASSWORD')}
                    className={`block w-full text-left py-1 transition-colors cursor-pointer ${
                      activeTab === 'CHANGE_PASSWORD'
                        ? 'text-[#C81E1E] font-bold'
                        : 'text-slate-600 hover:text-[#C81E1E]'
                    }`}
                  >
                    Ubah Password
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 my-1"></div>

              {/* Group 2: Pesanan Saya (Sub-menu: Riwayat Kargo & Riwayat Barang) */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('ORDERS');
                    setOrdersSubTab('ITEMS_HISTORY');
                  }}
                  className="w-full text-left font-bold text-slate-800 flex items-center gap-2.5 py-1.5 px-2 hover:text-[#C81E1E] transition-colors cursor-pointer"
                >
                  <ClipboardList 
                    className={`w-4 h-4 shrink-0 ${activeTab === 'ORDERS' ? 'text-[#C81E1E]' : 'text-[#1877F2]'}`} 
                    strokeWidth={1.8} 
                  />
                  <span className={activeTab === 'ORDERS' ? 'text-[#C81E1E]' : 'text-slate-800'}>
                    Pesanan Saya
                  </span>
                  {orders.length > 0 && (
                    <span className="ml-auto text-[10px] bg-red-100 text-[#C81E1E] px-1.5 py-0.2 rounded-full font-bold">
                      {orders.length}
                    </span>
                  )}
                </button>

                {/* Submenu under Pesanan Saya */}
                <div className="pl-8 space-y-1 text-[12px]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('ORDERS');
                      setOrdersSubTab('CARGO_HISTORY');
                    }}
                    className={`block w-full text-left py-1 transition-colors cursor-pointer flex items-center justify-between ${
                      activeTab === 'ORDERS' && ordersSubTab === 'CARGO_HISTORY'
                        ? 'text-[#C81E1E] font-bold'
                        : 'text-slate-600 hover:text-[#C81E1E]'
                    }`}
                  >
                    <span>Riwayat Kargo</span>
                    <Truck className="w-3 h-3 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('ORDERS');
                      setOrdersSubTab('ITEMS_HISTORY');
                    }}
                    className={`block w-full text-left py-1 transition-colors cursor-pointer flex items-center justify-between ${
                      activeTab === 'ORDERS' && ordersSubTab === 'ITEMS_HISTORY'
                        ? 'text-[#C81E1E] font-bold'
                        : 'text-slate-600 hover:text-[#C81E1E]'
                    }`}
                  >
                    <span>Riwayat Barang</span>
                    <Package className="w-3 h-3 text-slate-400" />
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 my-1"></div>

              {/* Group 3: Penilaian Saya */}
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('RATINGS')}
                  className={`w-full text-left font-bold flex items-center gap-2.5 py-1.5 px-2 transition-colors cursor-pointer ${
                    activeTab === 'RATINGS'
                      ? 'text-[#C81E1E]'
                      : 'text-slate-800 hover:text-[#C81E1E]'
                  }`}
                >
                  <Star className="w-4 h-4 text-[#1877F2] shrink-0" strokeWidth={1.8} />
                  <span>Penilaian &amp; Ulasan Saya</span>
                </button>
              </div>

              {/* Group 4: Keanggotaan B2B */}
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('B2B_MEMBER')}
                  className={`w-full text-left font-bold flex items-center gap-2.5 py-1.5 px-2 transition-colors cursor-pointer ${
                    activeTab === 'B2B_MEMBER'
                      ? 'text-[#C81E1E]'
                      : 'text-slate-800 hover:text-[#C81E1E]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#1877F2] shrink-0" strokeWidth={1.8} />
                  <span>Keanggotaan &amp; Pajak B2B</span>
                </button>
              </div>
            </nav>
          </div>

          {/* ================= RIGHT COLUMN: MAIN CONTENT VIEWS ================= */}
          <div className="md:col-span-8 lg:col-span-9">
            
            {/* ================= TAB 1: PROFIL PENGGUNA ================= */}
            {activeTab === 'PROFILE' && (
              <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">Profil Saya</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kelola informasi profil akun Anda untuk keamanan transaksi dan penerbitan faktur pajak.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Email Terdaftar</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Nomor WhatsApp / Kontak</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Perusahaan / Entitas Bisnis</label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Jenis Kelamin</label>
                      <div className="flex gap-4 pt-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="gender"
                            checked={gender === 'LAKI_LAKI'}
                            onChange={() => setGender('LAKI_LAKI')}
                            className="accent-[#C81E1E]"
                          />
                          <span>Laki-laki</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="gender"
                            checked={gender === 'PEREMPUAN'}
                            onChange={() => setGender('PEREMPUAN')}
                            className="accent-[#C81E1E]"
                          />
                          <span>Perempuan</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Tanggal Lahir</label>
                      <input
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex justify-end">
                    <button
                      type="submit"
                      className="px-6 py-2 bg-[#C81E1E] hover:bg-[#A51818] text-white font-bold rounded-md text-xs cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ================= TAB 2: ALAMAT & TITIK RUMAH PENGGUNA ================= */}
            {activeTab === 'ADDRESSES' && (
              <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
                <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Alamat &amp; Titik Rumah / Lokasi Kargo</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tentukan titik koordinat rumah atau gudang pabrik untuk mempermudah armada kargo berat (Baraka, Indah, Dakota, JTR) menurunkan muatan.
                    </p>
                  </div>

                  {!isAddingNewAddr && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddrId(null);
                        setAddrRecipient(currentUser.name);
                        setAddrPhone(currentUser.phone || '081233445566');
                        setAddrStreet('');
                        setAddrCity('Jakarta Timur');
                        setAddrPostal('13920');
                        setAddrLabel('RUMAH');
                        setAddrLat('-6.2088');
                        setAddrLng('106.8456');
                        setAddrNote('');
                        setIsAddingNewAddr(true);
                      }}
                      className="px-4 py-2 bg-[#0F3D75] hover:bg-blue-900 text-white font-bold rounded-md text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Alamat Baru</span>
                    </button>
                  )}
                </div>

                {/* Form Tambah/Ubah Alamat */}
                {isAddingNewAddr && (
                  <div className="p-5 bg-slate-50 rounded-xl border border-slate-300 space-y-4 text-xs">
                    <h3 className="font-bold text-slate-900 text-sm">
                      {editingAddrId ? 'Ubah Alamat & Titik Koordinat' : 'Tambah Alamat Baru & Titik Rumah'}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Label Lokasi</label>
                        <div className="flex gap-2">
                          {(['KANTOR', 'GUDANG_PROYEK', 'RUMAH'] as const).map((lbl) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => setAddrLabel(lbl)}
                              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer border ${
                                addrLabel === lbl
                                  ? 'bg-[#C81E1E] text-white border-[#C81E1E]'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              {lbl.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Nama Penerima</label>
                        <input
                          type="text"
                          value={addrRecipient}
                          onChange={(e) => setAddrRecipient(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Nomor Telepon / WhatsApp</label>
                        <input
                          type="text"
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Kota / Kabupaten</label>
                        <input
                          type="text"
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-slate-700 font-semibold mb-1">Alamat Jalan &amp; Patokan</label>
                        <textarea
                          rows={2}
                          value={addrStreet}
                          onChange={(e) => setAddrStreet(e.target.value)}
                          placeholder="Nama jalan, nomor rumah/gudang, RT/RW"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Titik Rumah Pengguna (GPS Pinpoint) */}
                    <div className="p-4 bg-white rounded-lg border border-slate-200 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                        <Navigation className="w-4 h-4 text-[#C81E1E]" />
                        <span>Titik Pinpoint Koordinat Rumah / Gudang Pengguna</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Koordinat ini digunakan kurir kargo truk untuk navigasi langsung ke titik gerbang bongkar muat Anda.
                      </p>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block">Latitude (Lintang)</label>
                          <input
                            type="text"
                            value={addrLat}
                            onChange={(e) => setAddrLat(e.target.value)}
                            className="w-full px-2 py-1.5 font-mono text-xs border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block">Longitude (Bujur)</label>
                          <input
                            type="text"
                            value={addrLng}
                            onChange={(e) => setAddrLng(e.target.value)}
                            className="w-full px-2 py-1.5 font-mono text-xs border border-slate-300 rounded-md"
                          />
                        </div>
                      </div>

                      <div className="pt-2">
                        <label className="text-[10px] text-slate-500 font-semibold block">Catatan Titik Lokasi Rumah / Gerbang</label>
                        <input
                          type="text"
                          value={addrNote}
                          onChange={(e) => setAddrNote(e.target.value)}
                          placeholder="Mis: Pagar hitam samping pos satpam, dekat masjid, bel samping pintu"
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsAddingNewAddr(false)}
                        className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold rounded-md hover:bg-slate-100 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAddress}
                        className="px-5 py-2 bg-[#C81E1E] text-white font-bold rounded-md hover:bg-[#A51818] cursor-pointer shadow-xs"
                      >
                        Simpan Alamat
                      </button>
                    </div>
                  </div>
                )}

                {/* List Alamat Tersimpan */}
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`p-4 rounded-lg border transition-all ${
                        addr.isDefault
                          ? 'border-[#C81E1E] bg-red-50/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{addr.recipientName}</span>
                            <span className="text-slate-400">|</span>
                            <span className="text-slate-600">{addr.phone}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {addr.label}
                            </span>
                            {addr.isDefault && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#C81E1E] text-white">
                                Utama
                              </span>
                            )}
                          </div>

                          <p className="text-slate-600 pt-0.5">{addr.streetAddress}, {addr.city} {addr.postalCode}</p>

                          <div className="flex items-center gap-1.5 text-[11px] text-[#0F3D75] font-mono font-medium pt-1">
                            <MapPin className="w-3.5 h-3.5 text-[#C81E1E] shrink-0" />
                            <span>Titik GPS Rumah: {addr.lat}, {addr.lng}</span>
                          </div>

                          {addr.note && (
                            <p className="text-[11px] text-slate-500 italic">
                              Patokan: {addr.note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditAddr(addr)}
                            className="text-xs text-[#0F3D75] hover:underline font-semibold cursor-pointer"
                          >
                            Ubah
                          </button>
                          {!addr.isDefault && (
                            <>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                onClick={() => handleSetDefaultAddr(addr.id)}
                                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                Atur Sebagai Utama
                              </button>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteAddr(addr.id)}
                                className="text-xs text-red-600 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 3: UBAH PASSWORD (SHOPEE STYLE) ================= */}
            {activeTab === 'CHANGE_PASSWORD' && (
              <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">Ubah Password</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Untuk keamanan akun Anda, mohon untuk tidak menyebarkan password Anda ke orang lain.
                  </p>
                </div>

                {passwordError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-center gap-2 text-xs text-red-800">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="max-w-md space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Password Saat Ini</label>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Masukkan password saat ini"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md pr-10 focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Password Baru</label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md pr-10 focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password Strength Indicator */}
                    {newPassword && (
                      <div className="mt-2 space-y-1">
                        <div className="flex gap-1 h-1.5">
                          <div className={`flex-1 rounded-full ${newPassword.length >= 6 ? 'bg-amber-400' : 'bg-slate-200'}`}></div>
                          <div className={`flex-1 rounded-full ${newPassword.length >= 8 ? 'bg-amber-500' : 'bg-slate-200'}`}></div>
                          <div className={`flex-1 rounded-full ${newPassword.length >= 10 && /\d/.test(newPassword) ? 'bg-emerald-500' : 'bg-slate-200'}`}></div>
                        </div>
                        <span className="text-[10px] text-slate-500 block">
                          Kekuatan: {newPassword.length < 8 ? 'Lemah (min 8 karakter)' : newPassword.length >= 10 && /\d/.test(newPassword) ? 'Kuat & Aman' : 'Sedang'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Konfirmasi Password Baru</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password baru"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md pr-10 focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="px-6 py-2 bg-[#C81E1E] hover:bg-[#A51818] text-white font-bold rounded-md text-xs cursor-pointer shadow-xs transition-colors"
                    >
                      Konfirmasi &amp; Simpan Password
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ================= TAB 4: PESANAN SAYA (DENGAN 2 SUB-MENU: RIWAYAT KARGO & RIWAYAT BARANG) ================= */}
            {activeTab === 'ORDERS' && (
              <div className="space-y-4">
                
                {/* Shopee-style Sub-Menu Switcher: Riwayat Kargo vs Riwayat Barang */}
                <div className="bg-white rounded-lg border border-slate-200 p-1 flex shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setOrdersSubTab('ITEMS_HISTORY')}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      ordersSubTab === 'ITEMS_HISTORY'
                        ? 'bg-[#C81E1E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#C81E1E] hover:bg-slate-50'
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    <span>Riwayat Barang (Daftar Produk &amp; Nilai)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrdersSubTab('CARGO_HISTORY')}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      ordersSubTab === 'CARGO_HISTORY'
                        ? 'bg-[#C81E1E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#C81E1E] hover:bg-slate-50'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                    <span>Riwayat Kargo (Lacak Ekspedisi &amp; Resi)</span>
                  </button>
                </div>

                {/* ================= SUB-TAB A: RIWAYAT BARANG (SHOPEE STYLE - SEPERTI GAMBAR LAMPIRAN) ================= */}
                {ordersSubTab === 'ITEMS_HISTORY' && (
                  <div className="space-y-4">
                    
                    {/* Shopee-style Horizontal Status Filter Tabs */}
                    <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-x-auto flex divide-x divide-slate-100 text-xs">
                      {[
                        { key: 'ALL', label: 'Semua' },
                        { key: 'UNPAID', label: 'Belum Bayar' },
                        { key: 'PROCESSING', label: 'Sedang Dikemas' },
                        { key: 'SHIPPED', label: 'Dikirim' },
                        { key: 'COMPLETED', label: 'Selesai' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setOrderStatusFilter(tab.key as any)}
                          className={`flex-1 min-w-[100px] py-3 px-3 text-center font-bold whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                            orderStatusFilter === tab.key
                              ? 'border-[#C81E1E] text-[#C81E1E]'
                              : 'border-transparent text-slate-600 hover:text-[#C81E1E]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Shopee-style Search bar inside Purchases */}
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex items-center gap-2 shadow-2xs">
                      <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
                      <input
                        type="text"
                        value={orderSearchQuery}
                        onChange={(e) => setOrderSearchQuery(e.target.value)}
                        placeholder="Kamu bisa cari berdasarkan No. Pesanan atau Nama Produk"
                        className="w-full text-xs bg-transparent focus:outline-none placeholder-slate-400"
                      />
                    </div>

                    {/* List Pesanan Barang */}
                    {filteredOrders.length === 0 ? (
                      <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-xs text-slate-500 space-y-3">
                        <Package className="w-10 h-10 text-slate-300 mx-auto" />
                        <p className="font-semibold text-slate-700 text-sm">Belum ada pesanan pada kategori status ini.</p>
                        <button
                          type="button"
                          onClick={onBackToStore}
                          className="px-5 py-2 bg-[#C81E1E] hover:bg-[#A51818] text-white font-bold rounded-md inline-block cursor-pointer shadow-xs"
                        >
                          Mulai Belanja Komponen
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredOrders.map((ord) => {
                          const isDelivered = ord.orderStatus === 'DELIVERED';
                          const isAlreadyReviewed = reviewedOrderIds.has(ord.id);

                          return (
                            <div
                              key={ord.id}
                              className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs space-y-3 p-4 sm:p-5"
                            >
                              {/* Header Card Pesanan (Shopee Store Banner + Status) */}
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#C81E1E] text-white font-bold">
                                      Official
                                    </span>
                                    <span>PT Rapha Tradindo Utama</span>
                                  </span>

                                  <a
                                    href="https://wa.me/6281280009988?text=Halo%20Sales%20PT%20Rapha%20Tradindo,%20saya%20ingin%20menanyakan%20status%20pesanan"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 hover:bg-emerald-100"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>Chat Sales</span>
                                  </a>

                                  <button
                                    type="button"
                                    onClick={onBackToStore}
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer"
                                  >
                                    Kunjungi Toko
                                  </button>
                                </div>

                                {/* Status Pengiriman Kanan (Shopee Style Green Notification) */}
                                <div className="flex items-center gap-2">
                                  {isDelivered ? (
                                    <span className="text-emerald-700 font-semibold text-xs flex items-center gap-1">
                                      <Truck className="w-3.5 h-3.5" />
                                      <span>Pesanan tiba di alamat tujuan. Diterima oleh yang bersangkutan.</span>
                                      <span className="font-bold text-emerald-800 ml-1">· SELESAI</span>
                                    </span>
                                  ) : ord.orderStatus === 'SHIPPED_CARGO' ? (
                                    <span className="text-[#0F3D75] font-semibold text-xs flex items-center gap-1">
                                      <Truck className="w-3.5 h-3.5" />
                                      <span>Sedang dalam perjalanan truk kargo.</span>
                                      <span className="font-bold ml-1">· DIKIRIM</span>
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-semibold text-xs">
                                      {ord.paymentStatus === 'PAID' ? 'SEDANG DIKEMAS GUDANG' : 'MENUNGGU VERIFIKASI BANK'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Daftar Item Barang Pesanan */}
                              <div className="divide-y divide-slate-100">
                                {ord.items.map((it, idx) => (
                                  <div key={idx} className="py-3 flex items-center gap-3">
                                    <img
                                      src={it.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=200&q=80'}
                                      alt={it.name}
                                      className="w-14 h-14 object-contain rounded border border-slate-200 p-1 bg-slate-50 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{it.name}</h4>
                                      {(it.selectedBundleName || it.bundleName) && (
                                        <span className="text-[11px] text-slate-500 block">
                                          Variasi: {it.selectedBundleName || it.bundleName}
                                        </span>
                                      )}
                                      <span className="text-[11px] text-slate-500">
                                        x{it.quantity}
                                      </span>
                                    </div>
                                    <div className="text-right">
                                      <span className="text-xs font-mono font-bold text-slate-900 block">
                                        {formatRupiah(it.unitPrice * it.quantity)}
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        @{formatRupiah(it.unitPrice)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {/* Footer Card: Total Pesanan & Action Buttons */}
                              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="text-slate-500">
                                  <span>No. Pesanan: <strong className="font-mono text-slate-800">{ord.orderNumber}</strong></span>
                                  <span className="mx-2">·</span>
                                  <span>{ord.createdAt}</span>
                                </div>

                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <span className="text-[11px] text-slate-500 mr-2">Total Pesanan:</span>
                                    <span className="font-mono font-extrabold text-base text-[#C81E1E]">
                                      {formatRupiah(ord.grandTotal)}
                                    </span>
                                  </div>

                                  {/* TOMBOL BERI PENILAIAN / ULASAN (SHOPEE STYLE) */}
                                  {isDelivered && (
                                    <>
                                      {isAlreadyReviewed ? (
                                        <button
                                          type="button"
                                          onClick={() => setActiveTab('RATINGS')}
                                          className="px-4 py-2 border border-amber-300 bg-amber-50 text-amber-800 font-bold rounded-md text-xs flex items-center gap-1.5 cursor-pointer hover:bg-amber-100 transition-colors"
                                        >
                                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                          <span>Lihat Penilaian Saya</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenReviewModal(ord)}
                                          className="px-5 py-2 bg-[#C81E1E] hover:bg-[#A51818] text-white font-bold rounded-md text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                                        >
                                          <Star className="w-3.5 h-3.5" />
                                          <span>Nilai</span>
                                        </button>
                                      )}
                                    </>
                                  )}

                                  {/* Tombol Pesanan Diterima (untuk pesanan yang sedang dikirim) */}
                                  {ord.orderStatus === 'SHIPPED_CARGO' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOrders((prev) =>
                                          prev.map((o) => (o.id === ord.id ? { ...o, orderStatus: 'DELIVERED' } : o))
                                        );
                                        triggerToast('Pesanan dikonfirmasi selesai! Silakan berikan penilaian.');
                                        handleOpenReviewModal({ ...ord, orderStatus: 'DELIVERED' });
                                      }}
                                      className="px-3.5 py-2 border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-md text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Pesanan Diterima</span>
                                    </button>
                                  )}

                                  {/* Tombol Lacak Kargo */}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedTrackingOrder(ord)}
                                    className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Truck className="w-3.5 h-3.5 text-[#0F3D75]" />
                                    <span>Lacak Kargo</span>
                                  </button>

                                  {/* Tombol Faktur Pajak */}
                                  <button
                                    type="button"
                                    onClick={() => onViewInvoice(ord)}
                                    className="px-3.5 py-2 bg-slate-900 hover:bg-black text-white font-semibold rounded-md text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Faktur Pajak</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ================= SUB-TAB B: RIWAYAT KARGO (SEPERTI SEBELUMNYA) ================= */}
                {ordersSubTab === 'CARGO_HISTORY' && (
                  <div className="space-y-4">
                    {/* Shopee-style Horizontal Status Filter Tabs (Sesuai Gambar Lampiran) */}
                    <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-x-auto flex divide-x divide-slate-100 text-xs">
                      {[
                        { key: 'ALL', label: 'Semua' },
                        { key: 'UNPAID', label: 'Belum Bayar' },
                        { key: 'PROCESSING', label: 'Sedang Dikemas' },
                        { key: 'SHIPPED', label: 'Dikirim' },
                        { key: 'COMPLETED', label: 'Selesai' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setCargoStatusFilter(tab.key as any)}
                          className={`flex-1 min-w-[100px] py-3 px-3 text-center font-bold whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                            cargoStatusFilter === tab.key
                              ? 'border-[#C81E1E] text-[#C81E1E]'
                              : 'border-transparent text-slate-600 hover:text-[#C81E1E]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Shopee-style Search bar inside Cargo */}
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex items-center gap-2 shadow-2xs">
                      <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
                      <input
                        type="text"
                        value={orderSearchQuery}
                        onChange={(e) => setOrderSearchQuery(e.target.value)}
                        placeholder="Kamu bisa cari berdasarkan No. Resi, No. Pesanan, Ekspedisi, atau Nama Produk"
                        className="w-full text-xs bg-transparent focus:outline-none placeholder-slate-400"
                      />
                    </div>

                    {filteredCargoOrders.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500 space-y-2">
                        <Package className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="font-semibold text-slate-800">Belum ada pesanan kargo pada kategori status ini.</p>
                        <button
                          type="button"
                          onClick={onBackToStore}
                          className="px-4 py-2 bg-[#C81E1E] text-white font-bold rounded-lg mt-2 inline-block cursor-pointer"
                        >
                          Mulai Belanja Komponen
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredCargoOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs space-y-3 p-4 sm:p-5"
                          >
                            {/* Order Top Ribbon */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900">{ord.orderNumber}</span>
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-500 font-mono text-[11px]">{ord.createdAt}</span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                    ord.paymentStatus === 'PAID'
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {ord.paymentStatus === 'PAID' ? 'LUNAS (TERVERIFIKASI)' : 'MENUNGGU VERIFIKASI BANK'}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                  {ord.orderStatus === 'SHIPPED_CARGO'
                                    ? 'DIKIRIM'
                                    : ord.orderStatus === 'PROCESSING'
                                    ? 'SEDANG DIKEMAS'
                                    : ord.orderStatus === 'DELIVERED'
                                    ? 'SELESAI'
                                    : ord.orderStatus}
                                </span>
                              </div>
                            </div>

                            {/* Order Items */}
                            <div className="divide-y divide-slate-100">
                              {ord.items.map((it, idx) => (
                                <div key={idx} className="py-2.5 flex items-center gap-3">
                                  <img
                                    src={it.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=200&q=80'}
                                    alt={it.name}
                                    className="w-12 h-12 object-contain rounded border border-slate-200 p-1 bg-slate-50 shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <h4 className="text-xs font-bold text-slate-900 truncate">{it.name}</h4>
                                    {(it.selectedBundleName || it.bundleName) && (
                                      <span className="text-[10px] text-[#0F3D75] font-semibold block">
                                        Variasi: {it.selectedBundleName || it.bundleName}
                                      </span>
                                    )}
                                    <span className="text-[11px] text-slate-500">
                                      {it.quantity} unit x {formatRupiah(it.unitPrice)}
                                    </span>
                                  </div>
                                  <span className="text-xs font-mono font-bold text-slate-900">
                                    {formatRupiah(it.unitPrice * it.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {/* Order Footer & Actions */}
                            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2 text-slate-500">
                                <Truck className="w-4 h-4 text-[#0F3D75]" />
                                <span>
                                  Kargo: <strong>{ord.courier?.name || ord.courierName}</strong> · No Resi:{' '}
                                  <strong className="font-mono text-slate-800">{ord.cargoTrackingNumber || 'BRK-Pending'}</strong>
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <span className="text-[11px] text-slate-500 block">Total Pesanan:</span>
                                  <span className="font-mono font-bold text-sm text-[#C81E1E]">
                                    {formatRupiah(ord.grandTotal)}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onViewInvoice(ord)}
                                  className="px-3 py-1.5 bg-slate-900 hover:bg-black text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Faktur Pajak</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 5: PENILAIAN & ULASAN SAYA ================= */}
            {activeTab === 'RATINGS' && (
              <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">Penilaian &amp; Ulasan Saya</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Lihat riwayat ulasan produk dan pengiriman kargo yang telah Anda berikan untuk PT Rapha Tradindo Utama.
                  </p>
                </div>

                <div className="divide-y divide-slate-100">
                  {reviewsList.map((rev) => (
                    <div key={rev.id} className="py-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-slate-900">{rev.productName}</h4>
                          <span className="text-[11px] text-[#0F3D75] font-semibold">
                            Variasi: {rev.bundleBought}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">{rev.date}</span>
                      </div>

                      <div className="flex text-amber-400">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>

                      <p className="text-slate-700 leading-relaxed">{rev.comment}</p>

                      {rev.photos && rev.photos.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          {rev.photos.map((p, idx) => (
                            <img
                              key={idx}
                              src={p}
                              alt="Foto Ulasan"
                              className="w-14 h-14 object-cover rounded border border-slate-200"
                            />
                          ))}
                        </div>
                      )}

                      {rev.reply && (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-[11px] text-slate-600 mt-2">
                          <strong className="text-slate-800 block">Respon Penjual (PT Rapha Tradindo Utama):</strong>
                          <span>{rev.reply}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 6: KEANGGOTAAN & PAJAK B2B ================= */}
            {activeTab === 'B2B_MEMBER' && (
              <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">Keanggotaan &amp; Layanan B2B Wholesale</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Fasilitas khusus untuk procurement industri pabrik, kontraktor mekanikal &amp; elektrikal, dan distributor rekanan.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-1">
                    <span className="font-bold text-blue-900 block text-xs">Diskon Otomatis 8%</span>
                    <p className="text-[11px] text-blue-800 leading-relaxed">
                      Potongan langsung 8% untuk setiap produk industri tanpa minimum order quantity (MOQ).
                    </p>
                  </div>

                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
                    <span className="font-bold text-emerald-900 block text-xs">e-Faktur Pajak Instan</span>
                    <p className="text-[11px] text-emerald-800 leading-relaxed">
                      Penerbitan faktur pajak resmi Kemenkeu DJP otomatis untuk pelaporan SPT masa PPN perusahaan.
                    </p>
                  </div>

                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
                    <span className="font-bold text-amber-900 block text-xs">Prioritas Kargo Pallet</span>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Layanan peti kayu gratis dan jalur cepat pengiriman armada kargo darat/laut nusantara.
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
                  <span className="font-bold text-slate-800 block">Status Verifikasi Perusahaan:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <div>
                      <span>Nama PT: <strong>{companyName}</strong></span>
                    </div>
                    <div>
                      <span>NIB: <strong>9120004581290 (Terverifikasi)</strong></span>
                    </div>
                    <div>
                      <span>NPWP: <strong>01.889.345.2-005.000</strong></span>
                    </div>
                    <div>
                      <span>Status Akun: <strong className="text-emerald-700">AKTIF - B2B WHITELIST</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* ================= MODAL PENILAIAN PESANAN (SHOPEE STYLE) ================= */}
      {reviewingOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-[#C81E1E] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Penilaian Pesanan (Selesai)</h3>
                <span className="text-[11px] text-red-100">
                  No. Pesanan: {reviewingOrder.orderNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReviewingOrder(null)}
                className="text-white hover:text-red-200 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              
              {/* Product preview */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <img
                  src={reviewingOrder.items[0]?.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=200&q=80'}
                  alt="Item"
                  className="w-12 h-12 object-contain rounded border border-slate-200 bg-white p-1"
                />
                <div>
                  <h4 className="font-bold text-slate-900 line-clamp-1">{reviewingOrder.items[0]?.name}</h4>
                  <span className="text-[11px] text-slate-500 block">
                    Variasi: {reviewingOrder.items[0]?.selectedBundleName || reviewingOrder.items[0]?.bundleName || 'Standar Unit'}
                  </span>
                </div>
              </div>

              {/* Star Rating Kualitas Produk */}
              <div className="space-y-1.5 text-center py-2 border-b border-slate-100">
                <span className="font-bold text-slate-800 block text-xs">
                  Bagaimana Kualitas Produk Secara Keseluruhan?
                </span>
                <div className="flex justify-center gap-2 text-amber-400 py-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRatingProduct(star)}
                      className="cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-7 h-7 ${star <= reviewRatingProduct ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#C81E1E] font-bold">
                  {reviewRatingProduct === 5 && 'Sangat Baik / Puas Sekali! 🤩'}
                  {reviewRatingProduct === 4 && 'Baik / Sesuai Harapan 😊'}
                  {reviewRatingProduct === 3 && 'Cukup / Standar 😐'}
                  {reviewRatingProduct === 2 && 'Buruk 😕'}
                  {reviewRatingProduct === 1 && 'Sangat Buruk 😞'}
                </span>
              </div>

              {/* Sub-ratings: Pengiriman Kargo & Pelayanan Sales */}
              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-semibold">Layanan Kargo &amp; Peti Kayu:</span>
                  <div className="flex gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewRatingShipping(s)}
                        className="cursor-pointer"
                      >
                        <Star className={`w-4 h-4 ${s <= reviewRatingShipping ? 'fill-current' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-semibold">Pelayanan Sales Engineer PT Rapha:</span>
                  <div className="flex gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewRatingService(s)}
                        className="cursor-pointer"
                      >
                        <Star className={`w-4 h-4 ${s <= reviewRatingService ? 'fill-current' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Tags (Shopee Style) */}
              <div className="space-y-1.5">
                <span className="text-slate-700 font-semibold block text-[11px]">
                  Pilih Kata Kunci Penilaian:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Barang Asli 100%',
                    'Presisi Tinggi',
                    'Packing Pallet Kayu Rapi',
                    'Pengiriman Kargo Cepat',
                    'Sesuai Deskripsi Pabrik',
                    'Faktur Pajak Cepat Terbit',
                    'Sales Ramah & Responsif',
                  ].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors cursor-pointer border ${
                        selectedQuickTags.includes(tag)
                          ? 'bg-red-50 text-[#C81E1E] border-[#C81E1E]'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Textarea Ulasan */}
              <div className="space-y-1">
                <label className="block text-slate-700 font-semibold text-[11px]">
                  Tulis Ulasan Anda:
                </label>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Ceritakan kepuasan kualitas unit industri, presisi material, keaslian sertifikasi pabrik, dan keamanan peti kargo..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-[#C81E1E]"
                />
              </div>

              {/* Foto Bukti Barang */}
              <div className="space-y-1">
                <span className="block text-slate-700 font-semibold text-[11px]">
                  Foto Barang yang Diterima (Opsional):
                </span>
                <div className="flex gap-2">
                  <img
                    src="https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=200&q=80"
                    alt="Bukti 1"
                    className="w-14 h-14 object-cover rounded border border-slate-300"
                  />
                  <div className="w-14 h-14 rounded border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 bg-slate-50 text-[10px]">
                    <Camera className="w-4 h-4" />
                    <span>Foto</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingOrder(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold rounded-md text-xs cursor-pointer hover:bg-slate-100"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={handleSubmitReview}
                className="px-6 py-2 bg-[#C81E1E] hover:bg-[#A51818] text-white font-bold rounded-md text-xs cursor-pointer shadow-xs"
              >
                Kirim Penilaian
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL RESI KARGO ================= */}
      {selectedTrackingOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#0F3D75] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Rincian Ekspedisi Kargo</h3>
                <span className="text-[11px] text-blue-200">
                  {selectedTrackingOrder.courierName || 'Baraka Sarana Tama (Kargo)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTrackingOrder(null)}
                className="text-white hover:text-blue-200 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold block">Nomor Resi Resmi:</span>
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {selectedTrackingOrder.cargoTrackingNumber || 'BRK-CKR-202602-094'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyResi(selectedTrackingOrder.cargoTrackingNumber || 'BRK-CKR-202602-094')}
                    className="text-xs text-[#0F3D75] font-semibold cursor-pointer hover:underline"
                  >
                    Salin Resi
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span>Total Bobot Billed:</span>
                  <strong className="text-slate-900">{selectedTrackingOrder.totalWeightKg} kg</strong>
                </div>
                <div className="flex justify-between">
                  <span>Kemasan:</span>
                  <strong className="text-slate-900">Pallet Peti Kayu Standar</strong>
                </div>
                <div className="flex justify-between">
                  <span>Tujuan:</span>
                  <strong className="text-slate-900">{selectedTrackingOrder.shippingAddress.city}</strong>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-[11px] text-blue-900">
                Peti kargo dilengkapi segel barcode dan sensor goncangan PT Rapha Tradindo Utama.
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTrackingOrder(null)}
                className="px-5 py-2 bg-[#0F3D75] text-white font-bold rounded-md text-xs cursor-pointer shadow-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
