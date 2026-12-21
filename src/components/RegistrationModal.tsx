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
  ArrowLeft,
  Edit3,
  CloudCheck,
} from 'lucide-react';
import { PlanService, User, AvatarFrameType } from '../types';
import { AvatarCropper } from './AvatarCropper';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import {
  api,
  normalizePhone,
  isValidTenDigitPhone,
} from '../services/api';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';
import { getIdCardPlanTheme } from '../utils/idCardThemes';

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
  const [copiedMemberId, setCopiedMemberId] = useState<boolean>(false);

  // 5-Step Guided Wizard State
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const formScrollRef = useRef<HTMLFormElement | null>(null);

  const scrollFormTop = () => {
    try {
      formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  };

  // Selected plan object & matching visual theme
  const selectedPlan = services.find((s) => s.id === planId) || services[0];
  const activePlanTheme = useMemo(
    () =>
      getIdCardPlanTheme({
        planId: selectedPlan?.id,
        planName: selectedPlan?.title,
        planAmount: selectedPlan?.price,
      }),
    [selectedPlan?.id, selectedPlan?.title, selectedPlan?.price]
  );

  // Live 5-step completion calculation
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
    const s3 = Boolean(profilePic || avatarFrame);
    const s4 = Boolean(paymentAddress.trim() && selectedPlan && paymentScreenshot);
    const s5 = Boolean(securityAnswer.trim());

    const completedCount = [s1, s2, Boolean(profilePic) || currentStep > 3, s4, s5].filter(Boolean).length;
    const stepPercent = Math.max(Math.round((completedCount / 5) * 100), currentStep * 20);
    return {
      s1,
      s2,
      s3,
      s4,
      s5,
      doneCount: completedCount,
      percent: Math.min(100, stepPercent),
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
    profilePic,
    avatarFrame,
    currentStep,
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

      let devId = sessionStorage.getItem('emo_device_id');
      if (!devId) {
        devId = `dev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        sessionStorage.setItem('emo_device_id', devId);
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
        setCurrentStep(1);
      } else {
        setErrorMessage(data.message || 'रजिस्ट्रेशन असफल रहा। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setErrorMessage('नेटवर्क त्रुटि: कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Validate a single step before advancing
  const validateStep = (step: 1 | 2 | 3 | 4 | 5): string => {
    if (step === 1) {
      if (!sponsorId.trim()) return 'कृपया स्पॉन्सर आईडी दर्ज करें (बिना स्पॉन्सर: EMO10ADMIN01)।';
      if (sponsorError) return 'कृपया मान्य स्पॉन्सर आईडी का उपयोग करें।';
      return '';
    }
    if (step === 2) {
      if (!name.trim()) return 'कृपया अपना पूरा नाम दर्ज करें।';
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'कृपया सही ईमेल पता दर्ज करें।';
      }
      if (emailDuplicateError) return emailDuplicateError;
      if (!isValidTenDigitPhone(phone)) return 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।';
      if (phoneDuplicateError) return phoneDuplicateError;
      if (password.trim().length < 6) return 'लॉगिन पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।';
      return '';
    }
    if (step === 3) {
      // Optional 3D Avatar Photo & Frame step
      return '';
    }
    if (step === 4) {
      if (!paymentAddress.trim()) return 'कृपया कमाई प्राप्त करने का UPI या बैंक पता दर्ज करें।';
      if (!selectedPlan) return 'कृपया कोई एक्टिवेशन प्लान चुनें।';
      if (!paymentScreenshot) {
        return 'पेमेंट स्क्रीनशॉट अपलोड करना अनिवार्य है। बिना पेमेंट स्क्रीनशॉट आगे नहीं बढ़ा जा सकता।';
      }
      return '';
    }
    if (step === 5) {
      if (!securityAnswer.trim()) {
        return 'कृपया पासवर्ड रिकवरी के लिए सुरक्षा उत्तर (पसंदीदा शहर या स्कूल का नाम) अवश्य भरें।';
      }
      return '';
    }
    return '';
  };

  const handleNextStep = () => {
    const err = validateStep(currentStep);
    if (err) {
      setErrorMessage(err);
      return;
    }
    setErrorMessage('');
    if (currentStep < 5) {
      setCurrentStep((prev) => (prev + 1) as 1 | 2 | 3 | 4 | 5);
      scrollFormTop();
    }
  };

  const handlePrevStep = () => {
    setErrorMessage('');
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5);
      scrollFormTop();
    }
  };

  const handleJumpToStep = (target: 1 | 2 | 3 | 4 | 5) => {
    setErrorMessage('');
    if (target <= currentStep) {
      setCurrentStep(target);
      scrollFormTop();
      return;
    }
    // Validate sequential steps before jumping forward
    for (let s = 1; s < target; s += 1) {
      const err = validateStep(s as 1 | 2 | 3 | 4 | 5);
      if (err) {
        setCurrentStep(s as 1 | 2 | 3 | 4 | 5);
        setErrorMessage(err);
        scrollFormTop();
        return;
      }
    }
    setCurrentStep(target);
    scrollFormTop();
  };

  // Handle Form Submission (with smart step jump on any missing field)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 5) {
      handleNextStep();
      return;
    }
    setErrorMessage('');

    for (let s = 1; s <= 5; s += 1) {
      const err = validateStep(s as 1 | 2 | 3 | 4 | 5);
      if (err) {
        setCurrentStep(s as 1 | 2 | 3 | 4 | 5);
        setErrorMessage(err);
        scrollFormTop();
        return;
      }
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
    const { user, responseId, submittedAt } = submittedReceipt;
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
      'Status: Pending Admin Verification',
    ];
    void copyTextSafely(lines.join('\n'), () => {
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2500);
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/85 overflow-y-auto">
      <div className="bg-slate-50 text-slate-900 rounded-none sm:rounded-2xl shadow-2xl max-w-xl w-full h-[100dvh] sm:h-auto sm:my-auto overflow-hidden flex flex-col border-0 sm:border border-slate-200 border-t-4 border-t-blue-600 animate-in fade-in duration-200 sm:max-h-[92dvh]">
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

              {/* Clean Confirmation Banner (no internal sync codes or backend telemetry) */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-emerald-900 text-xs">
                <CloudCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {submittedReceipt.deliveryStatus === 'server_synced'
                      ? 'रजिस्ट्रेशन सफलतापूर्वक दर्ज व एडमिन वेरिफिकेशन हेतु भेजा गया'
                      : 'रजिस्ट्रेशन विवरण सुरक्षित रूप से दर्ज कर लिया गया है'}
                  </p>
                  <p className="text-emerald-800/90 mt-0.5">
                    {submittedReceipt.deliveryStatus === 'server_synced'
                      ? 'अब आप अपने Member ID, मोबाइल नंबर या ईमेल से लॉगिन कर सकते हैं।'
                      : 'कृपया अपना Member ID और Response ID सुरक्षित रखें। सत्यापन के बाद आपका अकाउंट सक्रिय हो जाएगा।'}
                  </p>
                </div>
              </div>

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
            {/* 5-Step Guided Executive Progress Header */}
            <div className="bg-slate-950 text-white px-4 sm:px-5 py-3 border-b border-white/10 shrink-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                  {(
                    [
                      { num: 1 as const, label: 'स्पॉन्सर', done: sectionProgress.s1 },
                      { num: 2 as const, label: 'विवरण', done: sectionProgress.s2 },
                      { num: 3 as const, label: '3D कार्ड', done: Boolean(profilePic) || currentStep > 3 },
                      { num: 4 as const, label: 'प्लान व भुगतान', done: sectionProgress.s4 },
                      { num: 5 as const, label: 'समीक्षा व सबमिट', done: sectionProgress.s5 },
                    ] as const
                  ).map((step, idx, arr) => {
                    const isActive = currentStep === step.num;
                    const isCompleted = step.done && !isActive;
                    return (
                      <React.Fragment key={step.num}>
                        <button
                          type="button"
                          onClick={() => handleJumpToStep(step.num)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
                            isActive
                              ? `${activePlanTheme.frontBgClass} ${activePlanTheme.borderClass} ${activePlanTheme.idTextClass} shadow-sm`
                              : isCompleted
                                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/20'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 ${
                              isActive
                                ? 'bg-white text-slate-950'
                                : isCompleted
                                  ? 'bg-emerald-400 text-slate-950'
                                  : 'bg-white/15 text-white'
                            }`}
                          >
                            {isCompleted ? '✓' : step.num}
                          </span>
                          <span>{step.label}</span>
                        </button>
                        {idx < arr.length - 1 && (
                          <span className="w-2 h-px bg-white/15 shrink-0" aria-hidden="true" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                <span
                  className={`font-mono text-[11px] font-black tabular-nums px-2.5 py-1 rounded-lg border shrink-0 transition-all duration-300 ${activePlanTheme.tierBadgeClass}`}
                >
                  {sectionProgress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${activePlanTheme.accentStripClass} transition-all duration-500 ease-out rounded-full`}
                  style={{ width: `${(currentStep / 5) * 100}%` }}
                />
              </div>
            </div>

            {/* Form Body - Scrollable Single Active Step */}
            <form
              ref={formScrollRef}
              onSubmit={handleSubmit}
              className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5"
            >
              {/* Quiet Non-Pill Auto-Save Status Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="tabular-nums">
                    स्टेप {currentStep} / 5 · ऑटो-सेव सक्रिय
                    {draftSavedAt
                      ? ` · ${new Date(draftSavedAt).toLocaleTimeString('hi-IN')}`
                      : ''}
                    {draftRestoredNotice ? ' · ड्राफ्ट रीस्टोर हुआ' : ''}
                  </span>
                </div>
                {draftSavedAt && (
                  <button
                    type="button"
                    onClick={handleClearDraft}
                    className="text-[11px] font-bold text-rose-600 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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

              {/* STEP 1: SPONSOR VERIFICATION */}
              {currentStep === 1 && (
                <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3.5 bg-gradient-to-r from-slate-50 via-white to-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900">
                          स्पॉन्सर विवरण (Sponsor ID)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          जिस सदस्य ने आपको आमंत्रित किया है उसकी ID दर्ज करें
                        </p>
                      </div>
                    </div>
                    <UserCheck className="w-5 h-5 text-blue-600 shrink-0" />
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Sponsor Member ID *
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={sponsorId}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setSponsorId(val);
                            setErrorMessage('');
                            void checkSponsor(val);
                          }}
                          placeholder="उदा. EMO10ADMIN01"
                          autoFocus
                          className="w-full px-3.5 py-3 bg-slate-50/70 focus:bg-white rounded-xl border border-slate-300 font-mono text-sm font-black uppercase tracking-wide text-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => void checkSponsor(sponsorId)}
                          className="px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isVerifyingSponsor ? 'जांच रहे...' : 'वेरिफाई'}
                        </button>
                      </div>
                    </div>

                    {sponsorVerifiedName && !sponsorError && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-emerald-700">
                            स्पॉन्सर सत्यापित हो गया
                          </p>
                          <p className="text-sm font-black text-emerald-950 truncate">
                            {sponsorVerifiedName}
                          </p>
                        </div>
                      </div>
                    )}

                    {sponsorError && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-semibold">
                        {sponsorError}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-600">
                        यदि आपके पास कोई स्पॉन्सर ID नहीं है तो आधिकारिक ID उपयोग करें:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSponsorId('EMO10ADMIN01');
                          void checkSponsor('EMO10ADMIN01');
                        }}
                        className="font-mono font-black text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        EMO10ADMIN01
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* STEP 2: PERSONAL DETAILS & PASSWORD */}
              {currentStep === 2 && (
                <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3.5 bg-gradient-to-r from-slate-50 via-white to-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 truncate">
                          व्यक्तिगत विवरण एवं लॉगिन पासवर्ड
                        </h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          आपकी पहचान व सुरक्षित डैशबोर्ड लॉगिन के लिए
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${
                        sectionProgress.s2
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {sectionProgress.s2 ? '✓ पूर्ण' : 'अनिवार्य'}
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        पूरा नाम (Full Name) *
                      </label>
                      <input
                        type="text"
                        placeholder="उदा. Rahul Kumar"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoFocus
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white rounded-xl border border-slate-300/90 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        ईमेल पता (Email) *
                      </label>
                      <input
                        type="email"
                        placeholder="उदा. rahul@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all focus:ring-2 focus:outline-hidden ${
                          emailDuplicateError
                            ? 'border-rose-500 bg-rose-50 focus:ring-rose-500/20'
                            : 'bg-slate-50/70 hover:bg-white focus:bg-white border-slate-300/90 focus:ring-slate-900/15 focus:border-slate-900'
                        }`}
                      />
                      {emailDuplicateError && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">
                          {emailDuplicateError}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        मोबाइल नंबर (10 अंक) *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="10 अंकों का मोबाइल नंबर"
                        value={phone}
                        onChange={(e) => {
                          const normalized = normalizePhone(e.target.value)
                            .replace(/\D/g, '')
                            .slice(0, 10);
                          setPhone(normalized);
                        }}
                        className={`w-full px-3.5 py-2.5 rounded-xl border font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all focus:ring-2 focus:outline-hidden ${
                          phoneDuplicateError
                            ? 'border-rose-500 bg-rose-50 focus:ring-rose-500/20'
                            : 'bg-slate-50/70 hover:bg-white focus:bg-white border-slate-300/90 focus:ring-slate-900/15 focus:border-slate-900'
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
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        लॉगिन पासवर्ड (न्यूनतम 6 अक्षर) *
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          minLength={6}
                          placeholder="नया सुरक्षित पासवर्ड बनाएं"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white rounded-xl border border-slate-300/90 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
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
                </section>
              )}

              {/* STEP 3: 3D DIGITAL ID PHOTO & FRAME STUDIO (Optional) */}
              {currentStep === 3 && (
                <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3.5 bg-gradient-to-r from-slate-50 via-white to-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 truncate">
                          डिजिटल 3D ID कार्ड फोटो व फ्रेम
                        </h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          अपनी प्रोफ़ाइल फोटो अपलोड करें व पसंदीदा 3D फ्रेम चुनें
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200 shrink-0">
                      ऐच्छिक
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    <div
                      className={`rounded-2xl border-2 ${activePlanTheme.borderClass} ${activePlanTheme.frontBgClass} p-5 flex flex-col sm:flex-row items-center gap-5 shadow-lg transition-all duration-300`}
                    >
                      <div className="shrink-0">
                        <LiveAvatarFrame
                          frame={avatarFrame}
                          profilePic={profilePic}
                          name={name || 'New Member'}
                          size="lg"
                          interactive={true}
                          onClick={() => setShowCropper(true)}
                        />
                      </div>
                      <div className="flex-1 text-center sm:text-left min-w-0 space-y-2.5">
                        <div>
                          <p className={`text-[10.5px] font-extrabold uppercase tracking-wider ${activePlanTheme.planTextClass}`}>
                            लाइव 3D आईडी कार्ड प्रीव्यू
                          </p>
                          <p className="text-base font-black text-white truncate">
                            {name.trim() || 'EmoneyO Member'}
                          </p>
                          <p className={`text-xs font-bold ${activePlanTheme.idTextClass}`}>
                            {ALL_AVATAR_FRAMES.find((f) => f.id === avatarFrame)?.hindiName || '3D फ्रेम'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCropper(true)}
                          className="px-4 py-2.5 bg-white hover:bg-amber-50 text-slate-950 rounded-xl text-xs font-black shadow-sm transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-slate-900" />
                          <span>{profilePic ? 'फोटो बदलें / पुनः क्रॉप करें' : 'गैलरी से फोटो अपलोड करें'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-extrabold text-slate-800">
                        पसंदीदा 3D अवतार फ्रेम चुनें ({ALL_AVATAR_FRAMES.length} उपलब्ध)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                        {ALL_AVATAR_FRAMES.map((f) => {
                          const isSelected = avatarFrame === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setAvatarFrame(f.id)}
                              title={f.desc}
                              className={`px-3 py-2.5 rounded-xl font-extrabold text-[11px] transition-all duration-200 flex items-center gap-2 border-2 text-left cursor-pointer ${
                                isSelected
                                  ? `${activePlanTheme.frontBgClass} ${activePlanTheme.borderClass} ${activePlanTheme.idTextClass} shadow-md`
                                  : 'bg-slate-50 text-slate-700 border-slate-200/90 hover:bg-white hover:border-slate-300'
                              }`}
                            >
                              <span className="text-base leading-none shrink-0">{f.icon}</span>
                              <span className="truncate">{f.hindiName.split(' ')[0]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* STEP 4: PAYOUT UPI, PLAN SELECTION & SCAN/PAY PROOF (Dynamic Plan Theme) */}
              {currentStep === 4 && (
                <section
                  className={`bg-white border-2 rounded-2xl overflow-hidden shadow-sm transition-all duration-300 ${activePlanTheme.borderClass}`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r transition-all duration-300 ${activePlanTheme.accentStripClass}`} />

                  <div className="px-4 py-3 bg-gradient-to-r from-slate-50 via-white to-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${activePlanTheme.frontBgClass} ${activePlanTheme.idTextClass}`}>
                        4
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900">
                          प्लान चयन एवं UPI भुगतान प्रमाण
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          अपना कमाई पता, प्लान और भुगतान स्क्रीनशॉट जोड़ें
                        </p>
                      </div>
                    </div>
                    {selectedPlan && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-extrabold tabular-nums transition-all duration-300 ${activePlanTheme.chipButtonActiveClass}`}
                      >
                        <span>{activePlanTheme.tierCode}</span>
                        <span>•</span>
                        <span>₹{selectedPlan.price}</span>
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-emerald-600" />
                        <span>कमाई प्राप्त करने का UPI / बैंक पता *</span>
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
                        placeholder="उदा. 8877490845@paytm, PhonePe, GPay या बैंक विवरण"
                        value={paymentAddress}
                        onChange={(e) => setPaymentAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 focus:bg-white rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 focus:outline-hidden"
                      />
                    </div>

                    {/* Plan Grid */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>सर्विस एक्टिवेशन प्लान चुनें *</span>
                      </label>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {services.map((s) => {
                          const isSelected = planId === s.id;
                          const cardTheme = getIdCardPlanTheme({
                            planId: s.id,
                            planName: s.title,
                            planAmount: s.price,
                          });
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setPlanId(s.id)}
                              className={`text-left rounded-xl border-2 overflow-hidden transition-all duration-200 flex flex-col justify-between cursor-pointer ${
                                isSelected
                                  ? `${cardTheme.frontBgClass} ${cardTheme.borderClass} text-white shadow-md scale-[1.01]`
                                  : 'border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300 text-slate-800'
                              }`}
                            >
                              <div className={`h-1 w-full bg-gradient-to-r ${cardTheme.accentStripClass}`} />
                              <div className="p-2.5 flex flex-col justify-between flex-1">
                                <div>
                                  <div className="flex items-center justify-between gap-1 text-[10px]">
                                    <span
                                      className={
                                        isSelected
                                          ? `${cardTheme.idTextClass} font-extrabold`
                                          : 'text-slate-500 font-semibold'
                                      }
                                    >
                                      {cardTheme.tierCode}
                                    </span>
                                    {isSelected && <Check className={`w-3.5 h-3.5 ${cardTheme.idTextClass}`} />}
                                  </div>
                                  <p className="text-xs font-bold leading-snug line-clamp-1 mt-0.5">
                                    {s.title}
                                  </p>
                                </div>
                                <div
                                  className={`mt-2 pt-1.5 border-t flex items-baseline justify-between tabular-nums ${
                                    isSelected ? 'border-white/20' : 'border-slate-200'
                                  }`}
                                >
                                  <span
                                    className={`text-base font-black ${
                                      isSelected ? cardTheme.idTextClass : 'text-slate-900'
                                    }`}
                                  >
                                    ₹{s.price}
                                  </span>
                                  {s.perDownline ? (
                                    <span
                                      className={`text-[10px] font-bold ${
                                        isSelected ? cardTheme.planTextClass : 'text-emerald-700'
                                      }`}
                                    >
                                      +₹{s.perDownline}/DL
                                    </span>
                                  ) : (
                                    <span
                                      className={`text-[10px] font-semibold ${
                                        isSelected ? cardTheme.planTextClass : 'text-blue-700'
                                      }`}
                                    >
                                      3-लेवल
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Scan & Pay + Screenshot Upload (Themed to match Selected Plan Amount) */}
                    <div
                      className={`${activePlanTheme.frontBgClass} border-2 ${activePlanTheme.borderClass} text-white rounded-xl overflow-hidden shadow-lg transition-all duration-300`}
                    >
                      <div className={`h-1.5 w-full bg-gradient-to-r ${activePlanTheme.accentStripClass}`} />
                      <div className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`text-xs font-bold flex items-center gap-1.5 ${activePlanTheme.idTextClass}`}>
                            <QrCode className="w-4 h-4" />
                            <span>स्कैन करके भुगतान करें (UPI QR)</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${activePlanTheme.tierBadgeClass}`}
                            >
                              {activePlanTheme.tierCode}
                            </span>
                            <span
                              className={`text-sm sm:text-base font-mono font-black tabular-nums ${activePlanTheme.idTextClass}`}
                            >
                              राशि: ₹{selectedPlan?.price}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          {paymentQrDataUrl && (
                            <div className={`bg-white p-2 rounded-xl shrink-0 border-2 ${activePlanTheme.borderClass}`}>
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
                              <span className={`text-[10px] uppercase tracking-wide font-semibold ${activePlanTheme.planTextClass}`}>
                                UPI आईडी
                              </span>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className={`font-mono font-bold text-xs sm:text-sm break-all ${activePlanTheme.idTextClass}`}>
                                  {upiId}
                                </span>
                                <button
                                  type="button"
                                  onClick={copyUpiId}
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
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
                              <span className={`text-[10px] uppercase tracking-wide font-semibold ${activePlanTheme.planTextClass}`}>
                                प्राप्तकर्ता (Payee)
                              </span>
                              <p className="font-semibold text-white">{upiName}</p>
                            </div>
                            <p className="text-[11px] text-white/90 leading-relaxed tabular-nums">
                              किसी भी UPI ऐप से{' '}
                              <strong className={activePlanTheme.idTextClass}>₹{selectedPlan?.price}</strong>{' '}
                              ({activePlanTheme.tierLabelHi}) का भुगतान करके स्क्रीनशॉट नीचे अपलोड करें।
                            </p>
                          </div>
                        </div>

                        {/* Screenshot Upload */}
                        <div className="pt-2 border-t border-white/15 space-y-2">
                          <label className={`block text-xs font-bold ${activePlanTheme.idTextClass}`}>
                            पेमेंट स्क्रीनशॉट अपलोड करें (अनिवार्य) *
                          </label>
                          <div
                            onClick={() => screenshotInputRef.current?.click()}
                            className={`border border-dashed rounded-xl p-3 text-center cursor-pointer transition-colors ${
                              paymentScreenshot
                                ? 'border-emerald-400 bg-emerald-950/35'
                                : `${activePlanTheme.borderClass} bg-white/5 hover:bg-white/10`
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
                                  <p className="text-[11px] text-white/80 mt-0.5">
                                    बदलने के लिए यहाँ क्लिक करें
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-1.5">
                                <Upload className={`w-5 h-5 mb-1 ${activePlanTheme.idTextClass}`} />
                                <p className="text-xs font-semibold text-white">
                                  भुगतान का स्क्रीनशॉट चुनें
                                </p>
                                <p className={`text-[10px] mt-0.5 ${activePlanTheme.planTextClass}`}>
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
                            <label className={`block text-[11px] font-semibold mb-1 ${activePlanTheme.planTextClass}`}>
                              UTR / ट्रांजैक्शन नंबर (वैकल्पिक — त्वरित सत्यापन हेतु)
                            </label>
                            <input
                              type="text"
                              placeholder="उदा. 412589632145 (12-अंकीय UPI UTR)"
                              value={utrNumber}
                              onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                              className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/25 text-white placeholder:text-white/50 font-mono tabular-nums text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-white/60"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* STEP 5: SECURITY RECOVERY & FINAL REVIEW SUMMARY */}
              {currentStep === 5 && (
                <section className="space-y-4">
                  {/* Security Question Card */}
                  <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-4 py-3.5 bg-gradient-to-r from-slate-50 via-white to-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                          5
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-slate-900 truncate">
                            सुरक्षा प्रश्न एवं अंतिम समीक्षा
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">
                            भविष्य में अकाउंट रिकवरी के लिए उत्तर भरें व जानकारी जांचें
                          </p>
                        </div>
                      </div>
                      <Lock className="w-5 h-5 text-amber-500 shrink-0" />
                    </div>

                    <div className="p-4 sm:p-5 space-y-2.5">
                      <label className="block text-xs font-bold text-slate-700">
                        सुरक्षा प्रश्न: <strong className="text-slate-900">{securityQuestion}?</strong> *
                      </label>
                      <input
                        type="text"
                        placeholder="उदा. Patna, Delhi, DAV Public School..."
                        value={securityAnswer}
                        onChange={(e) => setSecurityAnswer(e.target.value)}
                        autoFocus
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 focus:bg-white rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 focus:outline-hidden"
                      />
                      <p className="text-[11px] text-slate-500">
                        यह उत्तर पासवर्ड भूलने पर अकाउंट सुरक्षित रूप से रिकवर करने के काम आएगा।
                      </p>
                    </div>
                  </div>

                  {/* Clean Final Review Card */}
                  <div className={`rounded-2xl border-2 ${activePlanTheme.borderClass} bg-white overflow-hidden shadow-sm`}>
                    <div className={`px-4 py-2.5 ${activePlanTheme.frontBgClass} flex items-center justify-between gap-2`}>
                      <span className={`text-xs font-black ${activePlanTheme.idTextClass}`}>
                        फाइनल रजिस्ट्रेशन समीक्षा (Summary)
                      </span>
                      <span className={`text-[11px] font-mono font-black ${activePlanTheme.tierBadgeClass} px-2 py-0.5 rounded-md`}>
                        {activePlanTheme.tierCode} • ₹{selectedPlan?.price}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {[
                        { label: 'स्पॉन्सर ID', value: sponsorId || '—', step: 1 as const },
                        { label: 'नाम व मोबाइल', value: `${name || '—'} · ${phone || '—'}`, step: 2 as const },
                        { label: 'ईमेल पता', value: email || '—', step: 2 as const },
                        {
                          label: '3D कार्ड फ्रेम',
                          value: `${ALL_AVATAR_FRAMES.find((f) => f.id === avatarFrame)?.hindiName || 'Default'}${profilePic ? ' (फोटो संलग्न)' : ''}`,
                          step: 3 as const,
                        },
                        {
                          label: 'प्लान व भुगतान',
                          value: `${selectedPlan?.title || ''} · ₹${selectedPlan?.price || 0}${paymentScreenshot ? ' · ✓ स्क्रीनशॉट संलग्न' : ''}`,
                          step: 4 as const,
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="px-4 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-[10.5px] font-semibold text-slate-500 block">
                              {row.label}
                            </span>
                            <span className="font-bold text-slate-900 truncate block">
                              {row.value}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJumpToStep(row.step)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-blue-700 hover:bg-blue-50 shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>बदलें</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </form>

            {/* Fixed Bottom Wizard Navigation Bar */}
            <div className="bg-white border-t border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>पिछला</span>
                </button>
              ) : (
                <span className="text-[11px] font-bold text-slate-400">
                  Step 1 / 5
                </span>
              )}

              <div className="flex items-center gap-2">
                {currentStep > 1 && currentStep < 5 && (
                  <span className="hidden sm:inline text-[11px] font-mono font-bold text-slate-400">
                    {currentStep} / 5
                  </span>
                )}

                {currentStep < 5 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-[0.98] ${activePlanTheme.frontBgClass} ${activePlanTheme.idTextClass} border ${activePlanTheme.borderClass}`}
                  >
                    <span>
                      {currentStep === 3 && !profilePic ? 'स्किप / आगे बढ़ें' : 'आगे बढ़ें'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => void handleSubmit(e as unknown as React.FormEvent)}
                    disabled={isSubmitting || Boolean(phoneDuplicateError) || Boolean(emailDuplicateError)}
                    className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50 active:scale-[0.98] ${activePlanTheme.frontBgClass} ${activePlanTheme.idTextClass} border ${activePlanTheme.borderClass}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isSubmitting ? 'सबमिट हो रहा है...' : 'रजिस्ट्रेशन सबमिट करें'}
                    </span>
                  </button>
                )}
              </div>
            </div>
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
