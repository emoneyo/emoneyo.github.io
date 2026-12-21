import React, { useState } from 'react';
import {
  X,
  LogIn,
  KeyRound,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  Phone,
  Calendar,
  ArrowLeft,
  Key,
  Eye,
  EyeOff,
  Smartphone,
} from 'lucide-react';
import { User } from '../types';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { api } from '../services/api';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  onSwitchToRegister: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onSwitchToRegister,
}) => {
  // Navigation: 'login' | 'forgot_id' | 'forgot_password'
  const [activeView, setActiveView] = useState<'login' | 'forgot_id' | 'forgot_password'>('login');

  // Standard Login Fields
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // 1. Forgot ID Fields
  const [fidPhone, setFidPhone] = useState<string>('');
  const [fidEmail, setFidEmail] = useState<string>('');
  const [fidSecurityAnswer, setFidSecurityAnswer] = useState<string>('');
  const [fidLoading, setFidLoading] = useState<boolean>(false);
  const [fidError, setFidError] = useState<string>('');
  const [fidResult, setFidResult] = useState<{
    memberId: string;
    name: string;
    email: string;
    phone: string;
    joiningDate?: string;
  } | null>(null);
  const [copiedFid, setCopiedFid] = useState<boolean>(false);

  // 2. Forgot Password Fields
  const [pwdMethod, setPwdMethod] = useState<'security_question' | 'joining_date'>(
    'security_question'
  );
  const [fpIdentifier, setFpIdentifier] = useState<string>('');
  const [fpSecurityAnswer, setFpSecurityAnswer] = useState<string>('');
  const [fpPhone, setFpPhone] = useState<string>('');
  const [fpEmail, setFpEmail] = useState<string>('');
  const [fpJoiningDate, setFpJoiningDate] = useState<string>('');
  const [fpNewPassword, setFpNewPassword] = useState<string>('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState<string>('');
  const [showFpNewPassword, setShowFpNewPassword] = useState<boolean>(false);
  const [fpLoading, setFpLoading] = useState<boolean>(false);
  const [fpError, setFpError] = useState<string>('');
  const [fpSuccessMsg, setFpSuccessMsg] = useState<string>('');

  if (!isOpen) return null;

  const buildDeviceInfo = () => {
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

    return {
      deviceId: devId,
      deviceName: devName,
      deviceType: devType,
      browser: userAgent.includes('Chrome') ? 'Chrome Browser' : 'Mobile WebKit',
      os: osName,
      isCurrent: true,
    };
  };

  // Handle Standard Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!identifier.trim() || !password.trim()) {
      setErrorMessage('कृपया यूजर आईडी/ईमेल/मोबाइल और पासवर्ड दर्ज करें।');
      return;
    }

    setIsLoading(true);
    try {
      const deviceInfo = buildDeviceInfo();
      const data = await api.login({
        identifier: identifier.trim(),
        password: password.trim(),
        deviceInfo,
      });
      if (data.success && data.user) {
        onLoginSuccess(data.user);
        onClose();
      } else {
        setErrorMessage(data.message || 'यूजर आईडी या पासवर्ड गलत है।');
      }
    } catch {
      setErrorMessage('लॉगिन करने में समस्या आई। कृपया नेटवर्क जांचें।');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Forgot ID Submission
  const handleRecoverId = async (e: React.FormEvent) => {
    e.preventDefault();
    setFidError('');
    setFidResult(null);

    if (!fidPhone.trim() || !fidEmail.trim() || !fidSecurityAnswer.trim()) {
      setFidError('कृपया मोबाइल नंबर, ईमेल और सुरक्षा उत्तर तीनों फ़ील्ड भरें।');
      return;
    }

    setFidLoading(true);
    try {
      const res = await api.recoverId({
        phone: fidPhone.trim(),
        email: fidEmail.trim().toLowerCase(),
        securityAnswer: fidSecurityAnswer.trim().toLowerCase(),
      });

      if (res.success && res.memberId) {
        setFidResult({
          memberId: res.memberId,
          name: res.name || 'सदस्य',
          email: res.email || fidEmail,
          phone: res.phone || fidPhone,
          joiningDate: res.joiningDate,
        });
      } else {
        setFidError(res.message || 'विवरण मेल नहीं खाया। कृपया सही जानकारी दर्ज करें।');
      }
    } catch {
      setFidError('आईडी रिकवरी में तकनीकी त्रुटि आई। कृपया पुनः प्रयास करें।');
    } finally {
      setFidLoading(false);
    }
  };

  // Handle Forgot Password Reset Submission
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    setFpSuccessMsg('');

    if (fpNewPassword.length < 6) {
      setFpError('नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }

    if (fpNewPassword !== fpConfirmPassword) {
      setFpError('नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।');
      return;
    }

    setFpLoading(true);
    try {
      const res = await api.resetPassword({
        mode: pwdMethod,
        identifier: fpIdentifier.trim(),
        securityAnswer: fpSecurityAnswer.trim().toLowerCase(),
        phone: fpPhone.trim(),
        email: fpEmail.trim().toLowerCase(),
        joiningDate: fpJoiningDate.trim(),
        newPassword: fpNewPassword.trim(),
      });

      if (res.success) {
        setFpSuccessMsg(
          'पासवर्ड सफलतापूर्वक बदल दिया गया है! अब आप नए पासवर्ड से किसी भी डिवाइस पर लॉगिन कर सकते हैं।'
        );
        if (res.memberId) {
          setIdentifier(res.memberId);
        }
        setPassword(fpNewPassword);
      } else {
        setFpError(res.message || 'सत्यापन असफल रहा। कृपया दर्ज विवरण की जांच करें।');
      }
    } catch {
      setFpError('पासवर्ड रीसेट करने में त्रुटि आई।');
    } finally {
      setFpLoading(false);
    }
  };

  const copyFidToClipboard = (val: string) => {
    void navigator.clipboard.writeText(val).catch(() => undefined);
    setCopiedFid(true);
    setTimeout(() => setCopiedFid(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 animate-in fade-in duration-200">
      <div className="bg-white text-slate-900 card-3d-light rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col border border-slate-200 border-t-4 border-t-blue-600 max-h-[92dvh]">
        {/* Crisp Single-Elevation Header */}
        <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-4 border-b border-slate-200 flex items-start justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <EmoLogo variant="badge" size={38} />
            <div className="min-w-0">
              <h2 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight flex items-center gap-1.5 flex-wrap">
                <EmoneyOSpan size="lg" />
                <span>
                  {activeView === 'login'
                    ? 'सदस्य लॉगिन'
                    : activeView === 'forgot_id'
                    ? 'आईडी रिकवरी'
                    : 'पासवर्ड रीसेट'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeView === 'login'
                  ? 'अपने व्यक्तिगत डैशबोर्ड में सुरक्षित प्रवेश करें'
                  : activeView === 'forgot_id'
                  ? 'पंजीकृत विवरण से अपनी Member ID खोजें'
                  : 'खाता सुरक्षा सत्यापन एवं नया पासवर्ड'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-400 hover:text-slate-700 shrink-0"
            title="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-bold text-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveView('login');
              setErrorMessage('');
            }}
            className={`flex-1 py-2.5 px-2 border-b-2 transition-colors whitespace-nowrap ${
              activeView === 'login'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            लॉगिन
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('forgot_id');
              setFidError('');
              setFidResult(null);
            }}
            className={`flex-1 py-2.5 px-2 border-b-2 transition-colors whitespace-nowrap ${
              activeView === 'forgot_id'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            आईडी भूल गए?
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('forgot_password');
              setFpError('');
              setFpSuccessMsg('');
            }}
            className={`flex-1 py-2.5 px-2 border-b-2 transition-colors whitespace-nowrap ${
              activeView === 'forgot_password'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            पासवर्ड भूल गए?
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {/* ==================== VIEW 1: STANDARD LOGIN ==================== */}
          {activeView === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Quiet Multi-Device Note */}
              <div className="flex items-start gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Smartphone className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  किसी भी डिवाइस से Member ID / @username / मोबाइल / ईमेल से लॉगिन करें · सिंगल-एक्टिव-सेशन सुरक्षा सक्रिय
                </span>
              </div>

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1 gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    यूजर आईडी / @यूजरनेम / ईमेल / मोबाइल
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('forgot_id');
                      setFidError('');
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline whitespace-nowrap shrink-0"
                  >
                    आईडी भूल गए?
                  </button>
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="उदा. EMO10RK01, @username या 9876543210"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold tabular-nums focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1 gap-2">
                  <label className="text-xs font-semibold text-slate-700">पासवर्ड</label>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('forgot_password');
                      setFpError('');
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline whitespace-nowrap shrink-0"
                  >
                    पासवर्ड भूल गए?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="अपना पासवर्ड दर्ज करें"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                    title={showPassword ? 'छुपाएं' : 'दिखाएं'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl font-extrabold text-xs sm:text-sm text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>{isLoading ? 'सत्यापित किया जा रहा है...' : 'डैशबोर्ड में प्रवेश करें'}</span>
              </button>

              <div className="pt-3 text-center border-t border-slate-100">
                <p className="text-xs text-slate-600">
                  नए सदस्य हैं?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToRegister();
                    }}
                    className="text-blue-600 font-bold hover:underline"
                  >
                    नया रजिस्ट्रेशन फॉर्म भरें
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* ==================== VIEW 2: FORGOT ID (RECOVER MEMBER ID) ==================== */}
          {activeView === 'forgot_id' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-slate-700 text-xs leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  रजिस्ट्रेशन में दर्ज किया गया मोबाइल नंबर, ईमेल और सुरक्षा प्रश्न का उत्तर दर्ज कर अपनी Member ID प्राप्त करें।
                </span>
              </div>

              {fidError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{fidError}</span>
                </div>
              )}

              {fidResult ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>आपकी मेंबर आईडी सफलतापूर्वक मिल गई</span>
                  </div>

                  <div className="bg-white border border-emerald-200 rounded-lg divide-y divide-slate-100 text-xs">
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-slate-500 font-semibold">Member ID</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-extrabold text-sm text-blue-700 tabular-nums">
                          {fidResult.memberId}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyFidToClipboard(fidResult.memberId)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-600"
                          title="आईडी कॉपी करें"
                        >
                          {copiedFid ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-500">सदस्य का नाम</span>
                      <span className="font-bold text-slate-900">{fidResult.name}</span>
                    </div>
                    {fidResult.joiningDate && (
                      <div className="px-3 py-2 flex items-center justify-between">
                        <span className="text-slate-500">जॉइनिंग तारीख</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {new Date(fidResult.joiningDate).toLocaleDateString('hi-IN')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifier(fidResult.memberId);
                        setActiveView('login');
                      }}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>इस आईडी से लॉगिन करें</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFpIdentifier(fidResult.memberId);
                        setActiveView('forgot_password');
                      }}
                      className="w-full py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors"
                    >
                      पासवर्ड भी रीसेट करना चाहते हैं?
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRecoverId} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      रजिस्टर्ड मोबाइल नंबर *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        placeholder="उदा. 9876543210"
                        value={fidPhone}
                        onChange={(e) => setFidPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-mono tabular-nums text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      रजिस्टर्ड ईमेल आईडी *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        placeholder="उदा. rahul@gmail.com"
                        value={fidEmail}
                        onChange={(e) => setFidEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      सुरक्षा प्रश्न का उत्तर (पसंदीदा शहर / स्कूल) *
                    </label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        placeholder="रजिस्ट्रेशन में दिया गया उत्तर"
                        value={fidSecurityAnswer}
                        onChange={(e) => setFidSecurityAnswer(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveView('login')}
                      className="px-3.5 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>वापस</span>
                    </button>
                    <button
                      type="submit"
                      disabled={fidLoading}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-colors disabled:opacity-50"
                    >
                      {fidLoading ? 'आईडी खोज रहे हैं...' : 'आईडी खोजें'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ==================== VIEW 3: FORGOT PASSWORD (RESET PASSWORD) ==================== */}
          {activeView === 'forgot_password' && (
            <div className="space-y-4">
              {/* Method Toggle */}
              <div className="bg-slate-100 p-1 rounded-lg flex gap-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setPwdMethod('security_question');
                    setFpError('');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-md transition-colors whitespace-nowrap ${
                    pwdMethod === 'security_question'
                      ? 'bg-white text-blue-700 border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  सुरक्षा प्रश्न द्वारा
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPwdMethod('joining_date');
                    setFpError('');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-md transition-colors whitespace-nowrap ${
                    pwdMethod === 'joining_date'
                      ? 'bg-white text-blue-700 border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  जॉइनिंग तारीख द्वारा
                </button>
              </div>

              {pwdMethod === 'security_question' ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-slate-700 text-xs">
                  <KeyRound className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    Member ID, ईमेल या मोबाइल दर्ज करें और सुरक्षा उत्तर से नया पासवर्ड सेट करें।
                  </span>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-900 text-xs">
                  <Calendar className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    सुरक्षा उत्तर भूलने पर रजिस्टर्ड मोबाइल, ईमेल और जॉइनिंग तारीख से पासवर्ड रीसेट करें।
                  </span>
                </div>
              )}

              {fpError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{fpError}</span>
                </div>
              )}

              {fpSuccessMsg ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-xs sm:text-sm font-bold text-emerald-900">{fpSuccessMsg}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('login');
                      setFpSuccessMsg('');
                    }}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors"
                  >
                    नए पासवर्ड से लॉगिन करें
                  </button>
                </div>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3">
                  {pwdMethod === 'security_question' ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          यूजर आईडी / ईमेल / मोबाइल नंबर *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="मेंबर आईडी या ईमेल या मोबाइल"
                          value={fpIdentifier}
                          onChange={(e) => setFpIdentifier(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold tabular-nums focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          सुरक्षा प्रश्न का उत्तर *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="पसंदीदा शहर या स्कूल का नाम"
                          value={fpSecurityAnswer}
                          onChange={(e) => setFpSecurityAnswer(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          रजिस्टर्ड मोबाइल नंबर *
                        </label>
                        <input
                          type="tel"
                          required
                          inputMode="numeric"
                          placeholder="उदा. 9876543210"
                          value={fpPhone}
                          onChange={(e) => setFpPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono tabular-nums text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          रजिस्टर्ड ईमेल आईडी *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="उदा. rahul@gmail.com"
                          value={fpEmail}
                          onChange={(e) => setFpEmail(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                          <span>जॉइनिंग तारीख *</span>
                          <span className="text-[10px] text-slate-400 font-mono">YYYY-MM-DD</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={fpJoiningDate}
                          onChange={(e) => setFpJoiningDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono tabular-nums text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>
                    </>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        नया पासवर्ड (न्यूनतम 6 अक्षर) *
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showFpNewPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="नया पासवर्ड बनाएं"
                          value={fpNewPassword}
                          onChange={(e) => setFpNewPassword(e.target.value)}
                          className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setShowFpNewPassword(!showFpNewPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          {showFpNewPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        पासवर्ड पुनः दर्ज करें *
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showFpNewPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="वही नया पासवर्ड लिखें"
                          value={fpConfirmPassword}
                          onChange={(e) => setFpConfirmPassword(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveView('login')}
                      className="px-3.5 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>लॉगिन</span>
                    </button>
                    <button
                      type="submit"
                      disabled={fpLoading}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>{fpLoading ? 'सहेजा जा रहा है...' : 'नया पासवर्ड सहेजें'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
