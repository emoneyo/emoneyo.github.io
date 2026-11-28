import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Users,
  Search,
  UserPlus,
  UserCheck,
  UserMinus,
  Heart,
  Image as ImageIcon,
  Video,
  ExternalLink,
  Send,
  Plus,
  Eye,
  X,
  Check,
  ShieldAlert,
  Sparkles,
  AtSign,
  Edit3,
  ArrowLeft,
  BadgeCheck,
  Clock,
  Globe,
  Hash,
} from 'lucide-react';
import {
  User,
  DirectMessage,
  SocialGroup,
  GroupMessage,
  SocialPost,
  AvatarFrameType,
} from '../types';
import { LiveAvatarFrame } from './LiveAvatarFrame';
import { api } from '../services/api';

interface IoisSocialHubProps {
  currentUser: User;
  onUpdateUser: (user: User) => void;
  initialSubTab?: 'feed' | 'explore' | 'friends' | 'dm' | 'groups';
  initialChatTargetId?: string;
  initialGroupId?: string;
}

export const IoisSocialHub: React.FC<IoisSocialHubProps> = ({
  currentUser,
  onUpdateUser,
  initialSubTab = 'feed',
  initialChatTargetId,
  initialGroupId,
}) => {
  const [subTab, setSubTab] = useState<'feed' | 'explore' | 'friends' | 'dm' | 'groups'>(initialSubTab);

  // Sync external navigation triggers from Dashboard Notifications
  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Global Media Zoom Modal
  const [zoomMedia, setZoomMedia] = useState<{ type: 'image' | 'video'; url: string } | null>(null);

  // ==================== 1. FEED & POSTS STATE ====================
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [postText, setPostText] = useState('');
  const [postImage, setPostImage] = useState('');
  const [postVideo, setPostVideo] = useState('');
  const [postLink, setPostLink] = useState('');
  const [showPostLink, setShowPostLink] = useState(false);
  const [isPublishingPost, setIsPublishingPost] = useState(false);
  const postImageRef = useRef<HTMLInputElement | null>(null);
  const postVideoRef = useRef<HTMLInputElement | null>(null);

  // ==================== 2. EXPLORE & MEMBER PROFILE STATE ====================
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [viewedProfileData, setViewedProfileData] = useState<{
    profile: any;
    friendStatus: string;
    posts: SocialPost[];
  } | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  // Username & Bio inline edit on own social profile
  const [editingHandle, setEditingHandle] = useState(false);
  const [handleInput, setHandleInput] = useState(currentUser.username || '');
  const [bioInput, setBioInput] = useState(currentUser.bio || '');
  const [handleError, setHandleError] = useState('');
  const [isSavingHandle, setIsSavingHandle] = useState(false);

  // ==================== 3. FRIENDS STATE ====================
  const [friendsData, setFriendsData] = useState<{
    friends: any[];
    incomingRequests: any[];
    outgoingRequests: any[];
  }>({ friends: [], incomingRequests: [], outgoingRequests: [] });

  // ==================== 4. 1-ON-1 DIRECT CHAT STATE ====================
  const [dmPartners, setDmPartners] = useState<any[]>([]);
  const [activeDmPartner, setActiveDmPartner] = useState<any | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([]);
  const [dmInput, setDmInput] = useState('');
  const [dmImage, setDmImage] = useState('');
  const [dmVideo, setDmVideo] = useState('');
  const [dmLink, setDmLink] = useState('');
  const [showDmLink, setShowDmLink] = useState(false);
  const [isSendingDm, setIsSendingDm] = useState(false);
  const [dmSearchQuery, setDmSearchQuery] = useState('');
  const dmImageRef = useRef<HTMLInputElement | null>(null);
  const dmVideoRef = useRef<HTMLInputElement | null>(null);

  // ==================== 5. GROUP CHAT STATE ====================
  const [groups, setGroups] = useState<Array<SocialGroup & { lastMessage?: string; lastTimestamp?: string; unreadCount?: number }>>([]);
  const [activeGroup, setActiveGroup] = useState<SocialGroup | null>(null);
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>([]);
  const [groupInput, setGroupInput] = useState('');
  const [groupImage, setGroupImage] = useState('');
  const [groupVideo, setGroupVideo] = useState('');
  const [groupLink, setGroupLink] = useState('');
  const [showGroupLink, setShowGroupLink] = useState(false);
  const [isSendingGroupMsg, setIsSendingGroupMsg] = useState(false);
  const groupImageRef = useRef<HTMLInputElement | null>(null);
  const groupVideoRef = useRef<HTMLInputElement | null>(null);

  // Create Group Modal & Manage Members
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupEmoji, setNewGroupEmoji] = useState('💬');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [allKnownMembers, setAllKnownMembers] = useState<any[]>([]);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [showGroupMembersDrawer, setShowGroupMembersDrawer] = useState(false);

  // Helpers to read file as DataURL
  const readMediaFile = (file: File | undefined, cb: (url: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => cb(reader.result as string);
    reader.readAsDataURL(file);
  };

  // ==================== DATA LOADERS ====================
  const loadFeed = async () => {
    setIsLoadingPosts(true);
    try {
      const res = await api.getSocialPosts();
      if (res.success && Array.isArray(res.posts)) {
        setPosts(res.posts);
      }
    } catch {
      // keep existing
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const loadDirectory = async (q = '') => {
    setIsSearchingUsers(true);
    try {
      const res = await api.searchSocialUsers(q, currentUser.memberId);
      if (res.success && Array.isArray(res.users)) {
        setSearchResults(res.users);
        if (!q) setAllKnownMembers(res.users);
      }
    } catch {
      // ignore
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const loadFriends = async () => {
    try {
      const res = await api.getFriends(currentUser.memberId);
      if (res.success) {
        setFriendsData({
          friends: res.friends || [],
          incomingRequests: res.incomingRequests || [],
          outgoingRequests: res.outgoingRequests || [],
        });
      }
    } catch {
      // ignore
    }
  };

  const loadGroups = async () => {
    try {
      const res = await api.getGroups(currentUser.memberId);
      if (res.success && Array.isArray(res.groups)) {
        setGroups(res.groups);
      }
    } catch {
      // ignore
    }
  };

  const openMemberProfile = async (identifier: string) => {
    setIsLoadingProfile(true);
    setSubTab('explore');
    setProfileNotice('');
    try {
      const res = await api.getSocialProfile(identifier, currentUser.memberId);
      if (res.success && res.profile) {
        setViewedProfileData({
          profile: res.profile,
          friendStatus: res.friendStatus || 'none',
          posts: res.posts || [],
        });
        if (res.profile.memberId === currentUser.memberId) {
          setHandleInput(res.profile.username || '');
          setBioInput(res.profile.bio || '');
        }
      } else {
        setProfileNotice(res.message || 'प्रोफ़ाइल नहीं मिली।');
      }
    } catch {
      setProfileNotice('प्रोफ़ाइल लोड करने में समस्या आई।');
    } finally {
      setIsLoadingProfile(false);
    }
  };

  // Load DM conversation partners (Friends + Directory + Notification Senders)
  const loadDmPartnersAndStats = async () => {
    try {
      const [dirRes, notifRes, friendsRes] = await Promise.all([
        api.searchSocialUsers(dmSearchQuery, currentUser.memberId),
        api.getSocialNotifications(currentUser.memberId),
        api.getFriends(currentUser.memberId),
      ]);

      const unreadMap = new Map<string, { count: number; lastMessage: string; lastTimestamp: string }>();
      if (notifRes?.success && Array.isArray(notifRes.dmSenders)) {
        notifRes.dmSenders.forEach((s) => unreadMap.set(s.senderId.toUpperCase(), s));
      }

      const friendIds = new Set((friendsRes?.friends || []).map((f: any) => f.memberId.toUpperCase()));
      const list = (dirRes?.users || [])
        .filter((u: any) => u.memberId.toUpperCase() !== currentUser.memberId.toUpperCase())
        .map((u: any) => {
          const unread = unreadMap.get(u.memberId.toUpperCase());
          const isFriend = friendIds.has(u.memberId.toUpperCase());
          const isSponsor = u.memberId.toUpperCase() === (currentUser.sponsorId || '').toUpperCase();
          return {
            ...u,
            isFriend,
            isSponsor,
            unreadCount: unread?.count || 0,
            lastMessage: unread?.lastMessage || '',
          };
        })
        .sort((a: any, b: any) => {
          if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
          if (a.isFriend !== b.isFriend) return a.isFriend ? -1 : 1;
          if (a.isSponsor !== b.isSponsor) return a.isSponsor ? -1 : 1;
          return 0;
        });

      setDmPartners(list);
      if (allKnownMembers.length === 0 && dirRes?.users) {
        setAllKnownMembers(dirRes.users);
      }
    } catch {
      // ignore
    }
  };

  const loadDmThread = async (partnerId: string) => {
    try {
      const res = await api.getDirectMessages(currentUser.memberId, partnerId);
      if (res.success && Array.isArray(res.messages)) {
        setDmMessages(res.messages);
        await api.markDmRead(currentUser.memberId, partnerId);
      }
    } catch {
      // ignore
    }
  };

  const loadGroupThread = async (groupId: string) => {
    try {
      const res = await api.getGroupMessages(groupId);
      if (res.success && Array.isArray(res.messages)) {
        setGroupMessages(res.messages);
        await api.markGroupRead(groupId, currentUser.memberId);
      }
    } catch {
      // ignore
    }
  };

  // Initial loads
  useEffect(() => {
    loadFeed();
    loadDirectory('');
    loadFriends();
    loadGroups();
    loadDmPartnersAndStats();
  }, [currentUser.memberId]);

  // Handle deep links from Dashboard Notifications (specific DM user or Group)
  useEffect(() => {
    if (initialChatTargetId) {
      setSubTab('dm');
      api.getSocialProfile(initialChatTargetId, currentUser.memberId).then((res) => {
        if (res.success && res.profile) {
          setActiveDmPartner(res.profile);
          loadDmThread(res.profile.memberId);
        }
      });
    }
  }, [initialChatTargetId]);

  useEffect(() => {
    if (initialGroupId && groups.length > 0) {
      const found = groups.find((g) => g.id === initialGroupId);
      if (found) {
        setSubTab('groups');
        setActiveGroup(found);
        loadGroupThread(found.id);
      }
    }
  }, [initialGroupId, groups.length]);

  // Live 4s polling while user is in DM or Group or Friends
  useEffect(() => {
    const interval = setInterval(() => {
      if (subTab === 'dm') {
        loadDmPartnersAndStats();
        if (activeDmPartner) loadDmThread(activeDmPartner.memberId);
      } else if (subTab === 'groups') {
        loadGroups();
        if (activeGroup) loadGroupThread(activeGroup.id);
      } else if (subTab === 'friends') {
        loadFriends();
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [subTab, activeDmPartner?.memberId, activeGroup?.id, currentUser.memberId]);

  // ==================== ACTION HANDLERS ====================
  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && !postImage && !postVideo && !postLink.trim()) return;
    setIsPublishingPost(true);
    try {
      const res = await api.createSocialPost({
        authorId: currentUser.memberId,
        text: postText.trim(),
        imageUrl: postImage || undefined,
        videoUrl: postVideo || undefined,
        linkUrl: postLink.trim() || undefined,
      });
      if (res.success && res.post) {
        setPosts((prev) => [res.post!, ...prev]);
        setPostText('');
        setPostImage('');
        setPostVideo('');
        setPostLink('');
        setShowPostLink(false);
      }
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    try {
      const res = await api.togglePostLike(postId, currentUser.memberId);
      if (res.success) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likes: res.likes } : p)));
        if (viewedProfileData) {
          setViewedProfileData((prev) =>
            prev
              ? {
                  ...prev,
                  posts: prev.posts.map((p) => (p.id === postId ? { ...p, likes: res.likes } : p)),
                }
              : null
          );
        }
      }
    } catch {
      // ignore
    }
  };

  const handleFriendAction = async (targetId: string, action: 'send' | 'accept' | 'reject' | 'cancel' | 'remove') => {
    try {
      if (action === 'send') {
        await api.sendFriendRequest(currentUser.memberId, targetId);
      } else if (action === 'remove') {
        await api.removeFriend(currentUser.memberId, targetId);
      } else {
        await api.respondFriendRequest(currentUser.memberId, targetId, action);
      }
      await loadFriends();
      if (viewedProfileData && viewedProfileData.profile.memberId === targetId) {
        await openMemberProfile(targetId);
      }
    } catch {
      // ignore
    }
  };

  const handleSaveUsernameAndBio = async (e: React.FormEvent) => {
    e.preventDefault();
    setHandleError('');
    setIsSavingHandle(true);
    try {
      const uRes = await api.updateUsername(currentUser.memberId, handleInput);
      if (!uRes.success) {
        setHandleError(uRes.message || 'यूजरनेम अपडेट नहीं हो सका।');
        setIsSavingHandle(false);
        return;
      }
      const bRes = await api.updateProfile(currentUser.memberId, { bio: bioInput });
      if (bRes.success && bRes.user) {
        onUpdateUser(bRes.user);
        setEditingHandle(false);
        openMemberProfile(bRes.user.memberId);
      } else if (uRes.user) {
        onUpdateUser(uRes.user);
        setEditingHandle(false);
        openMemberProfile(uRes.user.memberId);
      }
    } catch {
      setHandleError('नेटवर्क समस्या आई।');
    } finally {
      setIsSavingHandle(false);
    }
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDmPartner) return;
    if (!dmInput.trim() && !dmImage && !dmVideo && !dmLink.trim()) return;
    setIsSendingDm(true);
    try {
      const res = await api.sendDirectMessage({
        fromMemberId: currentUser.memberId,
        toMemberId: activeDmPartner.memberId,
        text: dmInput.trim() || (dmImage ? '📷 फोटो' : dmVideo ? '🎥 वीडियो' : '🔗 लिंक'),
        imageUrl: dmImage || undefined,
        videoUrl: dmVideo || undefined,
        linkUrl: dmLink.trim() || undefined,
      });
      if (res.success && res.message) {
        setDmMessages((prev) => [...prev, res.message!]);
        setDmInput('');
        setDmImage('');
        setDmVideo('');
        setDmLink('');
        setShowDmLink(false);
      }
    } finally {
      setIsSendingDm(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setIsCreatingGroup(true);
    try {
      const res = await api.createGroup({
        name: newGroupName.trim(),
        description: newGroupDesc.trim(),
        avatarEmoji: newGroupEmoji,
        createdBy: currentUser.memberId,
        members: selectedGroupMembers,
      });
      if (res.success && res.group) {
        setShowCreateGroupModal(false);
        setNewGroupName('');
        setNewGroupDesc('');
        setSelectedGroupMembers([]);
        await loadGroups();
        setActiveGroup(res.group);
        loadGroupThread(res.group.id);
      }
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const handleSendGroupMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    if (!groupInput.trim() && !groupImage && !groupVideo && !groupLink.trim()) return;
    setIsSendingGroupMsg(true);
    try {
      const res = await api.sendGroupMessage(activeGroup.id, {
        senderId: currentUser.memberId,
        text: groupInput.trim() || (groupImage ? '📷 फोटो' : groupVideo ? '🎥 वीडियो' : '🔗 लिंक'),
        imageUrl: groupImage || undefined,
        videoUrl: groupVideo || undefined,
        linkUrl: groupLink.trim() || undefined,
      });
      if (res.success && res.message) {
        setGroupMessages((prev) => [...prev, res.message!]);
        setGroupInput('');
        setGroupImage('');
        setGroupVideo('');
        setGroupLink('');
        setShowGroupLink(false);
      }
    } finally {
      setIsSendingGroupMsg(false);
    }
  };

  const totalPendingRequests = friendsData.incomingRequests.length;
  const totalUnreadDmBadge = dmPartners.reduce((sum, p) => sum + (p.unreadCount || 0), 0);
  const totalUnreadGroupBadge = groups.reduce((sum, g) => sum + (g.unreadCount || 0), 0);

  return (
    <div className="mt-4 space-y-3 min-w-0">
      {/* IOIS CHAT & HELP BRAND HEADER BANNER */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white rounded-3xl p-4 sm:p-5 border border-blue-500/30 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                OFFICIAL NETWORK
              </span>
              <h3 className="text-base sm:text-xl font-black tracking-tight flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>IOIS CHAT & HELP</span>
              </h3>
            </div>
            <p className="text-[11px] sm:text-xs text-blue-100 mt-1 safe-wrap">
              @यूजरनेम प्रोफ़ाइल, फ्रेंड नेटवर्क, फोटो/वीडियो/लिंक चैट, ग्रुप चैट और प्रोफ़ाइल व्यूज़ — सब कुछ एक ही स्थान पर।
            </p>
          </div>

          <button
            type="button"
            onClick={() => openMemberProfile(currentUser.memberId)}
            className="self-start sm:self-auto px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-xs font-black flex items-center gap-2 shrink-0 transition-all active:scale-95"
          >
            <Eye className="w-3.5 h-3.5 text-amber-300" />
            <span>मेरी प्रोफ़ाइल (@{currentUser.username || currentUser.memberId})</span>
          </button>
        </div>

        {/* Sub-Tabs Navigation */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSubTab('feed')}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
              subTab === 'feed'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-white/10 text-blue-100 hover:bg-white/20'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>सोशल फीड</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('explore');
              setViewedProfileData(null);
              loadDirectory(searchQuery);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
              subTab === 'explore'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-white/10 text-blue-100 hover:bg-white/20'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>खोजें / प्रोफ़ाइल</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('friends');
              loadFriends();
            }}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
              subTab === 'friends'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-white/10 text-blue-100 hover:bg-white/20'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>मित्र ({friendsData.friends.length})</span>
            {totalPendingRequests > 0 && (
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                {totalPendingRequests}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('dm');
              loadDmPartnersAndStats();
            }}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
              subTab === 'dm'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-white/10 text-blue-100 hover:bg-white/20'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>प्राइवेट चैट</span>
            {totalUnreadDmBadge > 0 && (
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full animate-pulse">
                {totalUnreadDmBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTab('groups');
              loadGroups();
            }}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
              subTab === 'groups'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-white/10 text-blue-100 hover:bg-white/20'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span>ग्रुप चैट ({groups.length})</span>
            {totalUnreadGroupBadge > 0 && (
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full animate-pulse">
                {totalUnreadGroupBadge}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Security Notice Banner */}
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-[11px] sm:text-xs text-rose-900 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <p className="leading-snug safe-wrap">
          <strong>सुरक्षा चेतावनी:</strong> अपना पासवर्ड, OTP या PIN किसी के साथ भी शेयर न करें — ऑफिशियल टीम, एडमिन, स्पॉन्सर या किसी भी अधिकारी के साथ भी नहीं। ऑफिशियल हेल्पलाइन पर भी पासवर्ड/पिन कभी न बताएं।
        </p>
      </div>

      {/* ==================== TAB 1: SOCIAL FEED & COMPOSER ==================== */}
      {subTab === 'feed' && (
        <div className="space-y-4">
          {/* Post Composer */}
          <form onSubmit={handlePublishPost} className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-start gap-3">
              <LiveAvatarFrame
                frame={currentUser.avatarFrame || 'rainbow_vortex'}
                profilePic={currentUser.profilePic}
                name={currentUser.name}
                size="xs"
              />
              <textarea
                rows={2}
                placeholder={`@${currentUser.username || currentUser.memberId}, आज क्या अपडेट साझा करना चाहते हैं?`}
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                className="flex-1 min-w-0 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-medium focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden resize-none"
              />
            </div>

            {(postImage || postVideo || showPostLink) && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                {postImage && (
                  <div className="relative">
                    <img src={postImage} alt="Preview" className="w-16 h-16 rounded-xl object-cover border" />
                    <button
                      type="button"
                      onClick={() => setPostImage('')}
                      className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {postVideo && (
                  <div className="flex items-center gap-1.5 bg-purple-100 text-purple-900 px-3 py-1.5 rounded-xl text-xs font-bold">
                    <Video className="w-4 h-4" />
                    <span>वीडियो संलग्न</span>
                    <button type="button" onClick={() => setPostVideo('')} className="text-rose-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {showPostLink && (
                  <input
                    type="url"
                    placeholder="https://... लिंक पेस्ट करें"
                    value={postLink}
                    onChange={(e) => setPostLink(e.target.value)}
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
                  />
                )}
              </div>
            )}

            <input
              ref={postImageRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => readMediaFile(e.target.files?.[0], setPostImage)}
            />
            <input
              ref={postVideoRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => readMediaFile(e.target.files?.[0], setPostVideo)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => postImageRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>फोटो</span>
                </button>
                <button
                  type="button"
                  onClick={() => postVideoRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold flex items-center gap-1"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>वीडियो</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPostLink((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>लिंक</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isPublishingPost || (!postText.trim() && !postImage && !postVideo && !postLink.trim())}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isPublishingPost ? 'पोस्ट हो रहा...' : 'पोस्ट प्रकाशित करें'}</span>
              </button>
            </div>
          </form>

          {/* Feed Stream */}
          {isLoadingPosts && posts.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs font-semibold text-slate-500 border border-slate-200">
              IOIS फीड लोड हो रहा है...
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs font-semibold text-slate-500 border border-slate-200">
              अभी कोई पोस्ट नहीं है। ऊपर से पहली पोस्ट साझा करें!
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => {
                const isLiked = (post.likes || []).includes(currentUser.memberId);
                return (
                  <div key={post.id} className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                    {/* Post Author Header */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openMemberProfile(post.authorId)}
                        className="flex items-center gap-2.5 text-left min-w-0 group"
                      >
                        <LiveAvatarFrame
                          frame={post.authorFrame || 'rainbow_vortex'}
                          profilePic={post.authorPic}
                          name={post.authorName}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-black text-slate-900 group-hover:text-blue-700 truncate">
                            {post.authorName}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 truncate">
                            @{post.authorUsername || post.authorId} • {new Date(post.createdAt).toLocaleString('hi-IN')}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => openMemberProfile(post.authorId)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 rounded-lg text-[10px] font-bold shrink-0"
                      >
                        प्रोफ़ाइल देखें
                      </button>
                    </div>

                    {post.text && (
                      <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap safe-wrap leading-relaxed">
                        {post.text}
                      </p>
                    )}

                    {post.imageUrl && (
                      <img
                        src={post.imageUrl}
                        alt="Post attachment"
                        onClick={() => setZoomMedia({ type: 'image', url: post.imageUrl! })}
                        className="w-full max-h-80 object-cover rounded-2xl border border-slate-200 cursor-pointer"
                      />
                    )}

                    {post.videoUrl && (
                      <video
                        src={post.videoUrl}
                        controls
                        className="w-full max-h-80 rounded-2xl bg-black border border-slate-300"
                        preload="metadata"
                      />
                    )}

                    {post.linkUrl && (
                      <a
                        href={post.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-200 break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[240px] sm:max-w-md">{post.linkUrl}</span>
                      </a>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(post.id)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                          isLiked
                            ? 'bg-rose-50 text-rose-600 border border-rose-200'
                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-600 text-rose-600' : ''}`} />
                        <span>लाइक ({post.likes?.length || 0})</span>
                      </button>

                      {post.authorId !== currentUser.memberId && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubTab('dm');
                            setActiveDmPartner({
                              memberId: post.authorId,
                              name: post.authorName,
                              username: post.authorUsername,
                              profilePic: post.authorPic,
                              avatarFrame: post.authorFrame,
                            });
                            loadDmThread(post.authorId);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>मैसेज करें</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: EXPLORE DIRECTORY & MEMBER PROFILE PAGE ==================== */}
      {subTab === 'explore' && (
        <div className="space-y-4">
          {/* Search Bar by @username / Member ID / Sponsor ID / Name */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setViewedProfileData(null);
              loadDirectory(searchQuery);
            }}
            className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-wrap sm:flex-nowrap gap-2"
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="@यूजरनेम, मेंबर आईडी, स्पॉन्सर आईडी या नाम से खोजें..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shrink-0"
            >
              खोजें
            </button>
          </form>

          {profileNotice && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-xs font-bold text-amber-900">
              {profileNotice}
            </div>
          )}

          {isLoadingProfile ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs font-semibold text-slate-500 border border-slate-200">
              प्रोफ़ाइल लोड हो रही है...
            </div>
          ) : viewedProfileData ? (
            /* FULL MEMBER PROFILE VIEW */
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setViewedProfileData(null)}
                className="inline-flex items-center gap-1.5 text-xs font-black text-blue-700 hover:underline bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>सभी सदस्यों की सूची पर वापस जाएं</span>
              </button>

              {(() => {
                const p = viewedProfileData.profile;
                const isSelf = viewedProfileData.friendStatus === 'self';
                return (
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden">
                    {/* Cover Banner */}
                    <div className={`h-28 sm:h-36 bg-gradient-to-r ${p.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800'} relative`}>
                      <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-xs text-white px-3 py-1 rounded-full text-[11px] font-black flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-amber-300" />
                        <span>{p.profileViewsCount || 0} प्रोफ़ाइल व्यूज़</span>
                      </div>
                    </div>

                    {/* Profile Avatar + Info */}
                    <div className="px-4 sm:px-6 pb-5 -mt-12 relative z-10">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="flex items-end gap-3.5">
                          <LiveAvatarFrame
                            frame={p.avatarFrame || 'rainbow_vortex'}
                            profilePic={p.profilePic}
                            name={p.name}
                            size="lg"
                          />
                          <div className="pb-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-lg sm:text-xl font-black text-slate-900 truncate">{p.name}</h3>
                              {p.verificationStatus === 'approved' && (
                                <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs font-mono font-bold text-indigo-700 flex items-center gap-1">
                              <AtSign className="w-3 h-3" />
                              <span>{p.username || p.memberId}</span>
                              <span className="text-slate-400">•</span>
                              <span className="text-slate-600">{p.memberId}</span>
                            </p>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                          {isSelf ? (
                            <button
                              type="button"
                              onClick={() => setEditingHandle((v) => !v)}
                              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl flex items-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>@यूजरनेम व बायो बदलें</span>
                            </button>
                          ) : (
                            <>
                              {viewedProfileData.friendStatus === 'friend' && (
                                <button
                                  type="button"
                                  onClick={() => handleFriendAction(p.memberId, 'remove')}
                                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-black text-xs rounded-xl flex items-center gap-1.5"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span>फ्रेंड हटाएं</span>
                                </button>
                              )}
                              {viewedProfileData.friendStatus === 'none' && (
                                <button
                                  type="button"
                                  onClick={() => handleFriendAction(p.memberId, 'send')}
                                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl flex items-center gap-1.5"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>फ्रेंड जोड़ें</span>
                                </button>
                              )}
                              {viewedProfileData.friendStatus === 'request_sent' && (
                                <button
                                  type="button"
                                  onClick={() => handleFriendAction(p.memberId, 'cancel')}
                                  className="px-3.5 py-2 bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs rounded-xl flex items-center gap-1.5"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>रिक्वेस्ट रद्द करें</span>
                                </button>
                              )}
                              {viewedProfileData.friendStatus === 'request_received' && (
                                <button
                                  type="button"
                                  onClick={() => handleFriendAction(p.memberId, 'accept')}
                                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl flex items-center gap-1.5"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>रिक्वेस्ट स्वीकार करें</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setSubTab('dm');
                                  setActiveDmPartner(p);
                                  loadDmThread(p.memberId);
                                }}
                                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs rounded-xl flex items-center gap-1.5"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>IOIS Chat पर मैसेज करें</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Own Profile Handle & Bio Inline Form */}
                      {isSelf && editingHandle && (
                        <form onSubmit={handleSaveUsernameAndBio} className="mt-4 p-4 bg-blue-50 rounded-2xl border border-blue-200 space-y-3">
                          <h4 className="text-xs font-black text-blue-950">अपना अनूठा @यूजरनेम और प्रोफ़ाइल बायो सेट करें</h4>
                          {handleError && <p className="text-xs text-rose-600 font-bold">{handleError}</p>}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">@यूजरनेम (a-z, 0-9, _)</label>
                              <input
                                type="text"
                                required
                                value={handleInput}
                                onChange={(e) => setHandleInput(e.target.value)}
                                placeholder="rahul_emo"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">प्रोफ़ाइल बायो (Bio)</label>
                              <input
                                type="text"
                                value={bioInput}
                                onChange={(e) => setBioInput(e.target.value)}
                                placeholder="EmoneyO सदस्य..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                              />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              disabled={isSavingHandle}
                              className="px-4 py-2 bg-blue-600 text-white font-black text-xs rounded-xl"
                            >
                              {isSavingHandle ? 'सहेज रहे...' : 'सहेजें'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingHandle(false)}
                              className="px-3 py-2 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl bg-white"
                            >
                              बंद करें
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Bio & Meta Stats */}
                      <p className="mt-3 text-xs sm:text-sm text-slate-700 font-medium safe-wrap">
                        {p.bio || 'EmoneyO व IOIS CHAT & HELP सदस्य'}
                      </p>

                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-500 font-bold block">प्लान</span>
                          <span className="font-black text-slate-900 text-xs truncate block">{p.planName}</span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-500 font-bold block">स्पॉन्सर ID</span>
                          <span className="font-mono font-black text-blue-700 text-xs truncate block">{p.sponsorId}</span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-500 font-bold block">मित्र संख्या</span>
                          <span className="font-black text-emerald-700 text-xs">{p.friendsCount || 0} मित्र</span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-500 font-bold block">प्रोफ़ाइल व्यूज़</span>
                          <span className="font-black text-amber-700 text-xs">{p.profileViewsCount || 0} बार देखा गया</span>
                        </div>
                      </div>

                      {/* Own Profile: Who Viewed My Profile */}
                      {isSelf && (
                        <div className="mt-4 bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200 space-y-2">
                          <h4 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                            <Eye className="w-4 h-4 text-amber-600" />
                            <span>मेरी प्रोफ़ाइल किस-किस ने देखी ({p.profileViewsCount || 0} कुल व्यूज़)</span>
                          </h4>
                          {(!p.profileViewers || p.profileViewers.length === 0) ? (
                            <p className="text-[11px] text-amber-800">अभी तक किसी अन्य सदस्य ने आपकी प्रोफ़ाइल विज़िट नहीं की है।</p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                              {p.profileViewers.map((v: any, idx: number) => (
                                <button
                                  key={`${v.viewerId}-${idx}`}
                                  type="button"
                                  onClick={() => openMemberProfile(v.viewerId)}
                                  className="flex items-center gap-2.5 p-2 bg-white rounded-xl border border-amber-200 hover:border-blue-400 text-left"
                                >
                                  <LiveAvatarFrame
                                    frame={v.viewerFrame || 'rainbow_vortex'}
                                    profilePic={v.viewerPic}
                                    name={v.viewerName}
                                    size="xs"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 truncate">{v.viewerName}</p>
                                    <p className="text-[10px] text-slate-500 font-mono truncate">
                                      @{v.viewerUsername || v.viewerId} • {new Date(v.timestamp).toLocaleDateString('hi-IN')}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Member Posts */}
              {viewedProfileData.posts.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-slate-700 uppercase px-1">प्रोफ़ाइल पोस्ट्स ({viewedProfileData.posts.length})</h4>
                  {viewedProfileData.posts.map((post) => (
                    <div key={post.id} className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
                      {post.text && <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap">{post.text}</p>}
                      {post.imageUrl && (
                        <img src={post.imageUrl} alt="" className="max-h-64 rounded-xl object-cover" />
                      )}
                      <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          className="flex items-center gap-1 font-bold text-rose-600"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>लाइक ({post.likes?.length || 0})</span>
                        </button>
                        <span>{new Date(post.createdAt).toLocaleDateString('hi-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* MEMBERS DIRECTORY GRID */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {isSearchingUsers ? (
                <div className="col-span-full bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border">
                  सदस्य खोजे जा रहे हैं...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="col-span-full bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border">
                  कोई सदस्य नहीं मिला।
                </div>
              ) : (
                searchResults.map((u) => (
                  <div
                    key={u.memberId}
                    className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between gap-3 hover:border-blue-300 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <LiveAvatarFrame
                        frame={u.avatarFrame || 'rainbow_vortex'}
                        profilePic={u.profilePic}
                        name={u.name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-slate-900 truncate">{u.name}</p>
                        <p className="text-[11px] font-mono font-bold text-indigo-700 truncate">
                          @{u.username || u.memberId}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          ID: {u.memberId} • 👀 {u.profileViewsCount || 0} व्यूज़
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openMemberProfile(u.memberId)}
                        className="py-1.5 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-black text-[11px] rounded-xl text-center"
                      >
                        प्रोफ़ाइल देखें
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSubTab('dm');
                          setActiveDmPartner(u);
                          loadDmThread(u.memberId);
                        }}
                        className="py-1.5 px-2.5 bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-[11px] rounded-xl text-center"
                      >
                        मैसेज करें
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: FRIENDS & REQUESTS ==================== */}
      {subTab === 'friends' && (
        <div className="space-y-4">
          {/* Incoming Requests */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
            <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-blue-600" />
              <span>नए फ्रेंड अनुरोध ({friendsData.incomingRequests.length})</span>
            </h4>
            {friendsData.incomingRequests.length === 0 ? (
              <p className="text-xs text-slate-500">कोई पेंडिंग फ्रेंड रिक्वेस्ट नहीं है।</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {friendsData.incomingRequests.map((u) => (
                  <div key={u.memberId} className="p-3 bg-blue-50/70 rounded-2xl border border-blue-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LiveAvatarFrame frame={u.avatarFrame || 'rainbow_vortex'} profilePic={u.profilePic} name={u.name} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{u.name}</p>
                        <p className="text-[10px] font-mono text-slate-600 truncate">@{u.username || u.memberId}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleFriendAction(u.memberId, 'accept')}
                        className="p-1.5 bg-emerald-600 text-white rounded-lg"
                        title="स्वीकार करें"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFriendAction(u.memberId, 'reject')}
                        className="p-1.5 bg-rose-600 text-white rounded-lg"
                        title="हटाएं"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Confirmed Friends */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
            <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>मेरे मित्र ({friendsData.friends.length})</span>
            </h4>
            {friendsData.friends.length === 0 ? (
              <p className="text-xs text-slate-500">
                अभी कोई मित्र नहीं जुड़ा है। "खोजें / प्रोफ़ाइल" में जाकर अन्य सदस्यों को फ्रेंड जोड़ें!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {friendsData.friends.map((u) => (
                  <div key={u.memberId} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openMemberProfile(u.memberId)}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <LiveAvatarFrame frame={u.avatarFrame || 'rainbow_vortex'} profilePic={u.profilePic} name={u.name} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{u.name}</p>
                        <p className="text-[10px] font-mono text-indigo-700 truncate">@{u.username || u.memberId}</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSubTab('dm');
                          setActiveDmPartner(u);
                          loadDmThread(u.memberId);
                        }}
                        className="px-2.5 py-1.5 bg-blue-600 text-white font-bold text-[10px] rounded-xl"
                      >
                        चैट
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFriendAction(u.memberId, 'remove')}
                        title="फ्रेंड हटाएं"
                        className="p-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: 1-ON-1 DIRECT CHAT ==================== */}
      {subTab === 'dm' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          {/* Left Partners List */}
          <div className={`md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col ${activeDmPartner ? 'hidden md:flex' : 'flex'}`}>
            <div className="p-3 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="स्पॉन्सर ID / @यूजरनेम / नाम..."
                  value={dmSearchQuery}
                  onChange={(e) => {
                    setDmSearchQuery(e.target.value);
                    loadDmPartnersAndStats();
                  }}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[380px] md:max-h-[420px]">
              {dmPartners.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">चैट के लिए कोई सदस्य नहीं मिला।</div>
              ) : (
                dmPartners.map((u) => {
                  const isSel = activeDmPartner?.memberId === u.memberId;
                  return (
                    <button
                      key={u.memberId}
                      type="button"
                      onClick={() => {
                        setActiveDmPartner(u);
                        loadDmThread(u.memberId);
                      }}
                      className={`w-full p-3 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSel ? 'bg-blue-50 border-l-4 border-blue-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LiveAvatarFrame frame={u.avatarFrame || 'rainbow_vortex'} profilePic={u.profilePic} name={u.name} size="xs" />
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-900 truncate flex items-center gap-1">
                            <span>{u.name}</span>
                            {u.isSponsor && (
                              <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 rounded">स्पॉन्सर</span>
                            )}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 truncate">
                            @{u.username || u.memberId} • {u.memberId}
                          </p>
                        </div>
                      </div>
                      {u.unreadCount > 0 && (
                        <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0">
                          {u.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right DM Thread */}
          <div className={`md:col-span-8 flex flex-col bg-slate-50/50 ${!activeDmPartner ? 'hidden md:flex' : 'flex'}`}>
            {activeDmPartner ? (
              <>
                <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveDmPartner(null)}
                      className="md:hidden p-1.5 rounded-lg bg-slate-100 text-slate-700"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <LiveAvatarFrame
                      frame={activeDmPartner.avatarFrame || 'rainbow_vortex'}
                      profilePic={activeDmPartner.profilePic}
                      name={activeDmPartner.name}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-slate-900 truncate">{activeDmPartner.name}</p>
                      <p className="text-[10px] font-mono text-indigo-700 truncate">
                        @{activeDmPartner.username || activeDmPartner.memberId} ({activeDmPartner.memberId})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMemberProfile(activeDmPartner.memberId)}
                    className="px-2.5 py-1 bg-blue-50 text-blue-700 text-[11px] font-bold rounded-xl shrink-0"
                  >
                    प्रोफ़ाइल
                  </button>
                </div>

                {/* Messages */}
                <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2.5 max-h-[340px]">
                  {dmMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-10">
                      <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                      <p className="text-xs font-semibold">नमस्ते कहें — फोटो, वीडियो या लिंक साझा करें!</p>
                    </div>
                  ) : (
                    dmMessages.map((m) => {
                      const isMine = m.fromMemberId.toUpperCase() === currentUser.memberId.toUpperCase();
                      return (
                        <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[85%] rounded-2xl p-3 text-xs shadow-2xs ${
                              isMine
                                ? 'bg-blue-600 text-white rounded-tr-xs'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                            }`}
                          >
                            {m.text && <p className="whitespace-pre-wrap safe-wrap">{m.text}</p>}
                            {m.imageUrl && (
                              <img
                                src={m.imageUrl}
                                alt=""
                                onClick={() => setZoomMedia({ type: 'image', url: m.imageUrl! })}
                                className="mt-2 max-h-48 rounded-xl object-cover cursor-pointer"
                              />
                            )}
                            {m.videoUrl && (
                              <video src={m.videoUrl} controls className="mt-2 max-h-48 rounded-xl bg-black" preload="metadata" />
                            )}
                            {m.linkUrl && (
                              <a
                                href={m.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`mt-1.5 inline-flex items-center gap-1 underline font-bold ${
                                  isMine ? 'text-amber-200' : 'text-blue-700'
                                }`}
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span className="truncate max-w-[180px]">{m.linkUrl}</span>
                              </a>
                            )}
                            <span className={`block text-[9px] mt-1 text-right ${isMine ? 'text-blue-200' : 'text-slate-400'}`}>
                              {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Attachments preview */}
                {(dmImage || dmVideo || showDmLink) && (
                  <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center gap-2">
                    {dmImage && (
                      <div className="relative">
                        <img src={dmImage} alt="" className="w-12 h-12 rounded-lg object-cover border" />
                        <button type="button" onClick={() => setDmImage('')} className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {dmVideo && (
                      <div className="bg-blue-100 text-blue-900 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1">
                        <Video className="w-3.5 h-3.5" />
                        <span>वीडियो</span>
                        <button type="button" onClick={() => setDmVideo('')} className="text-rose-600"><X className="w-3 h-3" /></button>
                      </div>
                    )}
                    {showDmLink && (
                      <input
                        type="url"
                        placeholder="https://... लिंक पेस्ट करें"
                        value={dmLink}
                        onChange={(e) => setDmLink(e.target.value)}
                        className="flex-1 min-w-[160px] px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-white"
                      />
                    )}
                  </div>
                )}

                <input ref={dmImageRef} type="file" accept="image/*" className="hidden" onChange={(e) => readMediaFile(e.target.files?.[0], setDmImage)} />
                <input ref={dmVideoRef} type="file" accept="video/*" className="hidden" onChange={(e) => readMediaFile(e.target.files?.[0], setDmVideo)} />

                <form onSubmit={handleSendDm} className="p-2.5 sm:p-3 bg-white border-t border-slate-200 flex items-center gap-1.5">
                  <button type="button" onClick={() => dmImageRef.current?.click()} className="p-2 rounded-xl text-slate-500 hover:bg-blue-50 hover:text-blue-600 shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => dmVideoRef.current?.click()} className="p-2 rounded-xl text-slate-500 hover:bg-purple-50 hover:text-purple-600 shrink-0">
                    <Video className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setShowDmLink((v) => !v)} className="p-2 rounded-xl text-slate-500 hover:bg-amber-50 hover:text-amber-600 shrink-0">
                    <ExternalLink className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    placeholder="संदेश लिखें..."
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                  />
                  <button
                    type="submit"
                    disabled={isSendingDm || (!dmInput.trim() && !dmImage && !dmVideo && !dmLink.trim())}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
                <MessageSquare className="w-10 h-10 mb-2 opacity-40" />
                <p className="text-xs font-bold text-slate-600">बाएं सूची से अपने स्पॉन्सर या मित्र का चयन करें</p>
                <p className="text-[11px] text-slate-400 mt-1">आप यहाँ फोटो, वीडियो, लिंक व संदेश तुरंत भेज सकते हैं।</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: GROUP CHATS ==================== */}
      {subTab === 'groups' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          {/* Left Groups List */}
          <div className={`md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col ${activeGroup ? 'hidden md:flex' : 'flex'}`}>
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-800">मेरे ग्रुप्स ({groups.length})</span>
              <button
                type="button"
                onClick={() => {
                  loadDirectory('');
                  setShowCreateGroupModal(true);
                }}
                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] rounded-xl flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>नया ग्रुप</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[380px] md:max-h-[420px]">
              {groups.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  अभी कोई ग्रुप नहीं है। ऊपर "नया ग्रुप" बटन से टीम ग्रुप बनाएं!
                </div>
              ) : (
                groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveGroup(g);
                      loadGroupThread(g.id);
                    }}
                    className={`w-full p-3 text-left flex items-center justify-between gap-2 transition-colors ${
                      activeGroup?.id === g.id ? 'bg-blue-50 border-l-4 border-blue-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-lg shrink-0">
                        {g.avatarEmoji || '💬'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{g.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{g.members.length} सदस्य • {g.lastMessage}</p>
                      </div>
                    </div>
                    {(g.unreadCount || 0) > 0 && (
                      <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0">
                        {g.unreadCount}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right Group Chat */}
          <div className={`md:col-span-8 flex flex-col bg-slate-50/50 ${!activeGroup ? 'hidden md:flex' : 'flex'}`}>
            {activeGroup ? (
              <>
                <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveGroup(null)}
                      className="md:hidden p-1.5 rounded-lg bg-slate-100 text-slate-700"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center text-base shrink-0">
                      {activeGroup.avatarEmoji || '💬'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-slate-900 truncate">{activeGroup.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{activeGroup.members.length} सदस्य</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGroupMembersDrawer((v) => !v)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold rounded-xl shrink-0"
                  >
                    सदस्य जोड़ें/हटाएं
                  </button>
                </div>

                {showGroupMembersDrawer && (
                  <div className="p-3 bg-blue-50 border-b border-blue-200 space-y-2 max-h-40 overflow-y-auto text-xs">
                    <p className="font-black text-blue-950">ग्रुप सदस्य प्रबंधन:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {allKnownMembers.map((u) => {
                        const isMember = activeGroup.members.includes(u.memberId);
                        return (
                          <button
                            key={u.memberId}
                            type="button"
                            onClick={async () => {
                              const res = await api.updateGroupMember(
                                activeGroup.id,
                                u.memberId,
                                isMember ? 'remove' : 'add'
                              );
                              if (res.success && res.group) {
                                setActiveGroup(res.group);
                                loadGroups();
                              }
                            }}
                            className={`px-2 py-1 rounded-lg font-bold text-[10px] border ${
                              isMember
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {u.name} ({isMember ? '✓ शामिल' : '+ जोड़ें'})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2.5 max-h-[340px]">
                  {groupMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-10">
                      <Hash className="w-8 h-8 mb-2 opacity-40" />
                      <p className="text-xs font-semibold">ग्रुप में पहली बातचीत शुरू करें!</p>
                    </div>
                  ) : (
                    groupMessages.map((m) => {
                      const isMine = m.senderId.toUpperCase() === currentUser.memberId.toUpperCase();
                      return (
                        <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[85%] rounded-2xl p-3 text-xs shadow-2xs ${
                              isMine
                                ? 'bg-indigo-600 text-white rounded-tr-xs'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                            }`}
                          >
                            {!isMine && (
                              <p className="text-[10px] font-black text-indigo-700 mb-0.5">
                                {m.senderName} (@{m.senderUsername || m.senderId})
                              </p>
                            )}
                            {m.text && <p className="whitespace-pre-wrap safe-wrap">{m.text}</p>}
                            {m.imageUrl && (
                              <img
                                src={m.imageUrl}
                                alt=""
                                onClick={() => setZoomMedia({ type: 'image', url: m.imageUrl! })}
                                className="mt-2 max-h-48 rounded-xl object-cover cursor-pointer"
                              />
                            )}
                            {m.videoUrl && (
                              <video src={m.videoUrl} controls className="mt-2 max-h-48 rounded-xl bg-black" preload="metadata" />
                            )}
                            {m.linkUrl && (
                              <a
                                href={m.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`mt-1.5 inline-flex items-center gap-1 underline font-bold ${
                                  isMine ? 'text-amber-200' : 'text-blue-700'
                                }`}
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span className="truncate max-w-[180px]">{m.linkUrl}</span>
                              </a>
                            )}
                            <span className={`block text-[9px] mt-1 text-right ${isMine ? 'text-indigo-200' : 'text-slate-400'}`}>
                              {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {(groupImage || groupVideo || showGroupLink) && (
                  <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center gap-2">
                    {groupImage && (
                      <div className="relative">
                        <img src={groupImage} alt="" className="w-12 h-12 rounded-lg object-cover border" />
                        <button type="button" onClick={() => setGroupImage('')} className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {groupVideo && (
                      <div className="bg-blue-100 text-blue-900 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1">
                        <Video className="w-3.5 h-3.5" />
                        <span>वीडियो</span>
                        <button type="button" onClick={() => setGroupVideo('')} className="text-rose-600"><X className="w-3 h-3" /></button>
                      </div>
                    )}
                    {showGroupLink && (
                      <input
                        type="url"
                        placeholder="https://... लिंक पेस्ट करें"
                        value={groupLink}
                        onChange={(e) => setGroupLink(e.target.value)}
                        className="flex-1 min-w-[160px] px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-white"
                      />
                    )}
                  </div>
                )}

                <input ref={groupImageRef} type="file" accept="image/*" className="hidden" onChange={(e) => readMediaFile(e.target.files?.[0], setGroupImage)} />
                <input ref={groupVideoRef} type="file" accept="video/*" className="hidden" onChange={(e) => readMediaFile(e.target.files?.[0], setGroupVideo)} />

                <form onSubmit={handleSendGroupMessage} className="p-2.5 sm:p-3 bg-white border-t border-slate-200 flex items-center gap-1.5">
                  <button type="button" onClick={() => groupImageRef.current?.click()} className="p-2 rounded-xl text-slate-500 hover:bg-blue-50 hover:text-blue-600 shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => groupVideoRef.current?.click()} className="p-2 rounded-xl text-slate-500 hover:bg-purple-50 hover:text-purple-600 shrink-0">
                    <Video className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setShowGroupLink((v) => !v)} className="p-2 rounded-xl text-slate-500 hover:bg-amber-50 hover:text-amber-600 shrink-0">
                    <ExternalLink className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    placeholder="ग्रुप में संदेश लिखें..."
                    value={groupInput}
                    onChange={(e) => setGroupInput(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                  />
                  <button
                    type="submit"
                    disabled={isSendingGroupMsg || (!groupInput.trim() && !groupImage && !groupVideo && !groupLink.trim())}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
                <Users className="w-10 h-10 mb-2 opacity-40" />
                <p className="text-xs font-bold text-slate-600">चैट करने के लिए कोई ग्रुप चुनें या नया ग्रुप बनाएं</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-indigo-700 px-5 py-3.5 text-white flex items-center justify-between">
              <h4 className="font-black text-sm">नया IOIS टीम ग्रुप बनाएं</h4>
              <button type="button" onClick={() => setShowCreateGroupModal(false)} className="p-1 rounded-full hover:bg-white/20">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-5 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
              <div className="flex gap-2">
                <select
                  value={newGroupEmoji}
                  onChange={(e) => setNewGroupEmoji(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                >
                  {['💬', '🚀', '💎', '🔥', '🤝', '👑'].map((em) => (
                    <option key={em} value={em}>{em}</option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="ग्रुप का नाम (जैसे: EmoneyO Leaders)"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <input
                type="text"
                placeholder="ग्रुप विवरण (वैकल्पिक)"
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">सदस्य चुनें ({selectedGroupMembers.length} चयनित):</label>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1">
                  {allKnownMembers
                    .filter((u) => u.memberId !== currentUser.memberId)
                    .map((u) => {
                      const checked = selectedGroupMembers.includes(u.memberId);
                      return (
                        <label key={u.memberId} className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50 cursor-pointer">
                          <span className="font-bold text-slate-800 truncate">{u.name} (@{u.username || u.memberId})</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedGroupMembers((p) => [...p, u.memberId]);
                              else setSelectedGroupMembers((p) => p.filter((id) => id !== u.memberId));
                            }}
                            className="accent-blue-600"
                          />
                        </label>
                      );
                    })}
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowCreateGroupModal(false)} className="px-4 py-2 border border-slate-300 rounded-xl font-bold">
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isCreatingGroup}
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl"
                >
                  {isCreatingGroup ? 'बना रहे हैं...' : 'ग्रुप बनाएं'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Zoom Media Lightbox */}
      {zoomMedia && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-3 bg-black/90">
          <div className="relative max-w-2xl w-full flex flex-col items-center">
            <button
              type="button"
              onClick={() => setZoomMedia(null)}
              className="absolute -top-10 right-0 p-1.5 bg-white/20 text-white rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={zoomMedia.url} alt="" className="max-h-[82vh] max-w-full rounded-2xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
};
