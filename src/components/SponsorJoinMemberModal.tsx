import React, { useState, useRef } from 'react';
import {
  X,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Upload,
  Lock,
  Copy,
  Check,
  KeyRound,
  CreditCard,
} from 'lucide-react';
import { User, PlanService, AvatarFrameType } from '../types';
import { ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { api, normalizePhone, isValidTenDigitPhone } from '../services/api';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';

interface SponsorJoinMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  sponsor: User;
  services: PlanService[];
  upiId: string;
  upiName: string;
  preSelectedPlanId?: string;
  onMemberAdded?: (member: any) => void;
}

export const SponsorJoinMemberModal: React.FC<SponsorJoinMemberModalProps> = ({
  isOpen,
  onClose,
  sponsor,
  services,
  upiId,
  upiName,
  preSelectedPlanId,
  onMemberAdded,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [planId, setPlanId] = useState(preSelectedPlanId || services[0]?.id || 'normal_10');
  const [paymentAddress, setPaymentAddress] = useState('');
  const [accountHolderType, setAccountHolderType] = useState<'self' | 'parent'>('self');
  const [securityQuestion, setSecurityQuestion] = useState('आपका पसंदीदा शहर कौन सा है?');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameType>('rainbow_vortex');
  const [paymentScreenshot, setPaymentScreenshot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdMember, setCreatedMember] = useState<any>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [phoneDuplicateError, setPhoneDuplicateError] = useState('');
  const [emailDuplicateError, setEmailDuplicateError] = useState('');

  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (preSelectedPlanId) setPlanId(preSelectedPlanId);
  }, [preSelectedPlanId, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const cleanPhone = normalizePhone(phone);
    const cleanEmail = email.trim().toLowerCase();
    const checkPhone = isValidTenDigitPhone(cleanPhone);
    const checkEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    if (!checkPhone) setPhoneDuplicateError('');
    if (!checkEmail) setEmailDuplicateError('');
    if (!checkPhone && !checkEmail) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkAvailability({
          phone: checkPhone ? cleanPhone : undefined,
          email: checkEmail ? cleanEmail : undefined,
        });
        if (cancelled) return;
        setPhoneDuplicateError(res.phoneExists ? '⚠️ यह मोबाइल नंबर पहले से रजिस्टर्ड है!' : '');
        setEmailDuplicateError(res.emailExists ? '⚠️ यह ईमेल पहले से रजिस्टर्ड है!' : '');
      } catch {
        // ignore transient errors
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, phone, email]);

  if (!isOpen) return null;

  const selectedPlan = services.find((s) => s.id === planId) || services[0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setErrorMsg('');
      const compressed = await readFileAsCompressedDataUrl(file, {
        maxDim: 1000,
        quality: 0.78,
        maxChars: 280000,
      });
      setPaymentScreenshot(compressed);
    } catch {
      setErrorMsg('स्क्रीनशॉट प्रोसेस करने में समस्या आई। कृपया दूसरी इमेज चुनें।');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || !paymentAddress.trim()) {
      setErrorMsg('कृपया नाम, ईमेल, मोबाइल और UPI पता दर्ज करें।');
      return;
    }
    if (!isValidTenDigitPhone(phone)) {
      setErrorMsg('कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (phoneDuplicateError || emailDuplicateError) {
      setErrorMsg(phoneDuplicateError || emailDuplicateError);
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('अस्थायी पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.sponsorJoinMember({
        sponsorMemberId: sponsor.memberId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: normalizePhone(phone),
        password: password.trim(),
        paymentAddress: paymentAddress.trim(),
        accountHolderType,
        planId,
        paymentScreenshot: paymentScreenshot || undefined,
        securityQuestion,
        securityAnswer: securityAnswer.trim() || 'delhi',
        avatarFrame,
      });

      if (res.success && res.member) {
        setCreatedMember({ ...res.member, tempPassword: password.trim() });
        if (onMemberAdded) onMemberAdded(res.member);
      } else {
        setErrorMsg(res.message || 'नया मेंबर जोड़ने में समस्या आई।');
      }
    } catch {
      setErrorMsg('सर्वर से संपर्क करने में समस्या आई।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFormAndClose = () => {
    setCreatedMember(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setPaymentAddress('');
    setPaymentScreenshot('');
    setErrorMsg('');
    onClose();
  };

  const copyNewMemberCreds = () => {
    if (!createdMember) return;
    const text = `EmoneyO अकाउंट बन गया!\nनाम: ${createdMember.name}\nमेंबर आईडी: ${createdMember.memberId}\nयूजरनेम: @${createdMember.username}\nअस्थायी पासवर्ड: ${createdMember.tempPassword}\nसुरक्षा निर्देश: पहली बार लॉगिन करते ही अपना नया निजी पासवर्ड अपडेट करें।`;
    navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-none sm:rounded-3xl shadow-2xl max-w-lg w-full h-[100dvh] sm:h-auto sm:my-auto overflow-hidden flex flex-col border-0 sm:border border-slate-200 sm:max-h-[92dvh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-blue-800 px-4 sm:px-5 py-3.5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <UserPlus className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base truncate">
                अपने स्पॉन्सर ID से नया मेंबर जोड़ें
              </h3>
              <p className="text-[11px] text-emerald-100 truncate">
                आपका लॉगिन सेशन सुरक्षित रहेगा • Sponsor: {sponsor.memberId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetFormAndClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {createdMember ? (
            <div className="space-y-4 text-center">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-black text-slate-900">
                नया मेंबर सफलतापूर्वक जुड़ गया!
              </h4>
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">मेंबर का नाम:</span>
                  <span className="font-black text-slate-900">{createdMember.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">मेंबर आईडी:</span>
                  <span className="font-mono font-black text-blue-700">{createdMember.memberId}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">यूजरनेम:</span>
                  <span className="font-mono font-bold text-indigo-700">@{createdMember.username}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">स्पॉन्सर आईडी:</span>
                  <span className="font-mono font-bold text-emerald-700">{createdMember.sponsorId}</span>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-left text-xs text-amber-900 flex items-start gap-2">
                <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>प्राइवेसी व पासवर्ड सुरक्षा:</strong> नया मेंबर जब पहली बार लॉगिन करेगा, तो उसे तुरंत <strong>अपना नया निजी पासवर्ड अपडेट करने का पॉपअप</strong> मिलेगा — जिससे कोई भी दूसरा व्यक्ति (स्पॉन्सर भी नहीं) उसका अकाउंट लॉगिन नहीं कर सकेगा।
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={copyNewMemberCreds}
                  className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5"
                >
                  {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCreds ? 'लॉगिन विवरण कॉपी हुआ!' : 'लॉगिन विवरण कॉपी करें'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetFormAndClose}
                  className="py-2.5 px-4 bg-slate-900 text-white font-bold text-xs rounded-xl"
                >
                  पूर्ण करें
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Locked Sponsor Banner */}
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black text-blue-700 uppercase block">
                    लॉक्ड स्पॉन्सर आईडी (Sponsored By You):
                  </span>
                  <span className="font-mono font-black text-sm text-slate-900">
                    {sponsor.memberId} ({sponsor.name})
                  </span>
                </div>
                <Lock className="w-4 h-4 text-blue-600 shrink-0" />
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl flex items-start gap-2 text-rose-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">प्लान चुनें *</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white focus:ring-2 focus:ring-blue-500"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} — ₹{s.price}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">नए सदस्य का पूरा नाम *</label>
                <input
                  type="text"
                  required
                  placeholder="जैसे: अमित कुमार"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ईमेल आईडी *</label>
                  <input
                    type="email"
                    required
                    placeholder="amit@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                      emailDuplicateError ? 'border-rose-500 bg-rose-50' : 'border-slate-300'
                    }`}
                  />
                  {emailDuplicateError && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1">{emailDuplicateError}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                  <input
                    type="tel"
                    required
                    placeholder="10 अंकों का नंबर"
                    value={phone}
                    onChange={(e) => setPhone(normalizePhone(e.target.value).replace(/\D/g, '').slice(0, 10))}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                      phoneDuplicateError ? 'border-rose-500 bg-rose-50' : 'border-slate-300'
                    }`}
                  />
                  {phoneDuplicateError && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1">{phoneDuplicateError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    पेमेंट प्राप्त करने का UPI पता *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="number@upi"
                    value={paymentAddress}
                    onChange={(e) => setPaymentAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">UPI खाताधारक</label>
                  <select
                    value={accountHolderType}
                    onChange={(e) => setAccountHolderType(e.target.value as 'self' | 'parent')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="self">स्वयं का खाता</option>
                    <option value="parent">माता-पिता का खाता</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  प्रारंभिक (Temporary) पासवर्ड सेट करें * (न्यूनतम 6 अक्षर)
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  placeholder="नया यूजर पहली लॉगिन पर इसे बदलेगा"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">सुरक्षा प्रश्न उत्तर</label>
                  <input
                    type="text"
                    placeholder="उदा. पटना / दिल्ली"
                    value={securityAnswer}
                    onChange={(e) => setSecurityAnswer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">3D प्रोफ़ाइल फ्रेम चुनें</label>
                  <select
                    value={avatarFrame}
                    onChange={(e) => setAvatarFrame(e.target.value as AvatarFrameType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    {ALL_AVATAR_FRAMES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.icon} {f.hindiName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Payment info & optional screenshot */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                    <span>प्लान शुल्क: ₹{selectedPlan?.price || 10}</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-blue-700">
                    UPI: {upiId} ({upiName})
                  </span>
                </div>
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => screenshotInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-white hover:bg-blue-50 border border-dashed border-blue-400 rounded-xl font-bold text-blue-700 flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{paymentScreenshot ? 'पेमेंट स्क्रीनशॉट संलग्न हो गया ✓' : 'पेमेंट स्क्रीनशॉट अपलोड करें (वैकल्पिक)'}</span>
                </button>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-slate-600 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  नया सदस्य जुड़ने के बाद आपका अपना अकाउंट लॉग-आउट नहीं होगा, और नए सदस्य को पहले लॉगिन पर पासवर्ड अपडेट करना अनिवार्य होगा।
                </span>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetFormAndClose}
                  className="px-4 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(phoneDuplicateError) || Boolean(emailDuplicateError)}
                  className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs rounded-xl shadow-md disabled:opacity-50"
                >
                  {isSubmitting ? 'मेंबर जोड़ा जा रहा है...' : 'मेंबर रजिस्टर करें'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
