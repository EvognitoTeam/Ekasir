'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMenuStore } from '@/store/menu.store';
import { CartItem, Order } from '@/types/menu';
import { formatPrice } from '@/utils/formatters';
import {
  Archive,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock3,
  Coffee,
  Coins,
  CreditCard,
  Hash,
  Loader2,
  Minus,
  Package,
  Play,
  Plus,
  QrCode,
  ReceiptText,
  Save,
  Search,
  ShoppingCart,
  Square,
  Tag,
  Trash2,
  UserCircle,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useParams } from 'next/navigation'; 
import { Toast } from "@/utils/toast";

interface CashierPOSProps {
  onClose: () => void;
  onSubmitOrder: (order: Order) => void | Promise<void>;
}

type CashierDraftPayload = {
  cart: CartItem[];
  orderType: 'dine-in' | 'takeaway';
  customerName: string;
  customerIdentity: string;
  tableId: string;
  tableDisplay: string;
  totalPerson: number;
  paymentMethod: 'cash' | 'qris';
  cashAmount: string;
  selectedCouponCode: string;
  usePoints: boolean;
};

type CashierDraftRecord = {
  id: number;
  draftCode: string;
  title: string;
  branchId: number | null;
  itemCount: number;
  subtotal: number;
  payload: CashierDraftPayload;
  createdAt: string | null;
  updatedAt: string | null;
};

