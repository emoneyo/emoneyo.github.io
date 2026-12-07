import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Eye,
  EyeOff,
  FileCheck2,
  ArrowRight,
  CloudCheck,
  CloudOff,
  Share2,
} from 'lucide-react';
import { PlanService, User, AvatarFrameType } from '../types';
import { AvatarCropper } from './AvatarCropper';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import {
  api,
  normalizePhone,
  isValidTenDigitPhone,
  encodeSingleUserSyncCode,
} from '../services/api';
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

interface SubmittedReceiptState {
  user: User;
  responseId: string;
  deliveryStatus: 'server_synced' | 'local_queued';
  submittedAt: string;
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
  const [showPassword, setShowPassword] = useState<boolean>(false);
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

  // Post-submit Google-Form-style confirmation receipt
  const [submittedReceipt, setSubmittedReceipt] = useState<SubmittedReceiptState | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState<boolean>(false);
  const [copiedSyncCode, setCopiedSyncCode] = useState<boolean>(false);
  const [copiedMemberId, setCopiedMemberId] = useState<boolean>(false);

  // Selected plan object
  const selectedPlan = services.find((s) => s.id === planId) || services[0];

  // Live 4-section completion calculation
  const sectionProgress = useMemo(() => {
    const s1 = Boolean(sponsorId.trim() && !sponsorError);
    const s2 = Boolean(
      name.trim() &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
        isValidTenDigitPhone(phone) &&
        password.trim().length >= 6 &&
        !phoneDuplicateError &&
        !emailDuplicateError
    );
    const s3 = Boolean(paymentAddress.trim() && selectedPlan && paymentScreenshot);
    const s4 = Boolean(securityAnswer.trim());

    const doneCount = [s1, s2, s3, s4].filter(Boolean).length;
    return {
      s1,
      s2,
      s3,
      s4,
      doneCount,
      percent: Math.round((doneCount / 4) * 100),
    };
  }, [
    sponsorId,
    sponsorError,
    name,
    email,
    phone,
    password,
    phoneDuplicateError,
    emailDuplicateError,
    paymentAddress,
    selectedPlan,
    paymentScreenshot,
    securityAnswer,
  ]);

  // Update plan if prop changes
  useEffect(() => {
    if (preSelectedPlanId) setPlanId(preSelectedPlanId);
  }, [preSelectedPlanId]);

  // Update sponsor if prop changes
  useEffect(() => {
    if (preFilledSponsorId) {
      setSponsorId(preFilledSponsorId);
      void checkSponsor(preFilledSponsorId);
    }
  }, [preFilledSponsorId]);

