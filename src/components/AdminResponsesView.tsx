import React, { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  CloudOff,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Inbox,
  Link2,
  List,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Upload,
  User as UserIcon,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { FormResponseRecord, User } from '../types';
import { buildGitHubSyncLink } from '../services/api';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/notifySound';

export interface AdminResponsesViewProps {
  responses: FormResponseRecord[];
  users: User[];
  unreadCount: number;
  isLoading: boolean;
  serverStatus: {
    connected: boolean;
    mode: 'live_server' | 'static_local_only';
    apiBase: string;
    isStaticHost: boolean;
    serverUsersCount?: number;
    responsesCount?: number;
    unreadResponsesCount?: number;
    telegramConfigured?: boolean;
    webhookConfigured?: boolean;
    hostLabel?: string;
  } | null;
  alertChannels: { telegramConfigured: boolean; webhookConfigured: boolean };
  wsConnected: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRefresh: () => void;
  onMarkSeen: (responseId: string) => void;
  onMarkAllSeen: () => void;
  onSendTestAlert: () => Promise<void>;
  isSendingTestAlert: boolean;
  testAlertFeedback: string;
  onApproveMember: (memberId: string) => void;
  onRejectMember: (member: { memberId: string; name: string }) => void;
  onOpen360Audit: (memberId: string) => void;
  onPreviewScreenshot: (src: string, title: string) => void;
  onSaveRemoteApiUrl: (url: string) => Promise<void>;
  onOpenSyncCodeModal: () => void;
  onCopyAllSyncCode: () => void;
  onExportJsonBackup: () => void;
  onTriggerJsonRestore: () => void;
  focusResponseId?: string | null;
  onClearFocusResponse?: () => void;
}

const SUBMISSION_TYPE_LABEL: Record<FormResponseRecord['submissionType'], string> = {
  registration: 'नया रजिस्ट्रेशन',
  sponsor_join: 'स्पॉन्सर जॉइन',
  payment_utr: 'UTR / प्रूफ अपडेट',
  cloud_sync: 'क्लाउड सिंक',
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('hi-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const AdminResponsesView: React.FC<AdminResponsesViewProps> = ({
  responses,
  users,
  unreadCount,
  isLoading,
  serverStatus,
  alertChannels,
  wsConnected,
  soundEnabled,
  onToggleSound,
  onRefresh,
  onMarkSeen,
  onMarkAllSeen,
  onSendTestAlert,
  isSendingTestAlert,
  testAlertFeedback,
  onApproveMember,
  onRejectMember,
  onOpen360Audit,
  onPreviewScreenshot,
  onSaveRemoteApiUrl,
  onOpenSyncCodeModal,
  onCopyAllSyncCode,
  onExportJsonBackup,
  onTriggerJsonRestore,
  focusResponseId,
  onClearFocusResponse,
}) => {
  const [subView, setSubView] = useState<'feed' | 'individual' | 'sheet'>('feed');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unread' | 'pending' | 'approved' | 'rejected'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [individualIdx, setIndividualIdx] = useState<number>(0);
  const [showSetupPanel, setShowSetupPanel] = useState<boolean>(false);

  const [apiUrlInput, setApiUrlInput] = useState<string>(serverStatus?.apiBase || '');
  const [isSavingUrl, setIsSavingUrl] = useState<boolean>(false);
  const [copiedGhLink, setCopiedGhLink] = useState<boolean>(false);
  const [copiedIdKey, setCopiedIdKey] = useState<string>('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  useEffect(() => {
    if (serverStatus?.apiBase !== undefined) {
      setApiUrlInput(serverStatus.apiBase);
    }
  }, [serverStatus?.apiBase]);

  // Quick lookup to live user screenshot if response cache was compacted
  const userScreenshotMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of users) {
      if (u.paymentScreenshot) m.set(u.memberId.toUpperCase(), u.paymentScreenshot);
    }
    return m;
  }, [users]);

  const resolveScreenshot = (r: FormResponseRecord): string | undefined =>
    r.paymentScreenshot || userScreenshotMap.get(r.memberId.toUpperCase());

  // Filtered list
  const filteredResponses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return responses.filter((r) => {
      if (statusFilter === 'unread' && r.seenByAdmin) return false;
      if (statusFilter === 'pending' && r.verificationStatus !== 'pending') return false;
      if (statusFilter === 'approved' && r.verificationStatus !== 'approved') return false;
      if (statusFilter === 'rejected' && r.verificationStatus !== 'rejected') return false;
      if (!q) return true;
      return (
        r.responseId.toLowerCase().includes(q) ||
        r.memberId.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.utrNumber || '').toLowerCase().includes(q) ||
        r.sponsorId.toLowerCase().includes(q)
      );
    });
  }, [responses, statusFilter, searchQuery]);

  // Summary metrics
  const summary = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let approvedRevenue = 0;
    const countedMembers = new Set<string>();
    for (const r of responses) {
      const upper = r.memberId.toUpperCase();
      if (r.verificationStatus === 'pending') pending++;
      if (r.verificationStatus === 'approved') {
        approved++;
        if (!countedMembers.has(upper)) {
          countedMembers.add(upper);
          approvedRevenue += Number(r.planAmount || 0);
        }
      }
    }
    return { total: responses.length, unread: unreadCount, pending, approved, approvedRevenue };
  }, [responses, unreadCount]);

  // Clamp individual index
  useEffect(() => {
    if (filteredResponses.length === 0) {
      setIndividualIdx(0);
    } else if (individualIdx >= filteredResponses.length) {
      setIndividualIdx(filteredResponses.length - 1);
    }
  }, [filteredResponses.length, individualIdx]);

  // Jump to focused response (e.g. from clicking live alert banner)
  useEffect(() => {
    if (!focusResponseId) return;
    setStatusFilter('all');
    setSearchQuery('');
    const idx = responses.findIndex((r) => r.responseId === focusResponseId);
    if (idx >= 0) {
      setIndividualIdx(idx);
      setSubView('individual');
      if (!responses[idx].seenByAdmin) {
        onMarkSeen(responses[idx].responseId);
      }
    }
    onClearFocusResponse?.();
  }, [focusResponseId, responses, onMarkSeen, onClearFocusResponse]);

  const currentIndividual = filteredResponses[individualIdx] || null;

  const openInIndividual = (resp: FormResponseRecord) => {
    const idx = filteredResponses.findIndex((r) => r.responseId === resp.responseId);
    if (idx >= 0) {
      setIndividualIdx(idx);
      setSubView('individual');
      if (!resp.seenByAdmin) {
        onMarkSeen(resp.responseId);
      }
    }
  };

  const handleRequestBrowserAlerts = async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPerm(perm);
  };

  const handleCopyText = (key: string, val: string) => {
    void navigator.clipboard.writeText(val).catch(() => undefined);
    setCopiedIdKey(key);
    setTimeout(() => setCopiedIdKey(''), 1800);
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Response ID',
      'Submitted At',
      'Type',
      'Member ID',
      'Name',
      'Phone',
      'Email',
      'Sponsor ID',
      'Sponsor Name',
      'Plan Name',
      'Amount (INR)',
      'Payout Address',
      'Account Holder',
      'UTR Number',
      'Has Screenshot',
      'Status',
      'Rejection Reason',
      'Device',
      'Source Host',
      'Seen By Admin',
    ];
    const rows = filteredResponses.map((r) => [
      r.responseId,
      r.submittedAt,
      SUBMISSION_TYPE_LABEL[r.submissionType] || r.submissionType,
      r.memberId,
      r.name,
      r.phone,
      r.email,
      r.sponsorId,
      r.sponsorName,
      r.planName,
      r.planAmount,
      r.paymentAddress,
      r.accountHolderType || 'self',
      r.utrNumber || '',
      r.hasScreenshot || Boolean(resolveScreenshot(r)) ? 'Yes' : 'No',
      r.verificationStatus,
      r.rejectionReason || '',
      r.deviceSummary || '',
      r.sourceHost || '',
      r.seenByAdmin ? 'Yes' : 'No',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoneyo-responses-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const preLinkedGitHubUrl = useMemo(
    () => buildGitHubSyncLink(apiUrlInput || serverStatus?.apiBase || undefined),
    [apiUrlInput, serverStatus?.apiBase]
  );

  const renderStatusText = (status: FormResponseRecord['verificationStatus']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          सत्यापित
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          अस्वीकृत
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-amber-500" />
        सत्यापन बाकी
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Flat 4-Column Summary Strip (single surface, tabular-nums) */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-4">
          <p className="text-[11px] font-semibold text-slate-500">कुल स्थायी रिस्पॉन्स</p>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">अपरिवर्तनीय रिकॉर्ड (नो-डिलीट)</p>
        </div>
        <div className="p-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-[11px] font-semibold text-slate-500">नए अपठित अलर्ट</p>
          <p
            className={`text-2xl font-extrabold tabular-nums mt-0.5 ${
              summary.unread > 0 ? 'text-blue-700' : 'text-slate-900'
            }`}
          >
            {summary.unread}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {wsConnected ? 'लाइव अलर्ट चैनल सक्रिय' : 'ऑटो-रिफ्रेश सक्रिय'}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold text-slate-500">सत्यापन बाकी (Pending)</p>
          <p
            className={`text-2xl font-extrabold tabular-nums mt-0.5 ${
              summary.pending > 0 ? 'text-amber-600' : 'text-slate-900'
            }`}
          >
            {summary.pending}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">स्क्रीनशॉट जांच हेतु कतार</p>
        </div>
        <div className="p-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-[11px] font-semibold text-slate-500">सत्यापित · कुल राशि</p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
            {summary.approved}{' '}
            <span className="text-sm font-bold text-slate-500">· ₹{summary.approvedRevenue}</span>
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">अप्रूव्ड सदस्य संग्रह</p>
        </div>
      </div>

      {/* 2. Static-Host Disconnected Notice (shown only when NOT live-connected) */}
      {serverStatus && !serverStatus.connected && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <CloudOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                लाइव सेंट्रल सर्वर अभी जुड़ा नहीं है ({serverStatus.hostLabel || 'Static Host'})
              </p>
              <p className="text-amber-900/90 mt-0.5">
                अलग-अलग डिवाइस (व GitHub Pages) से हर नया रजिस्ट्रेशन ऑटोमैटिक यहाँ पाने के लिए बैकएंड URL सेट करें या Sync Code से तुरंत मर्ज करें।
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSetupPanel(true)}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              सर्वर व अलर्ट जोड़ें
            </button>
            <button
              type="button"
              onClick={onOpenSyncCodeModal}
              className="px-3 py-1.5 bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              Sync Code पेस्ट
            </button>
          </div>
        </div>
      )}

      {/* 3. Toolbar: Sub-View Switcher + Alert Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 3 Google-Forms Sub-Views */}
          <div className="inline-flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSubView('feed')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                subView === 'feed'
                  ? 'bg-white text-blue-700 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>फीड (Live)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('individual')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                subView === 'individual'
                  ? 'bg-white text-blue-700 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                व्यक्तिगत ({filteredResponses.length > 0 ? individualIdx + 1 : 0}/
                {filteredResponses.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('sheet')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                subView === 'sheet'
                  ? 'bg-white text-blue-700 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>शीट (Table)</span>
            </button>
          </div>

          {/* Alert & Utility Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'अलर्ट ध्वनि बंद करें' : 'अलर्ट ध्वनि चालू करें'}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                soundEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? 'ध्वनि चालू' : 'म्यूट'}</span>
            </button>

            {notifPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestBrowserAlerts()}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  notifPerm === 'granted'
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {notifPerm === 'granted' ? (
                  <BellRing className="w-3.5 h-3.5" />
                ) : notifPerm === 'denied' ? (
                  <BellOff className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>
                  {notifPerm === 'granted'
                    ? 'अलर्ट चालू'
                    : notifPerm === 'denied'
                    ? 'अलर्ट ब्लॉक'
                    : 'डेस्कटॉप/फ़ोन अलर्ट'}
                </span>
              </button>
            )}

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllSeen}
                className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>सब पढ़े मार्क करें</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void onSendTestAlert()}
              disabled={isSendingTestAlert}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingTestAlert ? 'भेज रहे...' : 'टेस्ट अलर्ट'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV डाउनलोड</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSetupPanel((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                showSetupPanel
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>सिंक व अलर्ट सेटअप</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="रिफ्रेश करें"
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {testAlertFeedback && (
          <p className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            {testAlertFeedback}
          </p>
        )}

        {/* Filter & Search Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="नाम, मोबाइल, ईमेल, Member ID, Response ID या UTR से खोजें..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto text-xs">
            {(
              [
                { id: 'all', label: `सभी (${responses.length})` },
                { id: 'unread', label: `नए (${unreadCount})` },
                { id: 'pending', label: `बाकी (${summary.pending})` },
                { id: 'approved', label: `सत्यापित (${summary.approved})` },
                {
                  id: 'rejected',
                  label: `अस्वीकृत (${responses.filter((r) => r.verificationStatus === 'rejected').length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  statusFilter === f.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Expandable Inline Sync & Alerts Setup Panel */}
      {showSetupPanel && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                {serverStatus?.connected ? (
                  <CloudCheck className="w-4 h-4 text-emerald-600" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-600" />
                )}
                <span>मल्टी-डिवाइस सेंट्रल सर्वर व इंस्टेंट अलर्ट सेटअप</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {serverStatus?.connected
                  ? `लाइव कनेक्टेड: ${serverStatus.hostLabel || 'Local Express'}`
                  : 'अभी केवल इस ब्राउज़र का लोकल स्टोरेज सक्रिय है — नीचे अपना Render/Cloud सर्वर URL जोड़ें'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span>
                WebSocket:{' '}
                <strong className={wsConnected ? 'text-emerald-700' : 'text-slate-500'}>
                  {wsConnected ? 'सक्रिय' : 'बंद'}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Telegram Bot:{' '}
                <strong
                  className={
                    alertChannels.telegramConfigured ? 'text-emerald-700' : 'text-slate-500'
                  }
                >
                  {alertChannels.telegramConfigured ? 'सेट है' : 'वैकल्पिक (Env Var)'}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Webhook:{' '}
                <strong
                  className={
                    alertChannels.webhookConfigured ? 'text-emerald-700' : 'text-slate-500'
                  }
                >
                  {alertChannels.webhookConfigured ? 'सेट है' : 'वैकल्पिक'}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <label className="block font-bold text-slate-800">
                सेंट्रल बैकएंड API URL (Render / Cloud Server)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder="https://emoneyo-api.onrender.com"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
                <button
                  type="button"
                  disabled={isSavingUrl}
                  onClick={async () => {
                    setIsSavingUrl(true);
                    try {
                      await onSaveRemoteApiUrl(apiUrlInput.trim());
                    } finally {
                      setIsSavingUrl(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isSavingUrl ? 'जांच रहे...' : 'सेव व टेस्ट'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                GitHub Pages (<span className="font-mono">emoneyo.github.io</span>) पर हमेशा ऑटो-सिंक के लिए रिपॉजिटरी की <span className="font-mono">render.yaml</span> को Render पर डिप्लॉय करें और उसका URL GitHub Variables में <span className="font-mono">VITE_API_BASE_URL</span> नाम से सेव करें।
              </p>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-slate-800">
                प्री-लिंक्ड GitHub Pages शेयर लिंक (तुरंत कनेक्ट)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={preLinkedGitHubUrl}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(preLinkedGitHubUrl).catch(() => undefined);
                    setCopiedGhLink(true);
                    setTimeout(() => setCopiedGhLink(false), 2000);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  {copiedGhLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>कॉपी हुआ</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>लिंक कॉपी</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                फ़ोन पर बंद एडमिन पैनल में भी तुरंत मैसेज पाने हेतु सर्वर env में <span className="font-mono">TELEGRAM_BOT_TOKEN</span> व <span className="font-mono">TELEGRAM_ADMIN_CHAT_ID</span> (या <span className="font-mono">ADMIN_ALERT_WEBHOOK_URL</span>) जोड़ें।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 text-xs">
            <span className="text-slate-500 font-semibold mr-1">ऑफ़लाइन / बैकअप सिंक:</span>
            <button
              type="button"
              onClick={onCopyAllSyncCode}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Sync Code कॉपी</span>
            </button>
            <button
              type="button"
              onClick={onOpenSyncCodeModal}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Sync Code पेस्ट / मर्ज</span>
            </button>
            <button
              type="button"
              onClick={onExportJsonBackup}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>पूर्ण JSON बैकअप</span>
            </button>
            <button
              type="button"
              onClick={onTriggerJsonRestore}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>JSON रीस्टोर</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. Empty State */}
      {filteredResponses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Inbox className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-800">कोई मेल खाता रिस्पॉन्स नहीं मिला</p>
          <p className="text-xs text-slate-500">
            जैसे ही कोई नया सदस्य रजिस्ट्रेशन या पेमेंट UTR सबमिट करेगा, उसका स्थायी रिस्पॉन्स व तुरंत अलर्ट यहाँ दिखेगा।
          </p>
          {(statusFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              फ़िल्टर रीसेट करें
            </button>
          )}
        </div>
      ) : subView === 'feed' ? (
        /* ==================== SUB-VIEW 1: LIVE FEED CARDS ==================== */
        <div className="space-y-2.5">
          {filteredResponses.map((r) => {
            const shot = resolveScreenshot(r);
            return (
              <article
                key={r.responseId}
                className={`bg-white border border-slate-200 rounded-xl p-4 transition-colors ${
                  !r.seenByAdmin ? 'border-l-4 border-l-blue-600 bg-blue-50/20' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  {/* Left metadata & fields */}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                      {!r.seenByAdmin && (
                        <span className="inline-flex items-center gap-1 font-extrabold text-blue-700">
                          <span className="w-2 h-2 rounded-full bg-blue-600" />
                          NEW
                        </span>
                      )}
                      <span className="font-mono font-bold text-slate-800 tabular-nums">
                        {r.responseId}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-700">
                        {SUBMISSION_TYPE_LABEL[r.submissionType] || r.submissionType}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="tabular-nums">{formatDateTime(r.submittedAt)}</span>
                      {r.alertSentTelegram && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-emerald-700 font-semibold">Telegram अलर्ट भेजा</span>
                        </>
                      )}
                      {r.alertSentWebhook && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-emerald-700 font-semibold">Webhook भेजा</span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                        {r.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleCopyText(r.responseId, r.memberId)}
                        className="font-mono text-xs font-bold text-blue-700 hover:underline inline-flex items-center gap-1 tabular-nums"
                        title="Member ID कॉपी करें"
                      >
                        {r.memberId}
                        {copiedIdKey === r.responseId ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400" />
                        )}
                      </button>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {r.phone}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs text-slate-600 truncate max-w-[240px]">
                        {r.email}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-0.5 tabular-nums">
                      <span>
                        प्लान: <strong className="text-slate-900">{r.planName}</strong> (₹
                        {r.planAmount})
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>
                        स्पॉन्सर:{' '}
                        <strong className="font-mono text-slate-800">{r.sponsorId}</strong>
                        {r.sponsorName ? ` (${r.sponsorName})` : ''}
                      </span>
                      {r.utrNumber && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span>
                            UTR: <strong className="font-mono text-slate-900">{r.utrNumber}</strong>
                          </span>
                        </>
                      )}
                      {r.paymentAddress && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span>
                            Payout: <strong className="text-slate-800">{r.paymentAddress}</strong>
                          </span>
                        </>
                      )}
                    </div>

                    {r.verificationStatus === 'rejected' && r.rejectionReason && (
                      <p className="text-xs text-rose-700 font-medium pt-0.5">
                        अस्वीकृति कारण: {r.rejectionReason}
                      </p>
                    )}

                    {(r.deviceSummary || r.sourceHost) && (
                      <p className="text-[11px] text-slate-400 pt-0.5">
                        {[r.deviceSummary, r.sourceHost].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  {/* Right: Status, Screenshot & 1-click Actions */}
                  <div className="flex flex-wrap lg:flex-col lg:items-end justify-between gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <div className="flex items-center gap-2.5">
                      {renderStatusText(r.verificationStatus)}
                      {shot && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewScreenshot(shot, `${r.name} (${r.memberId}) — ${r.responseId}`)
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                          <span>स्क्रीनशॉट</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {r.verificationStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onApproveMember(r.memberId)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>अप्रूव</span>
                        </button>
                      )}
                      {r.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => onRejectMember({ memberId: r.memberId, name: r.name })}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>रिजेक्ट</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openInIndividual(r)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>खोलें</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpen360Audit(r.memberId)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        360°
                      </button>
                      {!r.seenByAdmin && (
                        <button
                          type="button"
                          onClick={() => onMarkSeen(r.responseId)}
                          className="px-2 py-1.5 rounded-lg text-blue-700 hover:bg-blue-50 text-xs font-semibold whitespace-nowrap shrink-0"
                          title="पढ़ा गया मार्क करें"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : subView === 'individual' && currentIndividual ? (
        /* ==================== SUB-VIEW 2: GOOGLE FORMS INDIVIDUAL 1 / N ==================== */
        <div className="bg-white border border-slate-200 border-t-4 border-t-blue-600 rounded-xl overflow-hidden">
          {/* Pagination Header */}
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={individualIdx <= 0}
                onClick={() => {
                  const next = Math.max(0, individualIdx - 1);
                  setIndividualIdx(next);
                  const target = filteredResponses[next];
                  if (target && !target.seenByAdmin) onMarkSeen(target.responseId);
                }}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700"
                title="पिछला रिस्पॉन्स"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={individualIdx}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setIndividualIdx(next);
                  const target = filteredResponses[next];
                  if (target && !target.seenByAdmin) onMarkSeen(target.responseId);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 max-w-[240px] sm:max-w-[340px] tabular-nums"
              >
                {filteredResponses.map((r, i) => (
                  <option key={r.responseId} value={i}>
                    {i + 1} / {filteredResponses.length} — {r.name} ({r.responseId})
                    {!r.seenByAdmin ? ' • NEW' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={individualIdx >= filteredResponses.length - 1}
                onClick={() => {
                  const next = Math.min(filteredResponses.length - 1, individualIdx + 1);
                  setIndividualIdx(next);
                  const target = filteredResponses[next];
                  if (target && !target.seenByAdmin) onMarkSeen(target.responseId);
                }}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700"
                title="अगला रिस्पॉन्स"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {renderStatusText(currentIndividual.verificationStatus)}
              {!currentIndividual.seenByAdmin && (
                <button
                  type="button"
                  onClick={() => onMarkSeen(currentIndividual.responseId)}
                  className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold whitespace-nowrap shrink-0"
                >
                  पढ़ा मार्क करें
                </button>
              )}
              {currentIndividual.verificationStatus !== 'approved' && (
                <button
                  type="button"
                  onClick={() => onApproveMember(currentIndividual.memberId)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>अप्रूव करें</span>
                </button>
              )}
              {currentIndividual.verificationStatus !== 'rejected' && (
                <button
                  type="button"
                  onClick={() =>
                    onRejectMember({
                      memberId: currentIndividual.memberId,
                      name: currentIndividual.name,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>रिजेक्ट करें</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpen360Audit(currentIndividual.memberId)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                360° प्रोफ़ाइल
              </button>
            </div>
          </div>

          {/* Two-column Q&A Form + Payment Screenshot */}
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="lg:col-span-7 divide-y divide-slate-100 text-xs">
              {[
                { q: 'Response ID', a: currentIndividual.responseId, mono: true },
                {
                  q: 'सबमिशन प्रकार व समय',
                  a: `${SUBMISSION_TYPE_LABEL[currentIndividual.submissionType] || currentIndividual.submissionType} · ${formatDateTime(currentIndividual.submittedAt)}`,
                },
                { q: 'Member ID (लॉगिन आईडी)', a: currentIndividual.memberId, mono: true },
                { q: 'सदस्य का पूरा नाम', a: currentIndividual.name, bold: true },
                { q: 'मोबाइल नंबर (10 अंक)', a: currentIndividual.phone, mono: true },
                { q: 'ईमेल पता', a: currentIndividual.email },
                {
                  q: 'स्पॉन्सर विवरण',
                  a: `${currentIndividual.sponsorId}${currentIndividual.sponsorName ? ` (${currentIndividual.sponsorName})` : ''}`,
                  mono: true,
                },
                {
                  q: 'चयनित प्लान व शुल्क',
                  a: `${currentIndividual.planName} · ₹${currentIndividual.planAmount}`,
                  bold: true,
                },
                {
                  q: 'कमाई प्राप्त करने का पता (UPI / Bank)',
                  a: `${currentIndividual.paymentAddress || '—'} (${currentIndividual.accountHolderType === 'parent' ? 'माता/पिता का खाता' : 'स्वयं का खाता'})`,
                },
                {
                  q: 'UTR / ट्रांजैक्शन नंबर',
                  a: currentIndividual.utrNumber || 'दर्ज नहीं किया गया',
                  mono: true,
                },
                {
                  q: 'डिवाइस व स्रोत होस्ट',
                  a:
                    [currentIndividual.deviceSummary, currentIndividual.sourceHost]
                      .filter(Boolean)
                      .join(' · ') || '—',
                },
              ].map((row) => (
                <div
                  key={row.q}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                >
                  <span className="text-slate-500 font-semibold">{row.q}</span>
                  <span
                    className={`text-slate-900 tabular-nums sm:text-right break-all ${
                      row.mono ? 'font-mono font-bold' : row.bold ? 'font-extrabold' : 'font-medium'
                    }`}
                  >
                    {row.a}
                  </span>
                </div>
              ))}

              {currentIndividual.verificationStatus === 'rejected' &&
                currentIndividual.rejectionReason && (
                  <div className="px-5 py-3 bg-rose-50 text-rose-800">
                    <span className="font-bold">अस्वीकृति कारण: </span>
                    <span>{currentIndividual.rejectionReason}</span>
                  </div>
                )}
            </div>

            {/* Right: Payment Proof Preview */}
            <div className="lg:col-span-5 p-5 bg-slate-50/60 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  <span>संलग्न पेमेंट स्क्रीनशॉट</span>
                </p>
                {(() => {
                  const shot = resolveScreenshot(currentIndividual);
                  if (!shot) {
                    return (
                      <div className="border border-dashed border-slate-300 rounded-xl p-10 text-center text-xs text-slate-400 bg-white">
                        इस रिस्पॉन्स में स्क्रीनशॉट उपलब्ध नहीं है
                      </div>
                    );
                  }
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl p-2 space-y-2">
                      <img
                        src={shot}
                        alt={`Payment proof for ${currentIndividual.name}`}
                        onClick={() =>
                          onPreviewScreenshot(
                            shot,
                            `${currentIndividual.name} (${currentIndividual.memberId})`
                          )
                        }
                        className="w-full max-h-[340px] object-contain rounded-lg cursor-zoom-in bg-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewScreenshot(
                            shot,
                            `${currentIndividual.name} (${currentIndividual.memberId})`
                          )
                        }
                        className="w-full py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        फ़ुल स्क्रीन ज़ूम देखें
                      </button>
                    </div>
                  );
                })()}
              </div>
              <p className="text-[11px] text-slate-500">
                स्थिति:{' '}
                {currentIndividual.seenByAdmin
                  ? `पढ़ा गया${currentIndividual.seenAt ? ` (${formatDateTime(currentIndividual.seenAt)})` : ''}`
                  : 'अभी अपठित'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== SUB-VIEW 3: GOOGLE SHEETS STYLE TABLE ==================== */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2.5 whitespace-nowrap">Response ID</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">समय</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">सदस्य · ID</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">मोबाइल · ईमेल</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">स्पॉन्सर</th>
                  <th className="px-3 py-2.5 whitespace-nowrap text-right">राशि</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">UTR / प्रूफ</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">स्टेटस</th>
                  <th className="px-3 py-2.5 whitespace-nowrap text-right">कार्रवाई</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredResponses.map((r) => {
                  const shot = resolveScreenshot(r);
                  return (
                    <tr
                      key={r.responseId}
                      className={`hover:bg-slate-50 transition-colors ${
                        !r.seenByAdmin ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {!r.seenByAdmin && (
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-600 mr-1.5 align-middle" />
                        )}
                        {r.responseId}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                        {formatDateTime(r.submittedAt)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{r.name}</div>
                        <div className="font-mono text-[11px] text-blue-700">{r.memberId}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-800">{r.phone}</div>
                        <div className="text-[11px] text-slate-500 max-w-[170px] truncate">
                          {r.email}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {r.sponsorId}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-900 text-right whitespace-nowrap">
                        ₹{r.planAmount}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-slate-700">
                            {r.utrNumber || '—'}
                          </span>
                          {shot && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewScreenshot(shot, `${r.name} (${r.memberId})`)
                              }
                              className="text-blue-600 hover:text-blue-800"
                              title="स्क्रीनशॉट देखें"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {renderStatusText(r.verificationStatus)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {r.verificationStatus !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => onApproveMember(r.memberId)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              अप्रूव
                            </button>
                          )}
                          {r.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => onRejectMember({ memberId: r.memberId, name: r.name })}
                              className="px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                            >
                              रिजेक्ट
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openInIndividual(r)}
                            className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
                          >
                            देखें
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
