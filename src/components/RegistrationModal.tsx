import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  X,
  ShieldCheck,
  Upload,
  UserCheck,
  AlertCircle,
  Camera,
  CheckCircle2,
  Copy,
  Check,
  CreditCard,
  QrCode,
  Sparkles,
  Lock,
} from 'lucide-react';
import { PlanService, User, AvatarFrameType } from '../types';
import { AvatarCropper } from './AvatarCropper';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { api, normalizePhone, isValidTenDigitPhone } from '../services/api';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  services: PlanService[];
  preSelectedPlanId?: string;
  preFilledSponsorId?: string;
  onRegisterSuccess: (newUser: User) => void;
  upiId: string;
  upiName: string;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  onClose,
  services,
  preSelectedPlanId,
  preFilledSponsorId,
  onRegisterSuccess,
  upiId,
  upiName,
}) => {
  // Form fields
  const [sponsorId, setSponsorId] = useState<string>(preFilledSponsorId || 'EMO10ADMIN01');
  const [sponsorVerifiedName, setSponsorVerifiedName] = useState<string>('EmoneyO Official Head Office');
  const [isVerifyingSponsor, setIsVerifyingSponsor] = useState<boolean>(false);
  const [sponsorError, setSponsorError] = useState<string>('');

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [paymentAddress, setPaymentAddress] = useState<string>('');
  const [accountHolderType, setAccountHolderType] = useState<'self' | 'parent'>('self');
  const [planId, setPlanId] = useState<string>(preSelectedPlanId || services[0]?.id || 'normal_10');
  const [securityQuestion, setSecurityQuestion] = useState<string>('पसंदीदा शहर या स्कूल का नाम');
  const [securityAnswer, setSecurityAnswer] = useState<string>('');
  
  // Profile pic & Avatar cropper
  const [profilePic, setProfilePic] = useState<string>('');
  const [showCropper, setShowCropper] = useState<boolean>(false);
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameType>('rainbow_vortex');
  const [personalQrLink, setPersonalQrLink] = useState<string>('');

  // Payment screenshot upload & UTR
  const [paymentScreenshot, setPaymentScreenshot] = useState<string>('');
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState<string>('');
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  // Secure Auto-Save Draft status
  const [draftSavedAt, setDraftSavedAt] = useState<string>('');
  const [draftRestoredNotice, setDraftRestoredNotice] = useState<boolean>(false);
  const draftLoadedRef = useRef<boolean>(false);

  // Dynamic payment QR code
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);
  const [phoneDuplicateError, setPhoneDuplicateError] = useState<string>('');
  const [emailDuplicateError, setEmailDuplicateError] = useState<string>('');
  const [isCheckingAvailability, setIsCheckingAvailability] = useState<boolean>(false);

  // Selected plan object
  const selectedPlan = services.find((s) => s.id === planId) || services[0];

  // Update plan if prop changes
  useEffect(() => {
    if (preSelectedPlanId) setPlanId(preSelectedPlanId);
  }, [preSelectedPlanId]);

  // Update sponsor if prop changes
  useEffect(() => {
    if (preFilledSponsorId) {
      setSponsorId(preFilledSponsorId);
      checkSponsor(preFilledSponsorId);
    }
  }, [preFilledSponsorId]);

  // Load Secure Auto-Saved Registration Draft when modal opens
  useEffect(() => {
    if (!isOpen || draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    const saved = api.loadSecureRegDraft();
    if (saved && (saved.name || saved.email || saved.phone || saved.paymentAddress || saved.utrNumber || saved.paymentScreenshot)) {
      if (!preFilledSponsorId && saved.sponsorId) {
        setSponsorId(saved.sponsorId);
        checkSponsor(saved.sponsorId);
      }
      if (saved.name) setName(saved.name);
      if (saved.email) setEmail(saved.email);
      if (saved.phone) setPhone(saved.phone);
      if (saved.paymentAddress) setPaymentAddress(saved.paymentAddress);
      if (saved.accountHolderType) setAccountHolderType(saved.accountHolderType);
      if (!preSelectedPlanId && saved.planId) setPlanId(saved.planId);
      if (saved.utrNumber) setUtrNumber(saved.utrNumber);
      if (saved.profilePic) setProfilePic(saved.profilePic);
      if (saved.personalQrLink) setPersonalQrLink(saved.personalQrLink);
      if (saved.avatarFrame) setAvatarFrame(saved.avatarFrame as AvatarFrameType);
      if (saved.paymentScreenshot) {
        setPaymentScreenshot(saved.paymentScreenshot);
        setScreenshotPreview(saved.paymentScreenshot);
      }
      if (saved.securityQuestion) setSecurityQuestion(saved.securityQuestion);
      setDraftSavedAt(saved.updatedAt);
      setDraftRestoredNotice(true);
    }
  }, [isOpen]);

  // Securely Auto-Save non-sensitive registration details (never stores raw password/secret answer)
  useEffect(() => {
    if (!isOpen) return;
    const hasMeaningfulData = Boolean(
      name.trim() || email.trim() || phone.trim() || paymentAddress.trim() || utrNumber.trim() || paymentScreenshot || profilePic
    );
    if (!hasMeaningfulData) return;

    const timer = setTimeout(() => {
      const { savedAt } = api.saveSecureRegDraft({
        sponsorId: sponsorId.trim().toUpperCase(),
        name,
        email,
        phone,
        paymentAddress,
        accountHolderType,
        planId,
        utrNumber,
        profilePic,
        personalQrLink,
        avatarFrame,
        paymentScreenshot,
        securityQuestion,
      });
      setDraftSavedAt(savedAt);
    }, 350);

    return () => clearTimeout(timer);
  }, [
    isOpen,
    sponsorId,
    name,
    email,
    phone,
    paymentAddress,
    accountHolderType,
    planId,
    utrNumber,
    profilePic,
    personalQrLink,
    avatarFrame,
    paymentScreenshot,
    securityQuestion,
  ]);

  // Live Cross-Device Phone & Email Uniqueness Check
  useEffect(() => {
    if (!isOpen) return;
    const cleanPhone = normalizePhone(phone);
    const cleanEmail = email.trim().toLowerCase();
    const shouldCheckPhone = isValidTenDigitPhone(cleanPhone);
    const shouldCheckEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

    if (!shouldCheckPhone) setPhoneDuplicateError('');
    if (!shouldCheckEmail) setEmailDuplicateError('');
    if (!shouldCheckPhone && !shouldCheckEmail) return;

    let cancelled = false;
    setIsCheckingAvailability(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkAvailability({
          phone: shouldCheckPhone ? cleanPhone : undefined,
          email: shouldCheckEmail ? cleanEmail : undefined,
        });
        if (cancelled) return;
        setPhoneDuplicateError(
          res.phoneExists
            ? '⚠️ यह मोबाइल नंबर पहले से रजिस्टर्ड है! एक नंबर से केवल एक ही अकाउंट बनाया जा सकता है — कृपया लॉगिन करें।'
            : ''
        );
        setEmailDuplicateError(
          res.emailExists
            ? '⚠️ यह ईमेल पहले से रजिस्टर्ड है! कृपया दूसरा ईमेल दर्ज करें या लॉगिन करें।'
            : ''
        );
      } catch {
        // fail open on transient network issue; backend also enforces on submit
      } finally {
        if (!cancelled) setIsCheckingAvailability(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, phone, email]);

  const handleClearDraft = () => {
    api.clearSecureRegDraft();
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setPaymentAddress('');
    setUtrNumber('');
    setPaymentScreenshot('');
    setScreenshotPreview('');
    setProfilePic('');
    setSecurityAnswer('');
    setDraftSavedAt('');
    setDraftRestoredNotice(false);
  };

  // Generate UPI Payment QR Code when plan changes
  useEffect(() => {
    if (!selectedPlan) return;
    const amount = selectedPlan.price;
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${amount}&cu=INR&tn=EmoneyO%20Activation%20Plan%20${amount}`;

    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 1.5,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => setPaymentQrDataUrl(url))
      .catch((err) => console.error('Error generating payment QR:', err));
  }, [selectedPlan, upiId, upiName]);

  // Check sponsor ID validity with backend
  const checkSponsor = async (idToCheck: string) => {
    const trimmed = idToCheck.trim().toUpperCase();
    if (!trimmed) {
      setSponsorVerifiedName('');
      setSponsorError('कृपया स्पॉन्सर आईडी दर्ज करें।');
      return;
    }
    setIsVerifyingSponsor(true);
    setSponsorError('');
    try {
      const data = await api.checkSponsor(trimmed);
      if (data.success && data.sponsor) {
        setSponsorVerifiedName(data.sponsor.name);
        setSponsorError('');
      } else {
        setSponsorVerifiedName('');
        setSponsorError(data.message || 'यह स्पॉन्सर आईडी मान्य नहीं है।');
      }
    } catch (err) {
      setSponsorError('स्पॉन्सर सत्यापन में समस्या आई।');
    } finally {
      setIsVerifyingSponsor(false);
    }
  };

  // Handle Payment Screenshot File Upload (Auto-compressed to fit localStorage & Firestore safely)
  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setErrorMessage('फ़ाइल का आकार 12MB से कम होना चाहिए।');
      e.target.value = '';
      return;
    }
    try {
      setErrorMessage('');
      const compressed = await readFileAsCompressedDataUrl(file, {
        maxDim: 1000,
        quality: 0.78,
        maxChars: 280000,
      });
      setPaymentScreenshot(compressed);
      setScreenshotPreview(compressed);
    } catch {
      setErrorMessage('स्क्रीनशॉट पढ़ने में समस्या आई। कृपया दूसरी इमेज चुनें।');
    }
    e.target.value = '';
  };

  const copyUpiId = () => {
    navigator.clipboard.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const submitRegistrationNow = async () => {
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const userAgent = navigator.userAgent;
      const isMobile = /Android|iPhone|iPad|iPod/i.test(userAgent);
      const isMac = /Macintosh/i.test(userAgent);
      const isWindows = /Windows/i.test(userAgent);
      const isAndroid = /Android/i.test(userAgent);
      const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
      const osName = isAndroid ? 'Android' : isIOS ? 'iOS' : isWindows ? 'Windows' : isMac ? 'macOS' : 'Linux/Other';
      const devType = isMobile ? 'mobile' : 'desktop';
      const devName = isMobile ? `${osName} Phone` : `${osName} Desktop`;

      let devId = localStorage.getItem('emo_device_id');
      if (!devId) {
        devId = `dev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        localStorage.setItem('emo_device_id', devId);
      }

      const deviceInfo = {
        deviceId: devId,
        deviceName: devName,
        deviceType: devType,
        browser: userAgent.includes('Chrome') ? 'Chrome Browser' : 'Mobile WebKit',
        os: osName,
        isCurrent: true,
      };

      const data = await api.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: normalizePhone(phone),
        password: password.trim(),
        paymentAddress: paymentAddress.trim(),
        accountHolderType,
        planId,
        sponsorId: sponsorId.trim().toUpperCase(),
        securityQuestion,
        securityAnswer: securityAnswer.trim().toLowerCase(),
        profilePic,
        personalQrLink,
        avatarFrame,
        paymentScreenshot,
        utrNumber: utrNumber.trim().toUpperCase() || undefined,
        deviceInfo,
      });

      if (data.success && data.user) {
        api.clearSecureRegDraft();
        draftLoadedRef.current = false;
        setName('');
        setEmail('');
        setPhone('');
        setPassword('');
        setPaymentAddress('');
        setUtrNumber('');
        setPaymentScreenshot('');
        setScreenshotPreview('');
        setProfilePic('');
        setSecurityAnswer('');
        setPhoneDuplicateError('');
        setEmailDuplicateError('');
        setDraftSavedAt('');
        setDraftRestoredNotice(false);
        onRegisterSuccess(data.user);
        onClose();
      } else {
        setErrorMessage(data.message || 'रजिस्ट्रेशन असफल रहा। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setErrorMessage('नेटवर्क त्रुटि: कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (sponsorError) {
      setErrorMessage('कृपया मान्य स्पॉन्सर आईडी का उपयोग करें।');
      return;
    }
    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim() || !paymentAddress.trim()) {
      setErrorMessage('कृपया सभी आवश्यक फ़ील्ड (*) ध्यानपूर्वक भरें।');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMessage('लॉगिन पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }
    if (!isValidTenDigitPhone(phone)) {
      setErrorMessage('कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (phoneDuplicateError) {
      setErrorMessage(phoneDuplicateError);
      return;
    }
    if (emailDuplicateError) {
      setErrorMessage(emailDuplicateError);
      return;
    }
    if (!securityAnswer.trim()) {
      setErrorMessage('कृपया पासवर्ड रिकवरी के लिए सुरक्षा उत्तर (पसंदीदा शहर या स्कूल का नाम) अवश्य भरें।');
      return;
    }
    if (!paymentScreenshot) {
      setErrorMessage('पेमेंट स्क्रीनशॉट अपलोड करना अनिवार्य है। बिना पेमेंट स्क्रीनशॉट रजिस्ट्रेशन स्वीकार नहीं किया जाएगा।');
      return;
    }

    await submitRegistrationNow();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full my-auto overflow-hidden flex flex-col border border-slate-200 animate-in fade-in duration-200 max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <EmoLogo variant="badge" size={40} />
            <div>
              <h2 className="font-black text-base sm:text-lg leading-tight flex items-center gap-1.5 flex-wrap">
                <EmoneyOSpan size="lg" />
                <span>रजिस्ट्रेशन एवं सर्विस एक्टिवेशन</span>
              </h2>
              <p className="text-[11px] text-blue-100 font-medium">
                सुरक्षित व आधिकारिक रजिस्ट्रेशन फॉर्म
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body - Scrollable */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Secure Auto-Save Status Pill */}
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-emerald-900 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                🔒 सुरक्षित ऑटो-सेव सक्रिय
                {draftSavedAt
                  ? ` • अंतिम सेव ${new Date(draftSavedAt).toLocaleTimeString('hi-IN')}`
                  : ' • डेटा सुरक्षित रूप से ऑटो-सेव होगा'}
              </span>
              {draftRestoredNotice && (
                <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[9px] font-black">
                  पिछला डेटा रीस्टोर हुआ
                </span>
              )}
            </div>
            {draftSavedAt && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="text-[10px] font-black text-rose-700 hover:underline px-2 py-0.5 bg-white border border-rose-200 rounded-lg"
              >
                ड्राफ्ट साफ करें
              </button>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Sponsor Details Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600" />
                SUBMIT HERE YOUR SPONSOR DETAILS *
              </label>
              <span className="text-[10px] text-slate-500 font-medium">
                (बिना स्पॉन्सर के EMO10ADMIN01 मान्य)
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                required
                value={sponsorId}
                onChange={(e) => {
                  setSponsorId(e.target.value.toUpperCase());
                  checkSponsor(e.target.value);
                }}
                placeholder="स्पॉन्सर आईडी दर्ज करें"
                className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-slate-300 text-xs sm:text-sm font-bold uppercase focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => checkSponsor(sponsorId)}
                className="px-3.5 py-2 bg-blue-100 text-blue-800 text-xs font-bold rounded-xl hover:bg-blue-200 transition-colors shrink-0"
              >
                {isVerifyingSponsor ? 'जांच रहे...' : 'वेरिफाई'}
              </button>
            </div>

            {sponsorVerifiedName && !sponsorError && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>सत्यापित स्पॉन्सर: {sponsorVerifiedName}</span>
              </div>
            )}
            {sponsorError && (
              <p className="text-xs text-rose-600 font-bold">{sponsorError}</p>
            )}
          </div>

          {/* 2. Personal Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
              व्यक्तिगत विवरण (YOUR DETAILS)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  पूरा नाम (YOUR NAME) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. Rahul Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ईमेल पता (EMAIL ADDRESS) *
                </label>
                <input
                  type="email"
                  required
                  placeholder="उदा. rahul@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:ring-2 focus:outline-hidden ${
                    emailDuplicateError
                      ? 'border-rose-500 bg-rose-50 focus:ring-rose-500'
                      : 'border-slate-300 focus:ring-blue-500'
                  }`}
                />
                {emailDuplicateError && (
                  <p className="text-[11px] font-bold text-rose-600 mt-1">{emailDuplicateError}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  मोबाइल नंबर (MOBILE NUMBER) *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="10 अंकों का मोबाइल नंबर"
                  value={phone}
                  onChange={(e) => {
                    const normalized = normalizePhone(e.target.value).replace(/\D/g, '').slice(0, 10);
                    setPhone(normalized);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:ring-2 focus:outline-hidden ${
                    phoneDuplicateError
                      ? 'border-rose-500 bg-rose-50 focus:ring-rose-500'
                      : 'border-slate-300 focus:ring-blue-500'
                  }`}
                />
                {phoneDuplicateError && (
                  <p className="text-[11px] font-bold text-rose-600 mt-1">{phoneDuplicateError}</p>
                )}
                {!phoneDuplicateError && isCheckingAvailability && phone.length === 10 && (
                  <p className="text-[10px] font-semibold text-blue-600 mt-1">नंबर जांच रहे हैं...</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  लॉगिन पासवर्ड (CREATE PASSWORD) *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="कम से कम 6 अक्षरों का पासवर्ड"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* 3. WhatsApp Style Profile Photo & 3D Frame Selection */}
          <div className="bg-blue-50/60 border border-blue-200 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-blue-900 uppercase tracking-wide flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-blue-600" />
                डिजिटल आईडी कार्ड प्रोफ़ाइल फोटो (WHATSAPP स्टाइल क्रॉप)
              </label>
              <span className="text-[10px] text-blue-700 font-bold bg-blue-100 px-2 py-0.5 rounded-md">
                ऐच्छिक (Optional)
              </span>
            </div>

            <div className="flex items-center gap-4">
              <LiveAvatarFrame
                frame={avatarFrame}
                profilePic={profilePic}
                name={name || 'New Member'}
                size="md"
                interactive={true}
                onClick={() => setShowCropper(true)}
              />

              <div className="flex-1">
                <button
                  type="button"
                  onClick={() => setShowCropper(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{profilePic ? 'फोटो पुनः क्रॉप / एडजस्ट करें' : 'फोटो अपलोड करें (WhatsApp क्रॉप)'}</span>
                </button>
                <p className="text-[11px] text-slate-500 mt-1">
                  यह फोटो और 3D फ्रेम आपके डिजिटल आईडी कार्ड व डैशबोर्ड पर लाइव प्रदर्शित होगा।
                </p>
              </div>
            </div>

            {/* 3D Live Frame Choice Carousel */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-slate-700 uppercase flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>3D लाइव प्रोफ़ाइल फ्रेम चुनें (Live Animated Frame):</span>
                </span>
                <span className="text-[10px] text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-md">
                  {ALL_AVATAR_FRAMES.find((f) => f.id === avatarFrame)?.hindiName}
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                {ALL_AVATAR_FRAMES.map((f) => {
                  const isSelected = avatarFrame === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAvatarFrame(f.id)}
                      title={f.desc}
                      className={`px-2.5 py-1.5 rounded-xl font-black text-[10px] whitespace-nowrap transition-all flex items-center gap-1 border shrink-0 ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white border-transparent shadow-md ring-2 ring-blue-400'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span>{f.icon}</span>
                      <span>{f.hindiName.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. Payment Address (Earnings Receipt Destination) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                YOUR PAYMENT ADDRESS (कमाई प्राप्त करने का पता) *
              </label>
            </div>

            {/* Parent account toggle */}
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="accType"
                  checked={accountHolderType === 'self'}
                  onChange={() => setAccountHolderType('self')}
                  className="accent-blue-600"
                />
                <span>मेरा स्वयं का UPI / खाता</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="accType"
                  checked={accountHolderType === 'parent'}
                  onChange={() => setAccountHolderType('parent')}
                  className="accent-blue-600"
                />
                <span>माता/पिता का UPI / बैंक खाता (विद्यार्थियों के लिए)</span>
              </label>
            </div>

            <input
              type="text"
              required
              placeholder="उदा. 8877490845@paytm, PHONEPE, GPAY या बैंक खाता विवरण"
              value={paymentAddress}
              onChange={(e) => setPaymentAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
            <p className="text-[11px] text-slate-500">
              {accountHolderType === 'parent'
                ? 'यदि आपके पास अपना UPI नहीं है तो माता-पिता का UPI/बैंक दर्ज कर सकते हैं।'
                : 'आपकी डाउनलाइन आय इसी पते पर भेजी जाएगी।'}
            </p>
          </div>

          {/* 5. Service Activation Plan Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>सर्विस एक्टिवेशन प्लान चुनें (CHOOSE JOINING CHARGE) *</span>
              </label>
              <span className="text-[10px] font-black text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                रेनबो थीम एक्टिवेटेड
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {services.map((s) => {
                const isSelected = planId === s.id;
                if (isSelected) {
                  return (
                    <div
                      key={s.id}
                      onClick={() => setPlanId(s.id)}
                      className="relative p-[2.5px] rounded-2xl rainbow-border shadow-xl shadow-pink-500/25 scale-[1.02] transition-all cursor-pointer"
                    >
                      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-[13.5px] p-2.5 h-full flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-cyan-400 text-slate-950 flex items-center gap-0.5 shadow-xs">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                              सक्रिय (Active)
                            </span>
                            <span className="text-[9px] font-extrabold text-amber-300 uppercase">
                              {s.category === 'normal' ? 'Normal' : 'Fast 3-Lvl'}
                            </span>
                          </div>
                          <p className="text-xs font-black text-white leading-snug line-clamp-1">
                            {s.title}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-baseline justify-between border-t border-white/15 pt-1.5">
                          <span className="text-lg font-black rainbow-text">₹{s.price}</span>
                          {s.perDownline ? (
                            <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.5 rounded-md border border-emerald-500/40">
                              +₹{s.perDownline}/DL
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-cyan-300">3-लेवल इनकम</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={s.id}
                    onClick={() => setPlanId(s.id)}
                    className="p-2.5 rounded-2xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition-all flex flex-col justify-between hover:shadow-xs active:scale-98"
                  >
                    <div>
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase">
                        {s.category === 'normal' ? 'Normal' : 'Fast 3-Lvl'}
                      </span>
                      <p className="text-xs font-black text-slate-800 leading-snug line-clamp-1">
                        {s.title}
                      </p>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between border-t border-slate-100 pt-1.5">
                      <span className="text-base font-black text-slate-900">₹{s.price}</span>
                      {s.perDownline && (
                        <span className="text-[10px] font-bold text-emerald-600">
                          +₹{s.perDownline}/DL
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6. Scan & Pay Selected Amount (Live UPI QR Code) */}
          <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-3xl p-4 sm:p-5 border border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-amber-300" />
                SCAN & PAY HERE YOUR SERVICE CHARGE
              </span>
              <span className="text-xs font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full">
                राशि: ₹{selectedPlan?.price}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/5 p-3 rounded-2xl border border-white/10">
              {paymentQrDataUrl && (
                <div className="bg-white p-2 rounded-2xl shrink-0 shadow-lg">
                  <img
                    src={paymentQrDataUrl}
                    alt="Payment QR"
                    className="w-32 h-32 sm:w-36 sm:h-36 object-contain"
                  />
                  <p className="text-[10px] text-slate-800 font-extrabold text-center mt-1">
                    GPay / PhonePe / Paytm
                  </p>
                </div>
              )}

              <div className="flex-1 text-left space-y-1.5 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase">UPI आईडी:</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono font-bold text-amber-300 text-xs sm:text-sm">
                      {upiId}
                    </span>
                    <button
                      type="button"
                      onClick={copyUpiId}
                      className="p-1 rounded bg-white/10 hover:bg-white/20 text-white"
                      title="UPI आईडी कॉपी करें"
                    >
                      {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase">प्राप्तकर्ता (Payee Name):</span>
                  <p className="font-bold text-white text-xs">{upiName}</p>
                </div>

                <div className="pt-1 text-[11px] text-amber-200 leading-tight">
                  ⚡ किसी भी UPI ऐप (PhonePe, Google Pay, Paytm, Bhim) से इस QR पर स्कैन करके ₹{selectedPlan?.price} का भुगतान करें और स्क्रीनशॉट नीचे अपलोड करें।
                </div>
              </div>
            </div>

            {/* 7. Upload Payment Screenshot */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-extrabold text-amber-300 uppercase tracking-wide">
                UPLOAD ACTIVATION CHARGE PAYMENT SCREENSHOT *
              </label>

              <div
                onClick={() => screenshotInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-3 text-center cursor-pointer transition-all ${
                  paymentScreenshot
                    ? 'border-emerald-400 bg-emerald-950/30'
                    : 'border-slate-500 hover:border-amber-400 bg-white/5'
                }`}
              >
                {screenshotPreview ? (
                  <div className="flex items-center justify-center gap-3">
                    <img
                      src={screenshotPreview}
                      alt="Payment Screenshot Preview"
                      className="h-16 w-16 object-cover rounded-xl border border-white/20"
                    />
                    <div className="text-left">
                      <p className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        स्क्रीनशॉट अपलोड हो गया!
                      </p>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        दूसरा स्क्रीनशॉट चुनने के लिए क्लिक करें
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-2">
                    <Upload className="w-6 h-6 text-amber-300 mb-1" />
                    <p className="text-xs font-bold text-white">
                      भुगतान का स्क्रीनशॉट यहाँ अपलोड करें
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      JPG, PNG (अधिकतम 12MB) - एडमिन वेरिफिकेशन हेतु अनिवार्य
                    </p>
                  </div>
                )}
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScreenshotChange}
                />
              </div>

              {/* Optional UTR / Transaction Reference ID */}
              <div className="pt-1">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  UTR / ट्रांजैक्शन आईडी (यदि भुगतान कर दिया हो तो दर्ज करें — वैकल्पिक):
                </label>
                <input
                  type="text"
                  placeholder="उदा. 412589632145 (12-अंकीय UPI UTR नंबर)"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/25 text-white placeholder:text-slate-400 font-mono text-xs font-bold focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>
          </div>

          {/* 8. Security Question for Password & ID Recovery */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-amber-600" />
              <label className="text-xs font-extrabold text-amber-900 uppercase tracking-wide">
                सुरक्षा प्रश्न (आईडी व पासवर्ड रिकवरी के लिए) *
              </label>
            </div>
            <p className="text-[11px] text-amber-800">
              यदि आप कभी अपना पासवर्ड या मेंबर आईडी भूल जाएं, तो इस सुरक्षा उत्तर से तुरंत रिकवर कर सकेंगे:
            </p>
            <div>
              <span className="text-[11px] font-bold text-slate-600">प्रश्न: पसंदीदा शहर या स्कूल का नाम?</span>
              <input
                type="text"
                required
                placeholder="उदा. Patna, Delhi, DAV Public School..."
                value={securityAnswer}
                onChange={(e) => setSecurityAnswer(e.target.value)}
                className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || Boolean(phoneDuplicateError) || Boolean(emailDuplicateError)}
            className="w-full py-3.5 px-6 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 shadow-xl shadow-blue-500/25 active:scale-98 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span>रजिस्ट्रेशन एवं स्क्रीनशॉट सबमिट हो रहा है...</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>SUBMIT YOUR REGISTRATION FORM NOW</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Avatar Cropper Modal Overlay */}
      {showCropper && (
        <AvatarCropper
          initialImage={profilePic}
          onCropComplete={(dataUrl) => {
            setProfilePic(dataUrl);
            setShowCropper(false);
          }}
          onCancel={() => setShowCropper(false)}
        />
      )}
    </div>
  );
};