export default function CashierPOS({ onClose, onSubmitOrder }: CashierPOSProps) {
  const { items, categories } = useMenuStore();
  const params = useParams(); 
  const slug = (params.mitraSlug as string) || (params.slug as string) || "";
  const branchSlug = (params.branchSlug as string) || undefined;
  
  const [activeCategory, setActiveCategory] = useState<string>(String(categories[0]?.id ?? ''),);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false); 
  const [tables, setTables] = useState<any[]>([]);
  
  // States Add-on Modal
  const [selectedProductForAddon, setSelectedProductForAddon] = useState<any | null>(null);
  const [tempAddons, setTempAddons] = useState<number[]>([]);
  const [tempItemNote, setTempItemNote] = useState('');

  // Checkout states
  const [orderType, setOrderType] = useState<'dine-in'|'takeaway'>('dine-in');
  const [customerName, setCustomerName] = useState('');
  const [customerIdentity, setCustomerIdentity] = useState(''); 
  const [tableId, setTableId] = useState(''); 
  const [tableDisplay, setTableDisplay] = useState(''); 
  const [totalPerson, setTotalPerson] = useState(1);
  const [showTableOptions, setShowTableOptions] = useState(false);
  const [tablePresetApplied, setTablePresetApplied] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash'|'qris'>('cash');
  const [cashAmount, setCashAmount] = useState<string>('');

  // State Member & Points
  const [isVerifyingMember, setIsVerifyingMember] = useState(false);
  const [verifiedMember, setVerifiedMember] = useState<any | null>(null);
  const [usePoints, setUsePoints] = useState<boolean>(false);

  // Dropdown Voucher
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);
  const [selectedCouponCode, setSelectedCouponCode] = useState<string>('');

  // Settings
  const [taxRate, setTaxRate] = useState(0);
  const [serviceRate, setServiceRate] = useState(0);
  const [isTaxIncluded, setIsTaxIncluded] = useState(false);

  // State QRIS Modal
  const [qrisData, setQrisData] = useState<{ qrUrl: string, orderCode: string, optimisticOrder: Order } | null>(null);
  const [showMobileCheckout, setShowMobileCheckout] = useState(false);

  // Draft / hold transaction states
  const [drafts, setDrafts] = useState<CashierDraftRecord[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [showDraftManager, setShowDraftManager] = useState(false);
  const [showSaveDraft, setShowSaveDraft] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null);
  const [activeDraftCode, setActiveDraftCode] = useState('');
  const [activeDraftTitle, setActiveDraftTitle] = useState('');
  const [draftTitleInput, setDraftTitleInput] = useState('');

  useEffect(() => {
    if (!activeCategory && categories.length > 0) {
      setActiveCategory(String(categories[0].id));
    }
  }, [activeCategory, categories]);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!slug) return;
      try {
        const resTables = await fetch(`/api/pos/tables?slug=${slug}`);
        const dataTables = await resTables.json();
        if (dataTables.success) setTables(dataTables.data);

        const resCoupons = await fetch(`/api/coupons?slug=${slug}`);
        const dataCoupons = await resCoupons.json();
        if (dataCoupons.success && Array.isArray(dataCoupons.data)) {
          setAvailableCoupons(dataCoupons.data);
        }

        const resSettings = await fetch(`/api/settings?slug=${slug}`);
        const dataSettings = await resSettings.json();

        if (dataSettings.success && dataSettings.data) {
          setTaxRate(Number(dataSettings.data.taxRate ?? dataSettings.data.tax_rate ?? 0) || 0);
          setServiceRate(Number(dataSettings.data.serviceRate ?? dataSettings.data.service_rate ?? 0) || 0);
          setIsTaxIncluded(Number(dataSettings.data.isTaxIncluded ?? dataSettings.data.is_tax_included ?? 0) === 1);
        }
      } catch (e) {
        console.error("Gagal ambil data awal:", e);
      }
    };
    fetchInitialData();
  }, [slug]);

  useEffect(() => {
    if (tablePresetApplied || tables.length === 0 || typeof window === 'undefined') return;

    const query = new URLSearchParams(window.location.search);
    const presetTableId = String(query.get('tableId') || '').trim();
    const presetTableCode = String(query.get('tableCode') || '').trim();
    const presetTableName = String(query.get('tableName') || '').trim();
    const presetPersons = Math.max(1, Number(query.get('persons') || 1));

    if (!presetTableId && !presetTableCode) {
      setTablePresetApplied(true);
      return;
    }

    const presetTable = tables.find((table) =>
      String(table.id) === presetTableId ||
      String(table.table_code || table.tableCode || '') === presetTableCode,
    );

    if (presetTable) {
      const capacity = Math.max(1, Number(presetTable.capacity || 1));
      setOrderType('dine-in');
      setTableId(String(presetTable.id));
      setTableDisplay(presetTableName || String(presetTable.table_name || presetTable.tableName || presetTableCode));
      setTotalPerson(Math.min(capacity, presetPersons));
    }

    setTablePresetApplied(true);
  }, [tablePresetApplied, tables]);

  const fetchDrafts = async () => {
    if (!slug) return;
    setIsLoadingDrafts(true);
    try {
      const response = await fetch('/api/pos/drafts', {
        cache: 'no-store',
        credentials: 'include',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal memuat draft transaksi.');
      }
      setDrafts(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error('[CASHIER_DRAFT_LIST_ERROR]', error);
    } finally {
      setIsLoadingDrafts(false);
    }
  };

  useEffect(() => {
    void fetchDrafts();
    // Draft terscope oleh sesi kasir aktif di cookie, slug hanya memicu reload saat workspace berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const handleVerifyMember = async () => {
    if (!customerIdentity.trim()) return;
    
    setIsVerifyingMember(true);
    try {
      const response = await fetch('/api/kiosk/member/identify', {
        method: 'POST',
        cache: 'no-store',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, branchSlug, identifier: customerIdentity.trim() }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || 'Data member tidak ditemukan.');
      }

      setVerifiedMember(result.data);
      setUsePoints(false);
      
      if (result.data.name) {
        setCustomerName(result.data.name); 
      }

      Toast.fire({ icon: 'success', title: `Member Terverifikasi: ${result.data.name}`, topLayer: true });
    } catch (error) {
      setVerifiedMember(null);
      setUsePoints(false);
      setSelectedCouponCode(''); 
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal mengecek member', topLayer: true });
    } finally {
      setIsVerifyingMember(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (search) return item.name.toLowerCase().includes(search.toLowerCase());
      return item.categoryId === activeCategory || String(item.categoryId) === String(activeCategory);
    });
  }, [items, activeCategory, search]);

  const getAddonDetails = (menuItemId: string, addonIds: number[]) => {
    const product = items.find(i => String(i.id) === String(menuItemId));
    if (!product || !addonIds || addonIds.length === 0) return [];
    
    const details: { name: string; price: number }[] = [];
    addonIds.forEach(id => {
      product.categorizedAddons?.forEach((cat: any) => {
        const found = cat.addons?.find((a: any) => Number(a.id) === Number(id));
        if (found) details.push({ name: found.name, price: Number(found.price || 0) });
      });
    });
    return details;
  };

  const calculateItemPrice = (menuItemId: string, addonIds: number[]) => {
    const product = items.find(i => String(i.id) === String(menuItemId));
    let total = Number(product?.basePrice || 0);
    
    if (addonIds && addonIds.length > 0) {
      addonIds.forEach(id => {
        product?.categorizedAddons?.forEach((cat: any) => {
          const found = cat.addons?.find((a: any) => Number(a.id) === Number(id));
          if (found) total += Number(found.price || 0);
        });
      });
    }
    return total;
  };

  const getAddonNames = (menuItemId: string, addonIds: number[]) => {
    const product = items.find(i => String(i.id) === String(menuItemId));
    if (!product || !addonIds || !addonIds.length) return [];
    
    const names: string[] = [];
    addonIds.forEach(id => {
      product.categorizedAddons?.forEach((cat: any) => {
        const found = cat.addons?.find((a: any) => Number(a.id) === Number(id));
        if (found) names.push(found.name);
      });
    });
    return names;
  };

  const subtotal = useMemo(() => {
    return cart.reduce((sum, cartItem) => {
      const itemPrice = calculateItemPrice(cartItem.menuItemId, cartItem.selectedAddOnsDetails || []);
      return sum + (itemPrice * cartItem.quantity);
    }, 0);
  }, [cart, items]);

  const getCouponCode = (coupon: any) =>
    String(
      coupon?.coupon_code ??
      coupon?.couponCode ??
      coupon?.code ??
      ''
    )
      .trim()
      .toUpperCase();

  const visibleCoupons = useMemo(() => {
    return availableCoupons.filter((coupon) => {
      const isMemberOnly = Boolean(
        coupon?.is_member_only ??
        coupon?.isMemberOnly ??
        false
      );

      if (isMemberOnly && !verifiedMember) {
        return false;
      }

      return Boolean(getCouponCode(coupon));
    });
  }, [availableCoupons, verifiedMember]);

  const { couponDiscountAmount, discountError } = useMemo(() => {
    if (!selectedCouponCode) {
      return {
        couponDiscountAmount: 0,
        discountError: '',
      };
    }

    const normalizedSelectedCode =
      String(selectedCouponCode)
        .trim()
        .toUpperCase();

    const coupon = visibleCoupons.find(
      (item) =>
        getCouponCode(item) ===
        normalizedSelectedCode,
    );

    if (!coupon) {
      return {
        couponDiscountAmount: 0,
        discountError:
          'Promo tidak tersedia untuk member / outlet ini.',
      };
    }

    const isMemberOnly = Boolean(
      coupon?.is_member_only ??
      coupon?.isMemberOnly ??
      false
    );

    if (isMemberOnly && !verifiedMember) {
      return {
        couponDiscountAmount: 0,
        discountError:
          'Promo ini khusus member. Verifikasi member terlebih dahulu.',
      };
    }

    const minOrder = Number(
      coupon?.min_purchase ??
      coupon?.min_order ??
      coupon?.minimum_purchase ??
      0
    );

    if (
      Number.isFinite(minOrder) &&
      minOrder > 0 &&
      subtotal < minOrder
    ) {
      return {
        couponDiscountAmount: 0,
        discountError: `Min. belanja ${formatPrice(minOrder)}`,
      };
    }

    const discountRate = Number(
      coupon?.discount_rate ??
      coupon?.discountRate ??
      0
    );

    const discountPrice = Number(
      coupon?.discount_price ??
      coupon?.discountPrice ??
      0
    );

    const legacyType = String(
      coupon?.type ??
      coupon?.discount_type ??
      ''
    ).toLowerCase();

    const legacyValue = Number(
      coupon?.value ??
      coupon?.discount_value ??
      coupon?.amount ??
      0
    );

    const legacyMaxDiscount = Number(
      coupon?.max_discount ??
      coupon?.maxDiscount ??
      0
    );

    let calculatedDiscount = 0;

    if (
      Number.isFinite(discountRate) &&
      discountRate > 0
    ) {
      calculatedDiscount =
        subtotal *
        (discountRate / 100);

      if (
        Number.isFinite(discountPrice) &&
        discountPrice > 0
      ) {
        calculatedDiscount = Math.min(
          calculatedDiscount,
          discountPrice,
        );
      }
    } else if (
      legacyType === 'percent' ||
      legacyType === 'percentage'
    ) {
      calculatedDiscount =
        subtotal *
        (legacyValue / 100);

      if (
        Number.isFinite(legacyMaxDiscount) &&
        legacyMaxDiscount > 0
      ) {
        calculatedDiscount = Math.min(
          calculatedDiscount,
          legacyMaxDiscount,
        );
      }
    } else {
      const fixedDiscount =
        discountPrice > 0
          ? discountPrice
          : legacyValue;

      calculatedDiscount =
        Number.isFinite(fixedDiscount)
          ? fixedDiscount
          : 0;
    }

    calculatedDiscount = Math.min(
      subtotal,
      Math.max(
        0,
        calculatedDiscount,
      ),
    );

    if (calculatedDiscount <= 0) {
      return {
        couponDiscountAmount: 0,
        discountError:
          'Nilai promo tidak valid atau belum dikonfigurasi.',
      };
    }

    return {
      couponDiscountAmount:
        calculatedDiscount,
      discountError: '',
    };
  }, [
    subtotal,
    selectedCouponCode,
    visibleCoupons,
    verifiedMember,
  ]);

  const pointDiscountAmount = useMemo(() => {
    if (!usePoints || !verifiedMember || !verifiedMember.points) return 0;
    
    const maxDiscountable = Math.max(0, subtotal - couponDiscountAmount);
    return Math.min(Number(verifiedMember.points), maxDiscountable);
  }, [usePoints, verifiedMember, subtotal, couponDiscountAmount]);

  const pricing = useMemo(() => {
    const normalizedCoupon = Math.max(0, Math.floor(Number(couponDiscountAmount) || 0));
    const normalizedPoint = Math.max(0, Math.floor(Number(pointDiscountAmount) || 0));
    const totalDiscount = normalizedCoupon + normalizedPoint; 
    
    const subtotalAfterDiscount = Math.max(0, Math.floor(subtotal) - totalDiscount);

    let calculatedTax = 0;
    let calculatedService = 0;
    let grandTotal = 0;

    if (isTaxIncluded) {
      const serviceDecimal = Number(serviceRate || 0) / 100;
      const taxDecimal = Number(taxRate || 0) / 100;
      const divisor = (1 + serviceDecimal) * (1 + taxDecimal);
      const trueBase = divisor > 0 ? Math.floor(subtotalAfterDiscount / divisor) : subtotalAfterDiscount;

      calculatedService = Math.floor(trueBase * serviceDecimal);
      calculatedTax = subtotalAfterDiscount - trueBase - calculatedService;
      grandTotal = subtotalAfterDiscount;
    } else {
      calculatedService = Math.floor(subtotalAfterDiscount * (Number(serviceRate || 0) / 100));
      calculatedTax = Math.floor((subtotalAfterDiscount + calculatedService) * (Number(taxRate || 0) / 100));
      grandTotal = subtotalAfterDiscount + calculatedService + calculatedTax;
    }

    return {
      couponDiscount: normalizedCoupon,
      pointDiscount: normalizedPoint,
      totalDiscount: totalDiscount,
      subtotalAfterDiscount,
      tax: calculatedTax,
      service: calculatedService,
      total: grandTotal,
    };
  }, [subtotal, couponDiscountAmount, pointDiscountAmount, taxRate, serviceRate, isTaxIncluded]);

  const tax = pricing.tax;
  const serviceCharge = pricing.service;
  const total = pricing.total;

  const buildDraftPayload = (): CashierDraftPayload => ({
    cart,
    orderType,
    customerName,
    customerIdentity,
    tableId,
    tableDisplay,
    totalPerson,
    paymentMethod,
    cashAmount,
    selectedCouponCode,
    usePoints,
  });

  const resetOrderWorkspace = () => {
    setCart([]);
    setOrderType('dine-in');
    setCustomerName('');
    setCustomerIdentity('');
    setTableId('');
    setTableDisplay('');
    setTotalPerson(1);
    setPaymentMethod('cash');
    setCashAmount('');
    setSelectedCouponCode('');
    setVerifiedMember(null);
    setUsePoints(false);
    setShowMobileCheckout(false);
    setActiveDraftId(null);
    setActiveDraftCode('');
    setActiveDraftTitle('');
    setDraftTitleInput('');
  };

  const suggestedDraftTitle = () => {
    const customer = customerName.trim();
    if (customer) return customer.slice(0, 100);
    if (orderType === 'dine-in' && tableDisplay.trim()) {
      return `Meja ${tableDisplay.trim()}`.slice(0, 100);
    }
    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    return `${orderType === 'takeaway' ? 'Takeaway' : 'Walk-in'} · ${time}`;
  };

  const openSaveDraftModal = () => {
    if (cart.length === 0) {
      Toast.fire({ icon: 'warning', title: 'Keranjang masih kosong', text: 'Tambahkan item sebelum menyimpan draft.', topLayer: true });
      return;
    }
    setDraftTitleInput(activeDraftTitle || suggestedDraftTitle());
    setShowSaveDraft(true);
  };

  const saveCurrentDraft = async () => {
    if (cart.length === 0 || isSavingDraft) return;
    const title = draftTitleInput.trim() || suggestedDraftTitle();
    setIsSavingDraft(true);

    try {
      const response = await fetch('/api/pos/drafts', {
        method: activeDraftId ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeDraftId,
          title,
          subtotal: Math.floor(subtotal),
          payload: buildDraftPayload(),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal menyimpan draft transaksi.');
      }

      setShowSaveDraft(false);
      await fetchDrafts();
      resetOrderWorkspace();
      Toast.fire({
        icon: 'success',
        title: activeDraftId ? 'Draft diperbarui' : 'Transaksi disimpan sebagai draft',
        text: 'Workspace sudah siap untuk transaksi berikutnya.',
        topLayer: true,
      });
    } catch (error) {
      Toast.fire({
        icon: 'error',
        title: error instanceof Error ? error.message : 'Gagal menyimpan draft transaksi.',
        topLayer: true,
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const restoreMemberForDraft = async (identifier: string, wantsPoints: boolean) => {
    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setVerifiedMember(null);
      setUsePoints(false);
      return;
    }

    try {
      const response = await fetch('/api/kiosk/member/identify', {
        method: 'POST',
        cache: 'no-store',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, branchSlug, identifier: cleanIdentifier }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result?.data) throw new Error('Member tidak aktif.');
      setVerifiedMember(result.data);
      setUsePoints(Boolean(wantsPoints));
    } catch {
      setVerifiedMember(null);
      setUsePoints(false);
    }
  };

  const openDraft = async (draft: CashierDraftRecord) => {
    if (cart.length > 0 && draft.id !== activeDraftId) {
      const proceed = window.confirm('Order yang sedang dikerjakan belum disimpan. Lanjut membuka draft lain?');
      if (!proceed) return;
    }

    const payload = draft.payload || ({} as CashierDraftPayload);
    const restoredCart = Array.isArray(payload.cart)
      ? payload.cart.map((item) => ({
          ...item,
          id: item.id || crypto.randomUUID(),
          menuItemId: String(item.menuItemId),
          quantity: Math.max(1, Number(item.quantity || 1)),
          selectedAddOns: Array.isArray(item.selectedAddOns) ? item.selectedAddOns : [],
          selectedAddOnsDetails: Array.isArray(item.selectedAddOnsDetails) ? item.selectedAddOnsDetails : [],
        }))
      : [];

    setCart(restoredCart);
    setOrderType(payload.orderType === 'takeaway' ? 'takeaway' : 'dine-in');
    setCustomerName(String(payload.customerName || ''));
    setCustomerIdentity(String(payload.customerIdentity || ''));
    setTableId(String(payload.tableId || ''));
    setTableDisplay(String(payload.tableDisplay || ''));
    setTotalPerson(Math.max(1, Number(payload.totalPerson || 1)));
    setPaymentMethod(payload.paymentMethod === 'qris' ? 'qris' : 'cash');
    setCashAmount(String(payload.cashAmount || ''));
    setSelectedCouponCode(String(payload.selectedCouponCode || ''));
    setActiveDraftId(draft.id);
    setActiveDraftCode(draft.draftCode);
    setActiveDraftTitle(draft.title);
    setShowDraftManager(false);
    setShowMobileCheckout(false);
    await restoreMemberForDraft(String(payload.customerIdentity || ''), Boolean(payload.usePoints));

    Toast.fire({ icon: 'success', title: `Draft “${draft.title}” dilanjutkan`, topLayer: true });
  };

  const deleteDraft = async (id: number, silent = false) => {
    try {
      const response = await fetch(`/api/pos/drafts?id=${encodeURIComponent(String(id))}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal menghapus draft.');
      }
      setDrafts((current) => current.filter((draft) => draft.id !== id));
      if (activeDraftId === id) {
        setActiveDraftId(null);
        setActiveDraftCode('');
        setActiveDraftTitle('');
      }
      if (!silent) Toast.fire({ icon: 'success', title: 'Draft dihapus', topLayer: true });
    } catch (error) {
      if (!silent) {
        Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Gagal menghapus draft.', topLayer: true });
      }
    }
  };

  const formatDraftTime = (value: string | null) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const addToCart = (productId: string, selectedAddons: number[] = [], notes: string = "") => {
    setCart(prev => {
      const existing = prev.find(c => 
        String(c.menuItemId) === String(productId) && 
        JSON.stringify(c.selectedAddOnsDetails || []) === JSON.stringify(selectedAddons) &&
        (c.notes || "") === notes
      );
      if (existing) return prev.map(c => c.id === existing.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { id: crypto.randomUUID(), menuItemId: productId, quantity: 1, selectedAddOns: [], selectedAddOnsDetails: selectedAddons, notes }];
    });
  };

  const handleItemClick = (item: any) => {
    const hasAddons = item.addonGroups && item.addonGroups.length > 0;
    if (hasAddons) {
      setSelectedProductForAddon(item);
      setTempAddons([]);
      setTempItemNote('');
    } else {
      addToCart(String(item.id));
    }
  };

  const toggleTempAddon = (addonId: number) => {
    setTempAddons(prev => prev.includes(addonId) ? prev.filter(id => id !== addonId) : [...prev, addonId]);
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    setCart(prev => prev.map(c => {
      if (c.id === cartItemId) return { ...c, quantity: Math.max(0, c.quantity + delta) };
      return c;
    }).filter(c => c.quantity > 0));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (orderType === 'dine-in' && !tableId) {
      Toast.fire({ icon: 'warning', title: 'Pilih Meja', text: 'Masukkan nomor meja atau pager', topLayer: true });
      return;
    }
    if (orderType === 'dine-in' && !selectedTable) {
      Toast.fire({ icon: 'warning', title: 'Meja tidak valid', text: 'Pilih meja dari daftar yang tersedia.', topLayer: true });
      return;
    }
    if (orderType === 'dine-in' && (!Number.isInteger(Number(totalPerson)) || Number(totalPerson) < 1)) {
      Toast.fire({ icon: 'warning', title: 'Total Person', text: 'Masukkan jumlah tamu minimal 1 orang.', topLayer: true });
      return;
    }
    if (orderType === 'dine-in' && Number(totalPerson) > selectedTableCapacity) {
      Toast.fire({ icon: 'warning', title: 'Kapasitas Meja', text: `Maksimal ${selectedTableCapacity} orang untuk meja ini.`, topLayer: true });
      return;
    }
    if (paymentMethod === 'cash' && cashAmount && Number(cashAmount) < total) {
      Toast.fire({ icon: 'error', title: 'Uang Kurang', text: 'Nominal uang tunai kurang dari total tagihan', topLayer: true });
      return;
    }

    setIsSubmitting(true);
    const paid = paymentMethod === 'cash' ? (Number(cashAmount) || total) : total;
    const change = paymentMethod === 'cash' ? Math.max(0, paid - total) : 0;

    try {
      const selectedCoupon = visibleCoupons.find(
        (coupon) =>
          getCouponCode(coupon) ===
          String(selectedCouponCode)
            .trim()
            .toUpperCase(),
      );
      const cartItems = cart.map((cartItem) => {
        const addonDetails = getAddonDetails(cartItem.menuItemId, cartItem.selectedAddOnsDetails || []);
        const customerNote = String(cartItem.notes || '').trim();
        const noteDetails = customerNote ? [{ name: `Note: ${customerNote}`, price: 0, customer_note: customerNote, cust_notes: customerNote }] : [];
        const selectedAddOnsDetails = [...addonDetails, ...noteDetails];

        return {
          menuItemId: cartItem.menuItemId,
          product_id: cartItem.menuItemId,
          quantity: cartItem.quantity,
          priceAtOrder: calculateItemPrice(cartItem.menuItemId, cartItem.selectedAddOnsDetails || []),
          selectedAddOnsDetails,
          notes: JSON.stringify(selectedAddOnsDetails),
          customerNote: customerNote || null,
          name: items.find((item) => String(item.id) === String(cartItem.menuItemId))?.name ?? 'Produk',
        };
      });

      const orderPayload = {
        total: Math.floor(subtotal),
        discount: pricing.totalDiscount, 
        couponDiscount: pricing.couponDiscount,
        pointDiscount: pricing.pointDiscount,
        pointsRedeemed: pricing.pointDiscount, 
        totalAfterDiscount: total,
        customer: {
          name: customerName || 'Tamu Kasir',
          tableNumber: orderType === 'takeaway' ? null : String(selectedTable?.table_code || selectedTable?.tableCode || tableId),
          manualTableInfo: orderType === 'takeaway' ? 'Takeaway' : (tableDisplay || selectedTable?.table_name || tableId || null),
          totalPerson: orderType === 'takeaway' ? null : Math.max(1, Number(totalPerson || 1)),
          serviceType: orderType === 'takeaway' ? 'takeaway' : 'dine-in',
          method: paymentMethod,
          
          userId: verifiedMember?.id || verifiedMember?.userId || null,
          memberId: customerIdentity || null,
          phone: customerIdentity && !customerIdentity.includes('@') ? customerIdentity : null,
          email: customerIdentity && customerIdentity.includes('@') ? customerIdentity : null,
        },
        cartItems,
        discountId: pricing.couponDiscount > 0 ? (selectedCoupon?.id ?? null) : null,
        voucher_code: pricing.couponDiscount > 0 ? selectedCouponCode : null,
        getPayment: paid,
        cashChange: change,
        idempotencyKey: `POS-${slug}-${Date.now()}-${crypto.randomUUID()}`,
      };

      const response = await fetch(`/api/pos/orders?slug=${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Gagal membuat pesanan');
      }

      const serverOrder = (result.printOrder ?? result.data) as Order;
      const serverItems = Array.isArray((serverOrder as any)?.items) ? (serverOrder as any).items : [];
      const mergedItems = cartItems.map((localItem, index) => {
        const matchingServerItem = serverItems.find((serverItem: any) => String(serverItem.menuItemId ?? serverItem.menu_item_id ?? serverItem.product_id ?? serverItem.productId ?? '') === String(localItem.menuItemId)) ?? serverItems[index] ?? {};
        return {
          ...localItem,
          ...matchingServerItem,
          menuItemId: String(matchingServerItem.menuItemId ?? matchingServerItem.menu_item_id ?? matchingServerItem.product_id ?? localItem.menuItemId),
          product_id: matchingServerItem.product_id ?? matchingServerItem.productId ?? localItem.product_id,
          selectedAddOnsDetails: localItem.selectedAddOnsDetails,
          notes: typeof matchingServerItem.notes === 'string' && matchingServerItem.notes.trim() !== '' ? matchingServerItem.notes : localItem.notes,
        };
      });

      const createdOrder = serverOrder ? ({ ...serverOrder, items: mergedItems } as Order) : null;
      if (!createdOrder) throw new Error('Server tidak mengembalikan data order untuk dicetak.');

      // 🟢 Ambil data QRIS dengan aman dari respons API
      const extractedQrUrl = result.qrUrl || result.data?.qrUrl || result.printOrder?.qrUrl || (serverOrder as any)?.qr_url;
      const resolvedPaymentMethod = result.paymentMethod || result.data?.paymentMethod || result.printOrder?.paymentMethod || paymentMethod;

      // Order sudah berhasil dibuat. Jika berasal dari draft, hapus draft agar tidak bisa ter-checkout dua kali.
      if (activeDraftId) {
        await deleteDraft(activeDraftId, true);
      }

      // 🟢 Jika QRIS, tampilkan modal QRIS dahulu dan JANGAN panggil onSubmitOrder / tutup POS sekarang
      if (resolvedPaymentMethod === 'qris' && extractedQrUrl) {
        setQrisData({
          qrUrl: extractedQrUrl,
          orderCode: result.orderCode || result.data?.orderCode || 'ORDER',
          optimisticOrder: createdOrder,
        });
      } else {
        // Kalau Tunai (Cash), langsung selesaikan pesanan dan tutup POS
        await onSubmitOrder(createdOrder);
        resetOrderWorkspace();
      }
    } catch (error) {
      console.error('[POS_CHECKOUT_ERROR]', error);
      Toast.fire({ icon: 'error', title: error instanceof Error ? error.message : 'Terjadi kesalahan jaringan.', topLayer: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 🟢 Dipanggil saat kasir menutup popup QRIS (Selesai/Batal)
  const closeQrisModal = async () => {
    if (qrisData?.optimisticOrder) {
      await onSubmitOrder(qrisData.optimisticOrder);
    }
    setQrisData(null);
    resetOrderWorkspace();
    onClose(); 
  };

  const cartQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedTable = tables.find((table) => String(table.id) === String(tableId));
  const selectedTableCapacity = Math.max(1, Number(selectedTable?.capacity || 1));
  const cashReceived = Number(cashAmount || 0);
  const cashChange =
    paymentMethod === 'cash' && cashReceived > 0
      ? Math.max(0, cashReceived - total)
      : 0;

  const quickCashSuggestions = useMemo(() => {
    if (total <= 0) return [] as number[];
    const values = [
      total,
      Math.ceil(total / 10_000) * 10_000,
      Math.ceil(total / 50_000) * 50_000,
      Math.ceil(total / 100_000) * 100_000,
    ];
    return Array.from(new Set(values.filter((value) => value >= total))).slice(0, 4);
  }, [total]);

  const renderOrderPanel = (mobile = false) => (
    <div className={`flex h-full min-h-0 flex-col bg-white ${mobile ? 'w-full' : ''}`}>
      <div className="shrink-0 border-b border-[#17231c]/[0.08] px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[.14em] text-[#405047]/45">Current Order</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-black tracking-[-.04em]">{activeDraftId ? activeDraftTitle || 'Draft Order' : 'Order Baru'}</h2>
              <span className="rounded-full bg-[#edf2ed] px-2.5 py-1 text-[8px] font-black uppercase tracking-[.08em] text-[#405047]">
                {cartQuantity} item
              </span>
              {activeDraftId && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[8px] font-black uppercase tracking-[.08em] text-amber-700">
                  {activeDraftCode || 'DRAFT'}
                </span>
              )}
            </div>
          </div>
          {mobile && (
            <button type="button" onClick={() => setShowMobileCheckout(false)} className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#eef0ed] text-[#405047]">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => { setShowDraftManager(true); void fetchDrafts(); }}
            className="flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#17231c]/[0.08] bg-white text-[9px] font-black text-[#405047]"
          >
            <Archive className="h-3.5 w-3.5" /> Drafts
            {drafts.length > 0 && <span className="rounded-full bg-[#17231c] px-1.5 py-0.5 text-[7px] text-white">{drafts.length}</span>}
          </button>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={openSaveDraftModal}
            className="flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#edf2ed] text-[9px] font-black text-[#405047] disabled:opacity-35"
          >
            <Save className="h-3.5 w-3.5" /> {activeDraftId ? 'Update Draft' : 'Simpan Draft'}
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 rounded-[13px] bg-[#eef0ed] p-1">
          <button
            type="button"
            onClick={() => setOrderType('dine-in')}
            className={`flex h-10 items-center justify-center gap-2 rounded-[10px] text-[10px] font-black transition ${orderType === 'dine-in' ? 'bg-white text-[#17231c] shadow-sm' : 'text-[#405047]/55'}`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" /> Dine In
          </button>
          <button
            type="button"
            onClick={() => { setOrderType('takeaway'); setTableId(''); setTableDisplay(''); setTotalPerson(1); }}
            className={`flex h-10 items-center justify-center gap-2 rounded-[10px] text-[10px] font-black transition ${orderType === 'takeaway' ? 'bg-white text-[#17231c] shadow-sm' : 'text-[#405047]/55'}`}
          >
            <Package className="h-3.5 w-3.5" /> Takeaway
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-[#17231c]/[0.07] px-4 py-4 sm:px-5">
          {cart.length === 0 ? (
            <div className="flex min-h-[210px] flex-col items-center justify-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#edf2ed] text-[#405047]/45">
                <ShoppingCart className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[13px] font-black">Belum ada item</p>
              <p className="mt-1 max-w-[220px] text-[10px] leading-4 text-[#17231c]/35">Pilih menu dari katalog untuk membuat transaksi baru.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {cart.map((cartItem) => {
                const product = items.find((item) => String(item.id) === String(cartItem.menuItemId));
                if (!product) return null;
                const unitPrice = calculateItemPrice(cartItem.menuItemId, cartItem.selectedAddOnsDetails || []);
                const addonNames = getAddonNames(cartItem.menuItemId, cartItem.selectedAddOnsDetails || []);
                const imageUrl = product.image && !String(product.image).includes('http') ? `/${String(product.image).replace(/^\/+/, '')}` : product.image;

                return (
                  <div key={cartItem.id} className="rounded-[14px] border border-[#17231c]/[0.07] bg-[#fbfcfa] p-3">
                    <div className="flex gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[11px] bg-[#e5e9e4]">
                        {imageUrl ? <img src={String(imageUrl)} alt={product.name} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center"><Coffee className="h-4 w-4 text-[#405047]/30" /></div>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-black">{product.name}</p>
                            {addonNames.length > 0 && <p className="mt-0.5 line-clamp-2 text-[8px] leading-3.5 text-[#17231c]/38">{addonNames.join(' · ')}</p>}
                            {cartItem.notes && <p className="mt-0.5 line-clamp-1 text-[8px] font-bold italic text-amber-700">{cartItem.notes}</p>}
                          </div>
                          <p className="shrink-0 text-[10px] font-black">{formatPrice(unitPrice * cartItem.quantity)}</p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                          <button type="button" onClick={() => setCart((current) => current.filter((item) => item.id !== cartItem.id))} className="flex h-7 w-7 items-center justify-center rounded-[8px] text-red-500 transition hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
                          <div className="flex items-center gap-1 rounded-[9px] border border-[#17231c]/[0.07] bg-white p-1">
                            <button type="button" onClick={() => updateQuantity(cartItem.id, -1)} className="flex h-6 w-6 items-center justify-center rounded-[6px] text-[#405047] hover:bg-[#edf2ed]"><Minus className="h-3 w-3" /></button>
                            <span className="w-7 text-center text-[9px] font-black">{cartItem.quantity}</span>
                            <button type="button" onClick={() => updateQuantity(cartItem.id, 1)} className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#17231c] text-white"><Plus className="h-3 w-3" /></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 border-b border-[#17231c]/[0.07] px-4 py-4 sm:px-5">
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2">
              <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Customer</span>
              <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Nama pelanggan" className="h-10 w-full rounded-[11px] border border-[#17231c]/[0.08] bg-white px-3 text-[10px] font-bold outline-none focus:border-[#405047]/40" />
            </label>

            {orderType === 'dine-in' && (
              <>
                <label className="relative">
                  <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Meja</span>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#405047]/35" />
                    <input value={tableDisplay} onChange={(event) => { setTableDisplay(event.target.value); setTableId(''); }} onFocus={() => setShowTableOptions(true)} onBlur={() => window.setTimeout(() => setShowTableOptions(false), 180)} placeholder="Pilih meja" className="h-10 w-full rounded-[11px] border border-[#17231c]/[0.08] bg-white pl-8 pr-7 text-[10px] font-bold outline-none focus:border-[#405047]/40" />
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#405047]/35" />
                  </div>
                  <AnimatePresence>
                    {showTableOptions && (
                      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }} className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-52 overflow-y-auto rounded-[12px] border border-[#17231c]/10 bg-white p-1.5 shadow-2xl">
                        {tables
                          .filter((table) => {
                            const matches = String(table.table_name || table.tableName || '').toLowerCase().includes(tableDisplay.toLowerCase());
                            const available = Number(table.status ?? table.table_status ?? 1) === 1 && !table.active_order_id;
                            return matches && (available || String(table.id) === String(tableId));
                          })
                          .map((table) => (
                            <button key={table.id} type="button" onMouseDown={() => {
                              const capacity = Math.max(1, Number(table.capacity || 1));
                              setTableId(String(table.id));
                              setTableDisplay(String(table.table_name || table.tableName || table.table_code || `Meja ${table.id}`));
                              setTotalPerson((current) => Math.min(capacity, Math.max(1, Number(current || 1))));
                              setShowTableOptions(false);
                            }} className="flex w-full items-center justify-between rounded-[9px] px-3 py-2.5 text-left hover:bg-[#edf2ed]">
                              <span><span className="block text-[10px] font-black">{table.table_name || table.tableName}</span><span className="mt-0.5 block text-[7px] font-bold text-[#405047]/40">Kapasitas {Math.max(1, Number(table.capacity || 1))} orang</span></span>
                              <span className="text-[8px] font-bold uppercase tracking-[.07em] text-emerald-600">Available</span>
                            </button>
                          ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </label>

                <label>
                  <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Total Person</span>
                  <div className="flex h-10 items-center rounded-[11px] border border-[#17231c]/[0.08] bg-white p-1">
                    <button type="button" onClick={() => setTotalPerson((current) => Math.max(1, current - 1))} className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#405047] hover:bg-[#edf2ed]"><Minus className="h-3.5 w-3.5" /></button>
                    <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5"><Users className="h-3.5 w-3.5 text-[#405047]/45" /><input type="number" min={1} max={selectedTableCapacity} value={totalPerson} onChange={(event) => setTotalPerson(Math.max(1, Math.min(selectedTableCapacity, Number(event.target.value || 1))))} className="w-10 bg-transparent text-center text-[10px] font-black outline-none" /><span className="text-[7px] font-bold text-[#405047]/35">/{selectedTableCapacity}</span></div>
                    <button type="button" onClick={() => setTotalPerson((current) => Math.min(selectedTableCapacity, current + 1))} className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#17231c] text-white disabled:opacity-30" disabled={totalPerson >= selectedTableCapacity}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                </label>
              </>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Member / Loyalty</span>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <UserCircle className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#405047]/35" />
                <input value={customerIdentity} onChange={(event) => { setCustomerIdentity(event.target.value); if (verifiedMember) { setVerifiedMember(null); setUsePoints(false); } }} placeholder="Email / no. telepon" className="h-10 w-full rounded-[11px] border border-[#17231c]/[0.08] bg-white pl-8 pr-3 text-[10px] font-bold outline-none focus:border-[#405047]/40" />
              </div>
              <button type="button" disabled={!customerIdentity.trim() || isVerifyingMember} onClick={() => void handleVerifyMember()} className="h-10 rounded-[11px] bg-[#17231c] px-3.5 text-[9px] font-black text-white disabled:opacity-35">
                {isVerifyingMember ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : verifiedMember ? 'Verified' : 'Check'}
              </button>
            </div>
            {verifiedMember && (
              <div className="mt-2 rounded-[11px] bg-[#edf2ed] p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-[10px] font-black">{verifiedMember.name}</p><p className="mt-0.5 text-[8px] font-bold text-[#405047]/55">{formatPrice(Number(verifiedMember.points || 0))} point balance</p></div>
                  <label className="flex items-center gap-2 text-[8px] font-black uppercase tracking-[.06em] text-[#405047]"><input type="checkbox" checked={usePoints} onChange={(event) => setUsePoints(event.target.checked)} className="h-4 w-4 rounded" /><Coins className="h-3.5 w-3.5" />Use points</label>
                </div>
              </div>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Promo / Voucher</span>
            <div className="relative">
              <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#405047]/35" />
              <select value={selectedCouponCode} onChange={(event) => setSelectedCouponCode(event.target.value)} className="h-10 w-full appearance-none rounded-[11px] border border-[#17231c]/[0.08] bg-white pl-8 pr-8 text-[10px] font-bold outline-none focus:border-[#405047]/40">
                <option value="">Tanpa promo</option>
                {visibleCoupons.map((coupon) => { const code = getCouponCode(coupon); return <option key={coupon.id ?? code} value={code}>{coupon.name ?? coupon.title ?? code} · {code}</option>; })}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#405047]/35" />
            </div>
            {discountError && <p className="mt-1.5 text-[8px] font-bold text-red-500">{discountError}</p>}
          </label>
        </div>

        <div className="space-y-3 px-4 py-4 sm:px-5">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPaymentMethod('cash')} className={`flex h-11 items-center justify-center gap-2 rounded-[11px] border text-[10px] font-black ${paymentMethod === 'cash' ? 'border-[#17231c] bg-[#17231c] text-white' : 'border-[#17231c]/[0.08] bg-white text-[#405047]'}`}><Banknote className="h-4 w-4" />Tunai</button>
            <button type="button" onClick={() => setPaymentMethod('qris')} className={`flex h-11 items-center justify-center gap-2 rounded-[11px] border text-[10px] font-black ${paymentMethod === 'qris' ? 'border-[#17231c] bg-[#17231c] text-white' : 'border-[#17231c]/[0.08] bg-white text-[#405047]'}`}><CreditCard className="h-4 w-4" />QRIS</button>
          </div>
          {paymentMethod === 'cash' && (
            <div>
              <input inputMode="numeric" value={cashAmount} onChange={(event) => setCashAmount(event.target.value.replace(/[^0-9]/g, ''))} placeholder="Nominal uang diterima" className="h-11 w-full rounded-[11px] border border-[#17231c]/[0.08] bg-white px-3 text-[11px] font-black outline-none focus:border-[#405047]/40" />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {quickCashSuggestions.map((value) => <button key={value} type="button" onClick={() => setCashAmount(String(value))} className="h-8 rounded-[9px] bg-[#eef0ed] text-[8px] font-black text-[#405047]">{formatPrice(value).replace('Rp', '').trim()}</button>)}
              </div>
              {cashReceived > 0 && <div className="mt-2 flex items-center justify-between rounded-[10px] bg-[#edf2ed] px-3 py-2 text-[9px] font-black text-[#405047]"><span>Kembalian</span><span>{formatPrice(cashChange)}</span></div>}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-[#17231c]/[0.08] bg-[#fbfcfa] px-4 py-4 sm:px-5">
        <div className="space-y-2">
          <ReceiptLine label="Subtotal" value={formatPrice(subtotal)} />
          {pricing.couponDiscount > 0 && <ReceiptLine label="Promo" value={`-${formatPrice(pricing.couponDiscount)}`} accent />}
          {pricing.pointDiscount > 0 && <ReceiptLine label="Poin" value={`-${formatPrice(pricing.pointDiscount)}`} accent />}
          {serviceCharge > 0 && <ReceiptLine label={`Service ${serviceRate}%`} value={formatPrice(serviceCharge)} />}
          {tax > 0 && <ReceiptLine label={`Tax ${taxRate}%`} value={formatPrice(tax)} />}
          <div className="my-2 border-t border-dashed border-[#17231c]/15" />
          <div className="flex items-end justify-between gap-3"><div><p className="text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Total Payment</p><p className="mt-1 text-[24px] font-black tracking-[-.055em]">{formatPrice(total)}</p></div><p className="pb-1 text-[8px] font-bold uppercase tracking-[.08em] text-[#405047]/45">{paymentMethod}</p></div>
        </div>
        <button type="button" disabled={cart.length === 0 || isSubmitting} onClick={() => void handleCheckout()} className="mt-4 flex h-13 min-h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#17231c] px-4 text-[11px] font-black text-white shadow-[0_12px_24px_rgba(23,35,28,.16)] transition hover:bg-[#25342a] disabled:cursor-not-allowed disabled:opacity-35">
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ReceiptText className="h-4 w-4" />}
          {isSubmitting ? 'Memproses...' : paymentMethod === 'qris' ? 'Buat QR Pembayaran' : 'Proses Transaksi'}
        </button>
      </div>
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="cashier-pos cashier-pos-v2 flex h-full min-h-0 w-full overflow-hidden bg-[#eef0ed] text-[#17231c]">
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="cashier-catalog-header shrink-0 border-b border-[#17231c]/[0.07] bg-[#fbfcfa] px-3 py-3 sm:px-5 lg:px-5">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border border-[#17231c]/[0.08] bg-white text-[#405047] lg:hidden"><ArrowLeft className="h-4 w-4" /></button>
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#405047]/35" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari menu, minuman, makanan..." className="h-11 w-full rounded-[12px] border border-[#17231c]/[0.08] bg-white pl-10 pr-9 text-[11px] font-bold outline-none transition focus:border-[#405047]/35" />
              {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] bg-[#eef0ed] text-[#405047]"><X className="h-3.5 w-3.5" /></button>}
            </div>
            <div className="hidden shrink-0 items-center gap-2 md:flex">
              <button type="button" onClick={() => { setShowDraftManager(true); void fetchDrafts(); }} className="flex h-10 items-center gap-2 rounded-[11px] border border-[#17231c]/[0.07] bg-white px-3 text-[9px] font-black text-[#405047]">
                <Archive className="h-3.5 w-3.5" /> Drafts
                {drafts.length > 0 && <span className="rounded-full bg-[#17231c] px-1.5 py-0.5 text-[7px] text-white">{drafts.length}</span>}
              </button>
              <span className="rounded-[11px] border border-[#17231c]/[0.07] bg-white px-3 py-2.5 text-[9px] font-black uppercase tracking-[.08em] text-[#405047]">{filteredItems.length} menu</span>
              {cartQuantity > 0 && <button type="button" onClick={() => setShowMobileCheckout(true)} className="flex h-10 items-center gap-2 rounded-[11px] bg-[#17231c] px-3 text-[9px] font-black text-white xl:hidden"><ShoppingCart className="h-3.5 w-3.5" />{cartQuantity}</button>}
            </div>
            <button type="button" onClick={() => { setShowDraftManager(true); void fetchDrafts(); }} className="flex h-10 shrink-0 items-center gap-1.5 rounded-[11px] border border-[#17231c]/[0.07] bg-white px-3 text-[9px] font-black text-[#405047] md:hidden">
              <Archive className="h-3.5 w-3.5" /> {drafts.length || ''}
            </button>
          </div>

          {!search && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {categories.map((category) => {
                const active = String(activeCategory) === String(category.id);
                const count = items.filter((item) => String(item.categoryId) === String(category.id)).length;
                return <button key={category.id} type="button" onClick={() => setActiveCategory(String(category.id))} className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] border px-3.5 text-[9px] font-black transition ${active ? 'border-[#17231c] bg-[#17231c] text-white' : 'border-[#17231c]/[0.07] bg-white text-[#405047]/70 hover:bg-[#edf2ed]'}`}><span>{category.name}</span><span className={`rounded-full px-1.5 py-0.5 text-[7px] ${active ? 'bg-white/12' : 'bg-[#eef0ed]'}`}>{count}</span></button>;
              })}
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div><p className="text-[9px] font-black uppercase tracking-[.13em] text-[#405047]/45">{search ? 'Search Result' : 'Product Menu'}</p><h2 className="mt-1 text-[19px] font-black tracking-[-.04em]">{search ? `Hasil “${search}”` : categories.find((category) => String(category.id) === String(activeCategory))?.name ?? 'Semua Menu'}</h2></div>
            <p className="text-[9px] font-bold text-[#17231c]/35">Klik menu untuk menambahkan ke order</p>
          </div>

          {filteredItems.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center text-center"><span className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-white"><Search className="h-5 w-5 text-[#405047]/25" /></span><p className="mt-3 text-[13px] font-black">Produk tidak ditemukan</p><p className="mt-1 text-[10px] text-[#17231c]/35">Coba kategori atau kata pencarian lain.</p></div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">
              {filteredItems.map((item) => {
                const countInCart = cart.filter((cartItem) => String(cartItem.menuItemId) === String(item.id)).reduce((sum, cartItem) => sum + cartItem.quantity, 0);
                const imageUrl = item.image && !String(item.image).includes('http') ? `/${String(item.image).replace(/^\/+/, '')}` : item.image;
                const rawAvailable = (item as any).isAvailable ?? (item as any).is_available ?? ((item as any).status !== undefined ? Number((item as any).status) === 1 : true);
                const available = Boolean(rawAvailable);
                return (
                  <button key={item.id} type="button" disabled={!available} onClick={() => handleItemClick(item)} className="cashier-product-card group overflow-hidden rounded-[15px] border border-[#17231c]/[0.07] bg-white text-left transition hover:-translate-y-0.5 hover:border-[#405047]/25 hover:shadow-[0_10px_26px_rgba(23,35,28,.07)] disabled:cursor-not-allowed disabled:opacity-45">
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#e6e9e5]">
                      {imageUrl ? <img src={String(imageUrl)} alt={item.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full w-full items-center justify-center"><Coffee className="h-7 w-7 text-[#405047]/20" /></div>}
                      <span className={`absolute left-2.5 top-2.5 rounded-full px-2 py-1 text-[7px] font-black uppercase tracking-[.06em] ${available ? 'bg-white/92 text-emerald-700' : 'bg-white/92 text-red-600'}`}>● {available ? 'Available' : 'Habis'}</span>
                      {countInCart > 0 && <span className="absolute right-2.5 top-2.5 flex h-7 min-w-7 items-center justify-center rounded-[9px] bg-[#17231c] px-2 text-[8px] font-black text-white">{countInCart}</span>}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-1 text-[12px] font-black">{item.name}</p>
                      <p className="mt-1 line-clamp-1 text-[8px] text-[#17231c]/35">{(item as any).description || 'Menu siap dipesan'}</p>
                      <div className="mt-3 flex items-center justify-between gap-2"><p className="text-[12px] font-black tracking-[-.02em]">{formatPrice(Number(item.basePrice || 0))}</p><span className="flex h-8 items-center gap-1.5 rounded-[9px] bg-[#17231c] px-2.5 text-[8px] font-black text-white"><Plus className="h-3 w-3" />Tambah</span></div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside className="cashier-receipt-panel hidden h-full w-[370px] shrink-0 border-l border-[#17231c]/[0.08] bg-white xl:block 2xl:w-[400px]">
        {renderOrderPanel(false)}
      </aside>

      <AnimatePresence>
        {showMobileCheckout && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[180] bg-white xl:hidden">
            {renderOrderPanel(true)}
          </motion.div>
        )}
      </AnimatePresence>

      {cartQuantity > 0 && !showMobileCheckout && (
        <div className="fixed bottom-[76px] left-3 right-3 z-[70] xl:hidden">
          <button type="button" onClick={() => setShowMobileCheckout(true)} className="flex min-h-[54px] w-full items-center justify-between rounded-[14px] bg-[#17231c] px-4 text-white shadow-[0_16px_40px_rgba(23,35,28,.24)]">
            <span className="flex items-center gap-2"><ShoppingCart className="h-4 w-4" /><span className="text-[10px] font-black">{cartQuantity} item · Lihat order</span></span><span className="text-[12px] font-black">{formatPrice(total)}</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {selectedProductForAddon && (
          <div className="fixed inset-0 z-[220] flex items-end justify-center sm:items-center sm:p-4">
            <motion.button type="button" aria-label="Tutup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedProductForAddon(null)} className="absolute inset-0 bg-[#17231c]/70 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, y: 24, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: .985 }} className="relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:rounded-[20px]">
              <header className="flex items-start justify-between gap-4 border-b border-[#17231c]/[0.07] px-5 py-4">
                <div><p className="text-[8px] font-black uppercase tracking-[.12em] text-[#405047]/45">Customize Item</p><h3 className="mt-1 text-[20px] font-black tracking-[-.04em]">{selectedProductForAddon.name}</h3><p className="mt-1 text-[10px] font-black text-[#405047]">{formatPrice(calculateItemPrice(String(selectedProductForAddon.id), tempAddons))}</p></div>
                <button type="button" onClick={() => setSelectedProductForAddon(null)} className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#eef0ed]"><X className="h-4 w-4" /></button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                <div className="space-y-5">
                  {(selectedProductForAddon.categorizedAddons || []).map((category: any) => {
                    const assigned = (category.addons || []).filter((addon: any) => selectedProductForAddon.addonGroups?.includes(Number(addon.id)));
                    if (!assigned.length) return null;
                    return <div key={category.id ?? category.name}><p className="mb-2 text-[9px] font-black uppercase tracking-[.1em] text-[#17231c]/40">{category.name}</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{assigned.map((addon: any) => { const selected = tempAddons.includes(Number(addon.id)); return <button key={addon.id} type="button" onClick={() => toggleTempAddon(Number(addon.id))} className={`flex min-h-[46px] items-center justify-between gap-3 rounded-[11px] border px-3 text-left ${selected ? 'border-[#17231c] bg-[#17231c] text-white' : 'border-[#17231c]/[0.08] bg-white'}`}><span className="flex items-center gap-2">{selected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-[#405047]/30" />}<span className="text-[10px] font-black">{addon.name}</span></span>{Number(addon.price) > 0 && <span className={`text-[8px] font-black ${selected ? 'text-white/60' : 'text-[#405047]/55'}`}>+{formatPrice(Number(addon.price))}</span>}</button>; })}</div></div>;
                  })}
                </div>
                <label className="mt-5 block"><span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Catatan item</span><input value={tempItemNote} onChange={(event) => setTempItemNote(event.target.value)} placeholder="Contoh: tanpa es, sedikit pedas..." className="h-11 w-full rounded-[11px] border border-[#17231c]/[0.08] bg-[#fbfcfa] px-3 text-[10px] font-bold outline-none focus:border-[#405047]/35" /></label>
              </div>
              <footer className="border-t border-[#17231c]/[0.07] p-4"><button type="button" onClick={() => { addToCart(String(selectedProductForAddon.id), tempAddons, tempItemNote); setSelectedProductForAddon(null); }} className="flex min-h-[50px] w-full items-center justify-between rounded-[12px] bg-[#17231c] px-4 text-white"><span className="text-[10px] font-black">Tambahkan ke Order</span><span className="text-[11px] font-black">{formatPrice(calculateItemPrice(String(selectedProductForAddon.id), tempAddons))}</span></button></footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDraftManager && (
          <div className="fixed inset-0 z-[260] flex items-end justify-center sm:items-center sm:p-4">
            <motion.button type="button" aria-label="Tutup draft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDraftManager(false)} className="absolute inset-0 bg-[#17231c]/75 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, y: 28, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 28, scale: .985 }} className="relative z-10 flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[24px] bg-[#fbfcfa] shadow-2xl sm:rounded-[20px]">
              <header className="flex items-start justify-between gap-4 border-b border-[#17231c]/[0.08] bg-white px-5 py-4">
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[.14em] text-[#405047]/45">Hold Transactions</p>
                  <h3 className="mt-1 text-[22px] font-black tracking-[-.045em]">Draft Transaksi</h3>
                  <p className="mt-1 text-[10px] text-[#17231c]/40">Simpan beberapa transaksi dan lanjutkan kembali kapan saja.</p>
                </div>
                <button type="button" onClick={() => setShowDraftManager(false)} className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-[#eef0ed] text-[#405047]"><X className="h-4 w-4" /></button>
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {isLoadingDrafts ? (
                  <div className="flex min-h-[260px] items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-[#405047]" /></div>
                ) : drafts.length === 0 ? (
                  <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-[#edf2ed] text-[#405047]/55"><Archive className="h-6 w-6" /></span>
                    <p className="mt-4 text-[14px] font-black">Belum ada draft</p>
                    <p className="mt-1 max-w-xs text-[10px] leading-4 text-[#17231c]/38">Tambahkan item ke current order lalu pilih Simpan Draft untuk menahan transaksi.</p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {drafts.map((draft) => {
                      const payload = draft.payload || ({} as CashierDraftPayload);
                      const locationLabel = payload.orderType === 'takeaway'
                        ? 'Takeaway'
                        : payload.tableDisplay
                          ? `Meja ${payload.tableDisplay} · ${Math.max(1, Number(payload.totalPerson || 1))} orang`
                          : `Dine In · ${Math.max(1, Number(payload.totalPerson || 1))} orang`;
                      const isActive = draft.id === activeDraftId;
                      return (
                        <article key={draft.id} className={`rounded-[16px] border p-4 ${isActive ? 'border-amber-300 bg-amber-50/70' : 'border-[#17231c]/[0.08] bg-white'}`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="truncate text-[13px] font-black">{draft.title}</h4>
                                {isActive && <span className="rounded-full bg-amber-100 px-2 py-1 text-[7px] font-black uppercase tracking-[.08em] text-amber-700">Sedang dibuka</span>}
                              </div>
                              <p className="mt-1 text-[8px] font-black uppercase tracking-[.08em] text-[#405047]/40">{draft.draftCode}</p>
                            </div>
                            <span className="rounded-[9px] bg-[#edf2ed] px-2 py-1 text-[8px] font-black text-[#405047]">{draft.itemCount} item</span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-2">
                            <div className="rounded-[11px] bg-[#f4f6f2] p-2.5"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Customer</p><p className="mt-1 truncate text-[9px] font-black">{payload.customerName || 'Tamu Kasir'}</p></div>
                            <div className="rounded-[11px] bg-[#f4f6f2] p-2.5"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Order</p><p className="mt-1 truncate text-[9px] font-black">{locationLabel}</p></div>
                          </div>

                          <div className="mt-3 flex items-end justify-between gap-3">
                            <div>
                              <p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Subtotal</p>
                              <p className="mt-1 text-[15px] font-black tracking-[-.03em]">{formatPrice(draft.subtotal)}</p>
                              <p className="mt-1 flex items-center gap-1 text-[8px] text-[#17231c]/35"><Clock3 className="h-3 w-3" />{formatDraftTime(draft.updatedAt)}</p>
                            </div>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => { if (window.confirm(`Hapus draft “${draft.title}”?`)) void deleteDraft(draft.id); }} className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-red-100 bg-red-50 text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
                              <button type="button" onClick={() => void openDraft(draft)} className="flex h-9 items-center gap-2 rounded-[10px] bg-[#17231c] px-3.5 text-[9px] font-black text-white"><Play className="h-3.5 w-3.5" />Lanjutkan</button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <footer className="flex items-center justify-between gap-3 border-t border-[#17231c]/[0.08] bg-white px-4 py-3 sm:px-5">
                <p className="text-[8px] font-bold text-[#17231c]/35">Draft tidak masuk laporan penjualan atau dapur sebelum checkout.</p>
                <button type="button" disabled={cart.length === 0} onClick={() => { setShowDraftManager(false); openSaveDraftModal(); }} className="flex h-10 shrink-0 items-center gap-2 rounded-[10px] bg-[#edf2ed] px-3.5 text-[9px] font-black text-[#405047] disabled:opacity-35"><Save className="h-3.5 w-3.5" />Simpan Current Order</button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSaveDraft && (
          <div className="fixed inset-0 z-[280] flex items-end justify-center sm:items-center sm:p-4">
            <motion.button type="button" aria-label="Tutup simpan draft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !isSavingDraft && setShowSaveDraft(false)} className="absolute inset-0 bg-[#17231c]/75 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, y: 28, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 28, scale: .985 }} className="relative z-10 w-full max-w-md overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:rounded-[20px]">
              <header className="flex items-start justify-between gap-4 border-b border-[#17231c]/[0.08] px-5 py-4">
                <div><p className="text-[8px] font-black uppercase tracking-[.14em] text-[#405047]/45">Hold Order</p><h3 className="mt-1 text-[20px] font-black tracking-[-.04em]">{activeDraftId ? 'Perbarui Draft' : 'Simpan Sebagai Draft'}</h3></div>
                <button type="button" disabled={isSavingDraft} onClick={() => setShowSaveDraft(false)} className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#eef0ed] text-[#405047] disabled:opacity-40"><X className="h-4 w-4" /></button>
              </header>
              <div className="p-5">
                <label className="block">
                  <span className="mb-1.5 block text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/40">Nama Draft</span>
                  <input autoFocus value={draftTitleInput} onChange={(event) => setDraftTitleInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && draftTitleInput.trim()) void saveCurrentDraft(); }} maxLength={100} placeholder="Contoh: Meja 7 / Budi / Takeaway" className="h-12 w-full rounded-[12px] border border-[#17231c]/[0.1] bg-[#fbfcfa] px-3.5 text-[11px] font-black outline-none focus:border-[#405047]/40" />
                </label>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-[11px] bg-[#f4f6f2] p-3"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Item</p><p className="mt-1 text-[12px] font-black">{cartQuantity}</p></div>
                  <div className="rounded-[11px] bg-[#f4f6f2] p-3"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Order</p><p className="mt-1 truncate text-[10px] font-black">{orderType === 'takeaway' ? 'Takeaway' : tableDisplay ? `Meja ${tableDisplay} · ${totalPerson} orang` : `Dine In · ${totalPerson} orang`}</p></div>
                  <div className="rounded-[11px] bg-[#f4f6f2] p-3"><p className="text-[7px] font-black uppercase tracking-[.1em] text-[#405047]/40">Subtotal</p><p className="mt-1 truncate text-[10px] font-black">{formatPrice(subtotal)}</p></div>
                </div>
                <p className="mt-4 text-[9px] leading-4 text-[#17231c]/40">Setelah disimpan, current order dikosongkan dan kasir bisa langsung membuat transaksi berikutnya.</p>
              </div>
              <footer className="flex gap-2 border-t border-[#17231c]/[0.08] p-4">
                <button type="button" disabled={isSavingDraft} onClick={() => setShowSaveDraft(false)} className="h-11 flex-1 rounded-[11px] border border-[#17231c]/[0.09] bg-white text-[9px] font-black text-[#405047] disabled:opacity-40">Batal</button>
                <button type="button" disabled={isSavingDraft || !draftTitleInput.trim()} onClick={() => void saveCurrentDraft()} className="flex h-11 flex-[1.4] items-center justify-center gap-2 rounded-[11px] bg-[#17231c] text-[9px] font-black text-white disabled:opacity-35">{isSavingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}{isSavingDraft ? 'Menyimpan...' : activeDraftId ? 'Update & Order Baru' : 'Simpan & Order Baru'}</button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {qrisData && (
          <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center sm:p-4">
            <motion.button type="button" aria-label="Tutup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => void closeQrisModal()} className="absolute inset-0 bg-[#17231c]/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, y: 24, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: .985 }} className="relative z-10 w-full max-w-sm overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:rounded-[20px]">
              <header className="bg-[#17231c] p-5 text-center text-white"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-[12px] bg-white text-[#17231c]"><QrCode className="h-5 w-5" /></span><p className="mt-3 text-[8px] font-black uppercase tracking-[.14em] text-white/40">QRIS Payment</p><h3 className="mt-1 text-[18px] font-black">Scan untuk membayar</h3><p className="mt-1 text-[8px] font-bold text-white/35">#{qrisData.orderCode}</p></header>
              <div className="p-6 text-center"><div className="mx-auto flex h-60 w-60 items-center justify-center rounded-[18px] border border-[#17231c]/[0.08] bg-white p-4"><img src={qrisData.qrUrl} alt="QRIS Payment" className="h-full w-full object-contain" referrerPolicy="no-referrer" /></div><p className="mt-4 text-[8px] font-black uppercase tracking-[.1em] text-[#17231c]/35">Total pembayaran</p><p className="mt-1 text-[28px] font-black tracking-[-.05em]">{formatPrice(total)}</p><div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-2 text-[8px] font-black text-amber-700"><Loader2 className="h-3.5 w-3.5 animate-spin" />Menunggu pembayaran</div></div>
              <footer className="border-t border-[#17231c]/[0.07] p-4"><button type="button" onClick={() => void closeQrisModal()} className="h-12 w-full rounded-[12px] bg-[#17231c] text-[10px] font-black text-white">Tutup & kembali ke antrean</button></footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ReceiptLine({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className="flex items-center justify-between gap-4 text-[9px]"><span className="font-bold text-[#17231c]/42">{label}</span><span className={`font-black ${accent ? 'text-emerald-700' : 'text-[#17231c]/75'}`}>{value}</span></div>;
}