  // Load Secure Auto-Saved Registration Draft when modal opens
  useEffect(() => {
    if (!isOpen || draftLoadedRef.current || submittedReceipt) return;
    draftLoadedRef.current = true;
    const saved = api.loadSecureRegDraft();
    if (
      saved &&
      (saved.name ||
        saved.email ||
        saved.phone ||
        saved.paymentAddress ||
        saved.utrNumber ||
        saved.paymentScreenshot)
    ) {
      if (!preFilledSponsorId && saved.sponsorId) {
        setSponsorId(saved.sponsorId);
        void checkSponsor(saved.sponsorId);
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
  }, [isOpen, submittedReceipt]);

  // Securely Auto-Save non-sensitive registration details (never stores raw password/secret answer)
  useEffect(() => {
    if (!isOpen || submittedReceipt) return;
    const hasMeaningfulData = Boolean(
      name.trim() ||
        email.trim() ||
        phone.trim() ||
        paymentAddress.trim() ||
        utrNumber.trim() ||
        paymentScreenshot ||
        profilePic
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
    submittedReceipt,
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
    if (!isOpen || submittedReceipt) return;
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
            ? 'यह मोबाइल नंबर पहले से रजिस्टर्ड है। एक नंबर से केवल एक ही अकाउंट मान्य है — कृपया लॉगिन करें।'
            : ''
        );
        setEmailDuplicateError(
          res.emailExists
            ? 'यह ईमेल पहले से रजिस्टर्ड है। कृपया दूसरा ईमेल दर्ज करें या लॉगिन करें।'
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
  }, [isOpen, submittedReceipt, phone, email]);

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
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      upiName
    )}&am=${amount}&cu=INR&tn=EmoneyO%20Activation%20Plan%20${amount}`;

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
    } catch {
      setSponsorError('स्पॉन्सर सत्यापन में समस्या आई।');
    } finally {
      setIsVerifyingSponsor(false);
    }
  };

  // Handle Payment Screenshot File Upload (Auto-compressed, 12MB cap)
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

  const copyTextSafely = async (text: string, onDone: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onDone();
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const copyUpiId = () => {
    void copyTextSafely(upiId, () => {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    });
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
      const osName = isAndroid
        ? 'Android'
        : isIOS
        ? 'iOS'
        : isWindows
        ? 'Windows'
        : isMac
        ? 'macOS'
        : 'Linux/Other';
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

        const receiptRespId =
          data.responseId || data.user.responseId || `RES-${Date.now().toString().slice(-8)}`;
        const deliveryStatus: 'server_synced' | 'local_queued' =
          data.deliveryStatus === 'server_synced' || !data.fromLocalFallback
            ? 'server_synced'
            : 'local_queued';

        setSubmittedReceipt({
          user: data.user,
          responseId: receiptRespId,
          deliveryStatus,
          submittedAt: data.user.registrationDate || new Date().toISOString(),
        });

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
      setErrorMessage(
        'कृपया पासवर्ड रिकवरी के लिए सुरक्षा उत्तर (पसंदीदा शहर या स्कूल का नाम) अवश्य भरें।'
      );
      return;
    }
    if (!paymentScreenshot) {
      setErrorMessage(
        'पेमेंट स्क्रीनशॉट अपलोड करना अनिवार्य है। बिना पेमेंट स्क्रीनशॉट रजिस्ट्रेशन स्वीकार नहीं किया जाएगा।'
      );
      return;
    }

    await submitRegistrationNow();
  };

  const handleFinishReceipt = () => {
    if (!submittedReceipt) {
      onClose();
      return;
    }
    const createdUser = submittedReceipt.user;
    setSubmittedReceipt(null);
    onRegisterSuccess(createdUser);
    onClose();
  };

  const handleCopyFullReceipt = () => {
    if (!submittedReceipt) return;
    const { user, responseId, submittedAt, deliveryStatus } = submittedReceipt;
    const lines = [
      'EmoneyO Registration Response Receipt',
      `Response ID: ${responseId}`,
      `Member ID: ${user.memberId}`,
      `Name: ${user.name}`,
      `Phone: ${user.phone}`,
      `Email: ${user.email}`,
      `Sponsor: ${user.sponsorId} (${user.sponsorName})`,
      `Plan: ${user.planName} — ₹${user.planAmount}`,
      `UTR: ${user.utrNumber || 'Screenshot Attached'}`,
      `Submitted: ${new Date(submittedAt).toLocaleString('hi-IN')}`,
      `Sync: ${deliveryStatus === 'server_synced' ? 'Live Server Synced & Admin Alerted' : 'Local Saved (Sync Code Ready)'}`,
    ];
    void copyTextSafely(lines.join('\n'), () => {
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2500);
    });
  };

  const handleCopySyncCode = () => {
    if (!submittedReceipt) return;
    const code = encodeSingleUserSyncCode(submittedReceipt.user);
    void copyTextSafely(code, () => {
      setCopiedSyncCode(true);
      setTimeout(() => setCopiedSyncCode(false), 2500);
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-slate-50 rounded-none sm:rounded-2xl shadow-2xl max-w-xl w-full h-[100dvh] sm:h-auto sm:my-auto overflow-hidden flex flex-col border-0 sm:border border-slate-200 border-t-4 border-t-blue-600 animate-in fade-in duration-200 sm:max-h-[92dvh]">
        {/* Crisp Google-Form-Style Header */}
        <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-4 border-b border-slate-200 flex items-start justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <EmoLogo variant="badge" size={40} />
            <div className="min-w-0">
              <h2 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight flex items-center gap-1.5 flex-wrap">
                <EmoneyOSpan size="lg" />
                <span>{submittedReceipt ? 'रिस्पॉन्स रसीद' : 'आधिकारिक रजिस्ट्रेशन फॉर्म'}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {submittedReceipt
                  ? 'आपका फ़ॉर्म रिस्पॉन्स स्थायी रूप से दर्ज हो चुका है'
                  : 'सबमिट करते ही विवरण स्थायी रूप से सेव होगा और एडमिन को तुरंत अलर्ट मिलेगा'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={submittedReceipt ? handleFinishReceipt : onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            title="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ==================== POST-SUBMIT GOOGLE-FORM RESPONSE RECEIPT ==================== */}
        {submittedReceipt ? (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900">
                    आपका रिस्पॉन्स स्थायी रूप से दर्ज हो गया है
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    दर्ज समय: {new Date(submittedReceipt.submittedAt).toLocaleString('hi-IN')}
                  </p>
                </div>
              </div>

              {/* Delivery status banner */}
              {submittedReceipt.deliveryStatus === 'server_synced' ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-emerald-900 text-xs">
                  <CloudCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">लाइव सर्वर में सेव व एडमिन को तुरंत अलर्ट भेजा गया</p>
                    <p className="text-emerald-800/90 mt-0.5">
                      अब आप अपने Member ID, मोबाइल नंबर या ईमेल से किसी भी डिवाइस पर लॉगिन कर सकते हैं।
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5 text-amber-950 text-xs">
                  <div className="flex items-start gap-2.5">
                    <CloudOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">इस डिवाइस में सेव — लाइव सर्वर अभी कनेक्ट नहीं है</p>
                      <p className="text-amber-900/90 mt-0.5">
                        एडमिन को तुरंत अपना विवरण व पेमेंट स्क्रीनशॉट भेजने के लिए नीचे से Sync Code कॉपी करें और WhatsApp/Telegram पर भेजें।
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySyncCode}
                    className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {copiedSyncCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Sync Code कॉपी हो गया — अब एडमिन को भेजें</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>1-Click Copy Sync Code (एडमिन को भेजें)</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Key IDs & Summary Table */}
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/80">
                  <span className="text-slate-500 font-semibold">Response ID</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {submittedReceipt.responseId}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Member ID (लॉगिन आईडी)</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-extrabold text-sm text-blue-700 tabular-nums">
                      {submittedReceipt.user.memberId}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void copyTextSafely(submittedReceipt.user.memberId, () => {
                          setCopiedMemberId(true);
                          setTimeout(() => setCopiedMemberId(false), 1800);
                        })
                      }
                      className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                      title="Member ID कॉपी करें"
                    >
                      {copiedMemberId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">नाम · मोबाइल</span>
                  <span className="font-semibold text-slate-900 text-right tabular-nums">
                    {submittedReceipt.user.name} · {submittedReceipt.user.phone}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">ईमेल</span>
                  <span className="font-medium text-slate-800 truncate max-w-[230px]">
                    {submittedReceipt.user.email}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">स्पॉन्सर</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {submittedReceipt.user.sponsorId}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">प्लान व राशि</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {submittedReceipt.user.planName} · ₹{submittedReceipt.user.planAmount}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">पेमेंट प्रूफ / UTR</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {submittedReceipt.user.utrNumber
                      ? `${submittedReceipt.user.utrNumber} · स्क्रीनशॉट संलग्न`
                      : 'स्क्रीनशॉट संलग्न'}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyFullReceipt}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedReceipt ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>रसीद कॉपी हुई</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>रसीद कॉपी करें</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleFinishReceipt}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>डैशबोर्ड व 3D आईडी कार्ड खोलें</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* 4-Section Completion Progress Strip */}
            <div className="bg-white px-5 py-2.5 border-b border-slate-200 shrink-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 font-semibold overflow-x-auto">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className={sectionProgress.s1 ? 'text-emerald-700 font-bold' : 'text-slate-700'}>
                    {sectionProgress.s1 ? '✓' : '1.'} स्पॉन्सर
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className={sectionProgress.s2 ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                    {sectionProgress.s2 ? '✓' : '2.'} विवरण
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className={sectionProgress.s3 ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                    {sectionProgress.s3 ? '✓' : '3.'} प्लान व भुगतान
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className={sectionProgress.s4 ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                    {sectionProgress.s4 ? '✓' : '4.'} सुरक्षा
                  </span>
                </div>
                <span className="font-mono font-bold text-blue-700 tabular-nums shrink-0">
                  {sectionProgress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                  style={{ width: `${sectionProgress.percent}%` }}
                />
              </div>
            </div>

            {/* Form Body - Scrollable */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
              {/* Quiet Non-Pill Auto-Save Status Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="tabular-nums">
                    ऑटो-सेव सक्रिय
                    {draftSavedAt
                      ? ` · अंतिम सेव ${new Date(draftSavedAt).toLocaleTimeString('hi-IN')}`
                      : ' · आपका डेटा स्वतः सुरक्षित रहता है'}
                    {draftRestoredNotice ? ' · पिछला ड्राफ्ट रीस्टोर हुआ' : ''}
                  </span>
                </div>
                {draftSavedAt && (
                  <button
                    type="button"
                    onClick={handleClearDraft}
                    className="text-[11px] font-bold text-rose-600 hover:underline whitespace-nowrap shrink-0"
                  >
                    ड्राफ्ट साफ करें
                  </button>
                )}
              </div>

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Section 1: Sponsor Details */}
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-blue-600" />
                    <span>1. स्पॉन्सर विवरण (Sponsor ID) *</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    बिना स्पॉन्सर: <span className="font-mono font-semibold">EMO10ADMIN01</span>
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={sponsorId}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setSponsorId(val);
                      void checkSponsor(val);
                    }}
                    placeholder="स्पॉन्सर आईडी दर्ज करें"
                    className="w-full px-3.5 py-2 bg-white rounded-lg border border-slate-300 font-mono text-xs sm:text-sm font-bold uppercase focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => void checkSponsor(sponsorId)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {isVerifyingSponsor ? 'जांच रहे...' : 'वेरिफाई'}
                  </button>
                </div>

                {sponsorVerifiedName && !sponsorError && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>सत्यापित स्पॉन्सर: {sponsorVerifiedName}</span>
                  </p>
                )}
                {sponsorError && (
                  <p className="text-xs text-rose-600 font-semibold">{sponsorError}</p>
                )}
              </section>

              {/* Section 2: Personal Information + Optional Avatar */}
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
                <h3 className="text-xs font-bold text-slate-900">
                  2. व्यक्तिगत विवरण एवं लॉगिन पासवर्ड *
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      पूरा नाम (Full Name) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="उदा. Rahul Kumar"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ईमेल पता (Email) *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="उदा. rahul@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium focus:ring-2 focus:outline-hidden ${
                        emailDuplicateError
                          ? 'border-rose-500 bg-rose-50 focus:ring-rose-500'
                          : 'border-slate-300 focus:ring-blue-500 focus:border-blue-500'
                      }`}
                    />
                    {emailDuplicateError && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">
                        {emailDuplicateError}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      मोबाइल नंबर (10 अंक) *
                    </label>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      placeholder="10 अंकों का मोबाइल नंबर"
                      value={phone}
                      onChange={(e) => {
                        const normalized = normalizePhone(e.target.value)
                          .replace(/\D/g, '')
                          .slice(0, 10);
                        setPhone(normalized);
                      }}
                      className={`w-full px-3 py-2 rounded-lg border font-mono tabular-nums text-xs sm:text-sm font-semibold focus:ring-2 focus:outline-hidden ${
                        phoneDuplicateError
                          ? 'border-rose-500 bg-rose-50 focus:ring-rose-500'
                          : 'border-slate-300 focus:ring-blue-500 focus:border-blue-500'
                      }`}
                    />
                    {phoneDuplicateError && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">
                        {phoneDuplicateError}
                      </p>
                    )}
                    {!phoneDuplicateError && isCheckingAvailability && phone.length === 10 && (
                      <p className="text-[11px] text-blue-600 mt-1">नंबर उपलब्धता जांच रहे हैं...</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      लॉगिन पासवर्ड (न्यूनतम 6 अक्षर) *
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="नया पासवर्ड बनाएं"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        title={showPassword ? 'छुपाएं' : 'दिखाएं'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Profile Photo & 3D Frame (flat divider inside section 2, no nested card box) */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-blue-600" />
                      <span>डिजिटल आईडी कार्ड फोटो व 3D फ्रेम</span>
                    </span>
                    <span className="text-[11px] text-slate-400">ऐच्छिक (Optional)</span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <LiveAvatarFrame
                      frame={avatarFrame}
                      profilePic={profilePic}
                      name={name || 'New Member'}
                      size="md"
                      interactive={true}
                      onClick={() => setShowCropper(true)}
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => setShowCropper(true)}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{profilePic ? 'फोटो पुनः क्रॉप करें' : 'फोटो अपलोड करें'}</span>
                      </button>
                      <p className="text-[11px] text-slate-500 mt-1">
                        चयनित फ्रेम:{' '}
                        <span className="font-semibold text-slate-700">
                          {ALL_AVATAR_FRAMES.find((f) => f.id === avatarFrame)?.hindiName}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {ALL_AVATAR_FRAMES.map((f) => {
                      const isSelected = avatarFrame === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setAvatarFrame(f.id)}
                          title={f.desc}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition-colors flex items-center gap-1 border shrink-0 ${
                            isSelected
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <span>{f.icon}</span>
                          <span>{f.hindiName.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Section 3: Payout Address, Plan & UPI Payment Proof */}
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    <span>3. कमाई प्राप्त करने का UPI / बैंक पता *</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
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
                      <span>माता/पिता का UPI / बैंक खाता</span>
                    </label>
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="उदा. 8877490845@paytm, PhonePe, GPay या बैंक विवरण"
                    value={paymentAddress}
                    onChange={(e) => setPaymentAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                {/* Plan Grid */}
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>सर्विस एक्टिवेशन प्लान चुनें *</span>
                    </label>
                    {selectedPlan && (
                      <span className="text-xs font-mono font-bold text-blue-700 tabular-nums">
                        चयनित: ₹{selectedPlan.price}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {services.map((s) => {
                      const isSelected = planId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setPlanId(s.id)}
                          className={`text-left p-2.5 rounded-xl border transition-all flex flex-col justify-between ${
                            isSelected
                              ? 'border-blue-600 bg-slate-900 text-white ring-2 ring-blue-500/30'
                              : 'border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300 text-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 text-[10px]">
                              <span
                                className={
                                  isSelected
                                    ? 'text-amber-300 font-bold'
                                    : 'text-slate-500 font-semibold'
                                }
                              >
                                {s.category === 'normal' ? 'Normal' : 'Fast 3-Lvl'}
                              </span>
                              {isSelected && <Check className="w-3 h-3 text-emerald-400" />}
                            </div>
                            <p className="text-xs font-bold leading-snug line-clamp-1 mt-0.5">
                              {s.title}
                            </p>
                          </div>
                          <div
                            className={`mt-2 pt-1.5 border-t flex items-baseline justify-between tabular-nums ${
                              isSelected ? 'border-white/15' : 'border-slate-200'
                            }`}
                          >
                            <span className="text-base font-extrabold">₹{s.price}</span>
                            {s.perDownline ? (
                              <span
                                className={`text-[10px] font-bold ${
                                  isSelected ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                +₹{s.perDownline}/DL
                              </span>
                            ) : (
                              <span
                                className={`text-[10px] font-semibold ${
                                  isSelected ? 'text-sky-300' : 'text-blue-700'
                                }`}
                              >
                                3-लेवल
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scan & Pay + Screenshot Upload */}
                <div className="bg-slate-900 text-white rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" />
                      <span>स्कैन करके भुगतान करें (UPI QR)</span>
                    </span>
                    <span className="text-sm font-mono font-extrabold text-white tabular-nums">
                      राशि: ₹{selectedPlan?.price}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {paymentQrDataUrl && (
                      <div className="bg-white p-2 rounded-xl shrink-0">
                        <img
                          src={paymentQrDataUrl}
                          alt="Payment QR"
                          className="w-32 h-32 object-contain"
                        />
                        <p className="text-[10px] text-slate-700 font-bold text-center mt-1">
                          GPay · PhonePe · Paytm
                        </p>
                      </div>
                    )}

                    <div className="flex-1 text-left space-y-2 text-xs w-full">
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase tracking-wide">
                          UPI आईडी
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono font-bold text-amber-300 text-xs sm:text-sm break-all">
                            {upiId}
                          </span>
                          <button
                            type="button"
                            onClick={copyUpiId}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                            title="UPI आईडी कॉपी करें"
                          >
                            {copiedUpi ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase tracking-wide">
                          प्राप्तकर्ता (Payee)
                        </span>
                        <p className="font-semibold text-white">{upiName}</p>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed tabular-nums">
                        किसी भी UPI ऐप से ₹{selectedPlan?.price} का भुगतान करके स्क्रीनशॉट नीचे अपलोड करें।
                      </p>
                    </div>
                  </div>

                  {/* Screenshot Upload */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <label className="block text-xs font-bold text-amber-300">
                      पेमेंट स्क्रीनशॉट अपलोड करें (अनिवार्य) *
                    </label>
                    <div
                      onClick={() => screenshotInputRef.current?.click()}
                      className={`border border-dashed rounded-xl p-3 text-center cursor-pointer transition-colors ${
                        paymentScreenshot
                          ? 'border-emerald-400 bg-emerald-950/35'
                          : 'border-slate-600 hover:border-amber-400 bg-white/5'
                      }`}
                    >
                      {screenshotPreview ? (
                        <div className="flex items-center justify-center gap-3">
                          <img
                            src={screenshotPreview}
                            alt="Payment Screenshot Preview"
                            className="h-14 w-14 object-cover rounded-lg border border-white/20"
                          />
                          <div className="text-left">
                            <p className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>स्क्रीनशॉट संलग्न हो गया</span>
                            </p>
                            <p className="text-[11px] text-slate-300 mt-0.5">
                              बदलने के लिए यहाँ क्लिक करें
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-1.5">
                          <Upload className="w-5 h-5 text-amber-300 mb-1" />
                          <p className="text-xs font-semibold text-white">
                            भुगतान का स्क्रीनशॉट चुनें
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            JPG / PNG · अधिकतम 12MB · स्वतः कंप्रेस होगा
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

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        UTR / ट्रांजैक्शन नंबर (वैकल्पिक — त्वरित सत्यापन हेतु)
                      </label>
                      <input
                        type="text"
                        placeholder="उदा. 412589632145 (12-अंकीय UPI UTR)"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-slate-400 font-mono tabular-nums text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Security Question */}
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>4. सुरक्षा प्रश्न (आईडी व पासवर्ड रिकवरी के लिए) *</span>
                </label>
                <p className="text-[11px] text-slate-500">
                  प्रश्न: <strong className="text-slate-700">{securityQuestion}?</strong> — भविष्य में किसी भी डिवाइस से अकाउंट रिकवर करने हेतु याद रखें।
                </p>
                <input
                  type="text"
                  required
                  placeholder="उदा. Patna, Delhi, DAV Public School..."
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                />
              </section>

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || Boolean(phoneDuplicateError) || Boolean(emailDuplicateError)}
                className="w-full py-3.5 px-6 rounded-xl font-extrabold text-sm text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <span>रिस्पॉन्स सेव व एडमिन को भेजा जा रहा है...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>रजिस्ट्रेशन फॉर्म सबमिट करें</span>
                  </>
                )}
              </button>
            </form>
          </>
        )}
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
