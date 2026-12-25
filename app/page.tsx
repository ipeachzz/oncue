'use client';


export const dynamic = 'force-dynamic';

import { upsertProfileDetails } from '@/lib/profileSync';
import React, { useCallback, useEffect, useMemo, useState} from 'react';
import { CategoryFilter, CATEGORIES, type CategoryKey, type CrewCategoryKey } from '@/components/CategoryFilter';
import { CompleteJobModal } from '@/components/CompleteJobModal';
import ChatModal from '@/components/ChatModal';
import { supabase } from '@/lib/supabase';
import AdminSupportChat from '@/components/AdminSupportChat';

const isValidUuid = (val: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val.trim());


type Lang = 'th' | 'en';
type PostType = 'hire' | 'seek';
type BookingStatus = 'pending_hirer' | 'confirmed' | 'pending_hirer_completion' | 'completed';
type ActiveTab = 'feed' | 'post' | 'jobs' | 'account' | 'admin';
type FeedViewMode = 'list' | 'calendar';

interface UserAccount {
  id: string;
  name: string;
  username: string;
  password?: string;
  email: string;
  category: CrewCategoryKey;
  rateInfo: string;
  bio: string;
  isBanned: boolean;
  bannedUntil?: string | null;
  isVerified: boolean;
  completedJobs: number;
  ratingSum: number;
  ratingAvg: number;
  categories?: string[];
  avatarUrl?: string;
  bioImages?: [string, string, string];
}

interface JobPost {
  id: string;
  authorId: string;
  authorName: string;
  postType: PostType;
  category: CrewCategoryKey;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  location: string;
  budget: string;
  details: string;
  isClosed: boolean;
  completedAt?: number;
}

interface JobBooking {
  id: string;
  postId: string;
  postType: PostType;
  jobTitle: string;
  category: CrewCategoryKey;
  hirerId: string;
  hirerName: string;
  crewId: string;
  crewName: string;
  crewBio: string;
  crewRateInfo: string;
  crewCategory: CrewCategoryKey;
  crewRatingAvg: number;
  crewCompletedJobs: number;
  status: BookingStatus;
  ratingScore: number | null;
  reviewText: string;
  completedAt?: number;
}


const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const UI_COPY = {
  th: {
    registerOrLogin: 'สมัคร / เข้าสู่ระบบ',
    heroTitle: 'FEELTAN · LIVE CREW & MUSICIANS',
    heroSubtitle: 'หาคนแทนและรับงานแทนได้ครบ ทั้งทีมโปรดักชันและนักดนตรีแบบเรียลไทม์',
    heroGuestNote: 'สมัครสมาชิกหรือเข้าสู่ระบบเพื่อใช้งานฟีเจอร์การโพสต์ จ้างงาน/สมัคร และจัดการคิวได้ทันที',
    postHire: '+ ประกาศหาทีมงาน',
    postSeek: '+ โพสต์หางาน · ปิดปรับปรุง',
    viewList: 'รายการโพสต์',
    viewCalendar: 'ดูในรูปแบบปฏิทิน',
    calendarHint: 'กดเลือกวันที่ในปฏิทินเพื่อกรองโพสต์ด้านล่างให้เหลือเฉพาะวันนั้น',
    selectedDateLabel: 'กำลังแสดงเฉพาะวันที่',
    clearDateFilter: 'ดูทุกวัน',
    categoryLabel: 'หมวดหมู่',
    allPosts: 'ทั้งหมด',
    hireFilter: 'หาทีมงาน',
    seekFilter: 'หางาน',
    closedFilter: 'ยืนยันผู้สมัครแล้ว',
    hireTag: 'หาทีมงาน',
    seekTag: 'หางาน',
    closedTag: 'ยืนยันผู้สมัครแล้ว',
    acceptJob: 'สมัครงาน',
    applySeekJob: 'จ้างงาน',
    acceptedBadge: 'สมัครงานแล้ว รอการยืนยัน',
    cancelApplyJob: 'ยกเลิกสมัครงาน',
    applyCancelled: 'ยกเลิกการสมัครงานแล้ว',
    appliedBadge: 'กดจ้างแล้ว',
    applicantsCount: 'คนสมัครงาน',
    seekApplicantsCount: 'คนสมัคร',
    goSelectApplicant: 'ไปเลือกผู้สมัคร',
    viewApplicantProfile: 'ดูโปรไฟล์ผู้สมัคร',
    confirmApplicant: 'ยืนยันผู้สมัคร',
    cancelApplicant: 'ยกเลิกรายชื่อ',
    editPostBtn: 'แก้ไขโพสต์',
    deletePost: 'ลบโพสต์',
    notifyNewApplicantTitle: 'มีคนสมัครงานโพสต์ของคุณ',
    emptyPosts: 'ไม่มีรายการในตัวกรองนี้',
    navHome: 'หน้าหลัก',
    navPost: 'โพสต์',
    navJobs: 'คิว',
    navAccount: 'แอ็กเคานต์',
    navAdmin: 'แอดมิน',
    needAuthTitle: 'ต้องสมัครหรือเข้าสู่ระบบก่อน',
    needAuthDesc: 'กรุณาสมัครบัญชีใหม่หรือเข้าสู่ระบบก่อนดำเนินการต่อ',
    createPostTitle: 'สร้างโพสต์ใหม่',
    postTypeHire: 'หาทีมงาน',
    postTypeSeek: 'หางาน',
    postTitlePlaceholder: 'หัวข้อโพสต์ *',
    startDateLabel: 'ตั้งแต่วันที่ *',
    endDateLabel: 'ถึงวันที่ *',
    budgetPlaceholder: 'เรตค่าตัว / งบ',
    locationPlaceholder: 'สถานที่ / จังหวัด',
    detailsPlaceholder: 'รายละเอียดเพิ่มเติม',
    submitPost: 'ยืนยันลงโพสต์',
    jobsTitle: 'สถานะคิวงานและการเลือกผู้สมัคร',
    jobsSubtitle: 'ผู้สมัครเข้ามา → ผู้จ้างดูโปรไฟล์และกดยืนยันผู้สมัคร → จบงาน + ดาว + รีวิว',
    emptyJobs: 'ยังไม่มีรายการคิวงาน',
    statusPendingHirer: 'รอผู้จ้างเลือกและยืนยันผู้สมัคร',
    statusConfirmed: 'ยืนยันผู้สมัครแล้ว • รอจบงาน',
    statusPendingCompletion: 'จบงานแล้ว • รอผู้จ้างยืนยันจบงาน',
    statusCompleted: 'ปิดจ็อบสมบูรณ์',
    crewFinishJob: 'กดจบงาน',
    hirerConfirmFinish: 'ยืนยันจบงาน + ให้ดาว/รีวิว',
    ratingGiven: 'คะแนนจากผู้จ้าง',
    reviewLabel: 'รีวิวจากผู้จ้าง',
    noReview: '(ไม่ได้พิมพ์รีวิว)',
    accountTitle: 'แอ็กเคานต์และโปรไฟล์ส่วนตัว',
    accountGuestDesc: 'สมัครสมาชิกหรือเข้าสู่ระบบเพื่อดูและแก้ไขโปรไฟล์ เรทดาวเฉลี่ย และแจ้งเตือนทั้งหมด',
    logout: 'ออก',
    avgRating: 'เรทดาวเฉลี่ย',
    completedCount: 'จบงานแล้ว',
    timesUnit: 'ครั้ง',
    profileSectionTitle: 'โปรไฟล์ของฉัน (ให้ผู้จ้างงานเห็น)',
    profileNameLabel: 'ชื่อบนระบบ *',
    profileCategoryLabel: 'หมวดหมู่หลัก',
    profileRateLabel: 'เรตค่าตัว / ประสบการณ์',
    profileBioLabel: 'รายละเอียดโปรไฟล์ / ผลงาน (Bio)',
    saveProfileBtn: 'บันทึกโปรไฟล์',
    ratePrefix: 'เรต/ประสบการณ์',
    notificationsTitle: 'แจ้งเตือนทั้งหมด',
    markAllRead: 'อ่านแล้วทั้งหมด',
    adminPanelTitle: 'แผงควบคุมแอดมิน',
    exitAdmin: 'ออกจากแอดมิน',
    adminTabPosts: 'โพสต์ทั้งหมด',
    adminTabChats: 'แชททั้งหมด',
    adminTabUsers: 'รายชื่อ User',
    selectChatUser: 'เลือกแชทของ User ที่ต้องการดูและตอบกลับ',
    emptyChat: 'ยังไม่มีข้อความในห้องแชทนี้',
    replyPlaceholder: 'พิมพ์ข้อความตอบแชท...',
    sendReply: 'ตอบแชท',
    banned: 'ถูกแบน',
    active: 'ปกติ',
    banUser: 'แบน user',
    unbanUser: 'ปลดแบน',
    grantVerify: 'มอบตราการันตี',
    revokeVerify: 'ถอดตราการันตี',
    verifiedBadge: '✓ Verified',
    modalRegister: 'ลงทะเบียนบัญชีใหม่',
    modalLogin: 'เข้าสู่ระบบ',
    modalAdmin: 'เข้าสู่ระบบแอดมิน',
    tabRegister: 'ลงทะเบียน',
    tabLogin: 'เข้าสู่ระบบ',
    usernameLabel: 'Username *',
    passwordLabel: 'Password *',
    nameLabel: 'ชื่อบนระบบ *',
    emailLabel: 'อีเมล *',
    cancel: 'ยกเลิก',
    confirmRegister: 'ยืนยันสมัครสมาชิก',
    confirmLogin: 'เข้าสู่ระบบ',
    confirmAdmin: 'เข้าสู่ระบบแอดมิน',
    close: 'ปิด',
  },
  en: {
    registerOrLogin: 'Sign Up / Login',
    heroTitle: 'FEELTAN · CREW & MUSICIANS',
    heroSubtitle: 'Find stand-in crew and musicians for live shows in real time.',
    heroGuestNote: 'Sign up or log in to post jobs, apply to seek posts, and manage bookings.',
    postHire: '+ Post Hiring',
    postSeek: '+ Post Looking for Work · Maintenance',
    viewList: 'Feed List',
    viewCalendar: 'Calendar Grid',
    calendarHint: 'Tap a date on the calendar to filter posts below to that day only',
    selectedDateLabel: 'Showing Date',
    clearDateFilter: 'Show All Days',
    categoryLabel: 'Categories',
    allPosts: 'All',
    hireFilter: 'Hiring',
    seekFilter: 'Looking for Work',
    closedFilter: 'Applicant Confirmed',
    hireTag: 'Hiring',
    seekTag: 'Looking for Work',
    closedTag: 'Applicant Confirmed',
    acceptJob: 'Accept Job',
    applySeekJob: 'Apply Now',
    acceptedBadge: 'Applied - Awaiting Confirmation',
    cancelApplyJob: 'Cancel Application',
    applyCancelled: 'Application cancelled',
    appliedBadge: 'Applied',
    applicantsCount: 'applied',
    seekApplicantsCount: 'applicants',
    goSelectApplicant: 'Select Applicant',
    viewApplicantProfile: 'View Profile',
    confirmApplicant: 'Confirm User',
    cancelApplicant: 'Remove',
    editPostBtn: 'Edit Post',
    deletePost: 'Delete',
    notifyNewApplicantTitle: 'New Job Application',
    emptyPosts: 'No posts match this filter.',
    navHome: 'Home',
    navPost: 'Post',
    navJobs: 'Bookings',
    navAccount: 'Account',
    navAdmin: 'Admin',
    needAuthTitle: 'Sign Up or Login Required',
    needAuthDesc: 'Please register an account or log in before continuing.',
    createPostTitle: 'Create New Post',
    postTypeHire: 'Hiring',
    postTypeSeek: 'Looking for Work',
    postTitlePlaceholder: 'Post title *',
    startDateLabel: 'Start Date *',
    endDateLabel: 'End Date *',
    budgetPlaceholder: 'Rate / Budget',
    locationPlaceholder: 'Location / Province',
    detailsPlaceholder: 'Additional details',
    submitPost: 'Publish Post',
    jobsTitle: 'Queue & Applicant Selection',
    jobsSubtitle: 'Applicants apply → Hirer views profile & confirms user → Complete + star & review',
    emptyJobs: 'No bookings yet.',
    statusPendingHirer: 'Waiting for Hirer to Confirm User',
    statusConfirmed: 'User Confirmed • Waiting Completion',
    statusPendingCompletion: 'Finished • Waiting Hirer Confirm',
    statusCompleted: 'Completed',
    crewFinishJob: 'Mark Finished',
    hirerConfirmFinish: 'Confirm Finish + Rate/Review',
    ratingGiven: 'Hirer Rating',
    reviewLabel: 'Hirer Review',
    noReview: '(No review written)',
    accountTitle: 'Account & Profile',
    accountGuestDesc: 'Sign up or log in to view and edit your profile, average rating, and notifications.',
    logout: 'Logout',
    avgRating: 'Average Rating',
    completedCount: 'Completed',
    timesUnit: 'jobs',
    profileSectionTitle: 'My Profile (Visible to Hirers)',
    profileNameLabel: 'Display Name *',
    profileCategoryLabel: 'Main Category',
    profileRateLabel: 'Rate / Experience',
    profileBioLabel: 'Profile Bio & Experience',
    saveProfileBtn: 'Save Profile',
    ratePrefix: 'Rate/Exp',
    notificationsTitle: 'All Notifications',
    markAllRead: 'Mark all read',
    adminPanelTitle: 'Admin Console',
    exitAdmin: 'Exit Admin',
    adminTabPosts: 'All Posts',
    adminTabChats: 'All Chats',
    adminTabUsers: 'Users',
    selectChatUser: 'Select a user thread to view and reply',
    emptyChat: 'No messages in this thread yet.',
    replyPlaceholder: 'Write a reply...',
    sendReply: 'Reply',
    banned: 'Banned',
    active: 'Active',
    banUser: 'Ban user',
    unbanUser: 'Unban',
    grantVerify: 'Verify user',
    revokeVerify: 'Unverify',
    verifiedBadge: '✓ Verified',
    modalRegister: 'Create Account',
    modalLogin: 'Log In',
    modalAdmin: 'Admin Login',
    tabRegister: 'Register',
    tabLogin: 'Login',
    usernameLabel: 'Username *',
    passwordLabel: 'Password *',
    nameLabel: 'Display Name *',
    emailLabel: 'Email *',
    cancel: 'Cancel',
    confirmRegister: 'Register Account',
    confirmLogin: 'Log In',
    confirmAdmin: 'Log In as Admin',
    close: 'Close',
  },
} as const;

const INITIAL_USERS: UserAccount[] = [
];


const EXTRA_CATEGORY_LABELS: Record<string, string> = {
  singer: 'นักร้อง',
  drummer: 'มือกลอง',
  guitarist: 'มือกีตาร์',
  bassist: 'มือเบส',
  keyboardist: 'มือคีย์บอร์ด',
  other: 'อื่นๆ',
};

const ALL_PROFILE_CATEGORY_KEYS: string[] = [
  'sound_en',
  'lighting',
  'sound_cue',
  'av_cue',
  'singer',
  'drummer',
  'guitarist',
  'bassist',
  'keyboardist',
  'other',
];

function getCategoryLabel(key: CrewCategoryKey): string {
  if (key in EXTRA_CATEGORY_LABELS) {
    return EXTRA_CATEGORY_LABELS[key];
  }
  const found = CATEGORIES.find((c) => c.key === key);
  return found ? found.label : String(key);
}

function readCompressedImageFile(file: File, maxDim = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function formatDateRange(start: string, end: string): string {
  if (!start && !end) return '-';
  if (!end || start === end) return start;
  return `${start} → ${end}`;
}

function isDateWithinRange(targetDate: string, startDate: string, endDate: string): boolean {
  if (!targetDate) return true;
  if (!startDate) return false;
  const end = endDate || startDate;
  return targetDate >= startDate && targetDate <= end;
}

function toISODate(year: number, monthZeroBased: number, day: number): string {
  const m = String(monthZeroBased + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

const toValidUuid = (raw: string): string => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const trimmed = String(raw ?? '').trim();
  return uuidRegex.test(trimmed) ? trimmed : '';
};


const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sanitizeUuid = (value: unknown): string | null => {
  const s = String(value ?? '').trim();
  return UUID_REGEX.test(s) ? s : null;
};



const isUserRevokedLocally = (userId?: string, email?: string, username?: string) => {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem('feeltan_revoked_users');
    if (!raw) return false;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return false;
    const id = String(userId || '').trim();
    const em = String(email || '').trim().toLowerCase();
    const un = String(username || '').trim().toLowerCase();
    return list.some((entry) => {
      if (!entry || typeof entry !== 'object') return false;
      const ids = Array.isArray(entry.ids) ? entry.ids.map(String) : [];
      const emails = Array.isArray(entry.emails) ? entry.emails.map((x: unknown) => String(x).toLowerCase()) : [];
      const usernames = Array.isArray(entry.usernames) ? entry.usernames.map((x: unknown) => String(x).toLowerCase()) : [];
      return (id && ids.includes(id)) || (em && emails.includes(em)) || (un && usernames.includes(un));
    });
  } catch {
    return false;
  }
};

// ตั้งค่าช่องทางติดต่อแอดมินตรงนี้
const ADMIN_CONTACT_EMAIL = 'feeltan.support@gmail.com';

export default function FiewTanHomePage() {
  const [lang, setLang] = useState<Lang>('th');
  const t = UI_COPY[lang];

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [activeChatBooking, setActiveChatBooking] = useState<JobBooking | null>(null);
  const [feedViewMode, setFeedViewMode] = useState<FeedViewMode>('list');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<'all' | PostType | 'closed'>('all');

  const [calendarYear, setCalendarYear] = useState<number>(2026);
  const [calendarMonth, setCalendarMonth] = useState<number>(11);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>('');

  const [usersList, setUsersList] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const totalUnreadBookings = useMemo(
    () => Object.values(unreadCounts).reduce((sum, n) => sum + (n || 0), 0),
    [unreadCounts]
  );

  const getBanInfo = (user: Pick<UserAccount, 'isBanned' | 'bannedUntil'> | null | undefined) => {
    if (!user?.isBanned) return { active: false, untilText: null as string | null };
    const until = user.bannedUntil ? new Date(user.bannedUntil) : null;
    if (until && !Number.isNaN(until.getTime()) && until.getTime() <= Date.now()) {
      return { active: false, untilText: null as string | null };
    }
    const untilText =
      until && !Number.isNaN(until.getTime())
        ? until.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
        : null;
    return { active: true, untilText };
  };

  useEffect(() => {
    try {
      const raw = (window.localStorage.getItem("feeltan_current_user") || window.localStorage.getItem("oncue_current_user"));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.id) {
          setCurrentUser(parsed);
        }
      }
    } catch {}
  }, []);


  const safeSetStorage = (key: string, value: string) => {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      console.warn('Storage write skipped for', key, err);
    }
  };

  useEffect(() => {
    try {
      const rawUsers = window.localStorage.getItem("feeltan_users_list");
      if (rawUsers) {
        const parsedUsers = JSON.parse(rawUsers);
        if (Array.isArray(parsedUsers) && parsedUsers.length > 0) {
          setUsersList(parsedUsers);
        }
      }
      window.localStorage.removeItem("feeltan_bookings");
      const rawDraft = window.localStorage.getItem("feeltan_profile_draft");
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft && typeof draft === 'object') {
          if (typeof draft.profileName === 'string') setProfileName(draft.profileName);
          if (typeof draft.profileCategory === 'string') setProfileCategory(draft.profileCategory as CrewCategoryKey);
          if (Array.isArray(draft.profileCategories) && draft.profileCategories.length > 0) {
            setProfileCategories(draft.profileCategories);
          }
          if (typeof draft.profileAvatarUrl === 'string') setProfileAvatarUrl(draft.profileAvatarUrl);
          if (Array.isArray(draft.profileBioImages) && draft.profileBioImages.length === 3) {
            setProfileBioImages([
              String(draft.profileBioImages[0] || ''),
              String(draft.profileBioImages[1] || ''),
              String(draft.profileBioImages[2] || ''),
            ]);
          }
          if (typeof draft.profileRateInfo === 'string') setProfileRateInfo(draft.profileRateInfo);
          if (typeof draft.profileBio === 'string') setProfileBio(draft.profileBio);
          if (typeof draft.isEditingProfile === 'boolean') setIsEditingProfile(draft.isEditingProfile);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    // feeltan_bookings_reset_on_switch
    setBookings([]);
    try {
      window.localStorage.removeItem("feeltan_bookings");
    } catch {}
  }, [currentUser?.id]);

  useEffect(() => {
    try {
      if (currentUser) {
        safeSetStorage("feeltan_current_user", JSON.stringify(currentUser));
      } else {
        window.localStorage.removeItem("feeltan_current_user"); window.localStorage.removeItem("oncue_current_user");
      }
    } catch {}
  }, [currentUser]);




  useEffect(() => {
    safeSetStorage("feeltan_users_list", JSON.stringify(usersList));
  }, [usersList]);

  useEffect(() => {
    const pruneRevokedUsers = () => {
      try {
        const raw = window.localStorage.getItem('feeltan_revoked_users');
        if (!raw) return;
        const list = JSON.parse(raw);
        if (!Array.isArray(list) || list.length === 0) return;

        const revokedIds = new Set<string>();
        const revokedEmails = new Set<string>();
        const revokedUsers = new Set<string>();
        for (const entry of list) {
          if (!entry || typeof entry !== 'object') continue;
          for (const id of entry.ids || []) revokedIds.add(String(id));
          for (const em of entry.emails || []) revokedEmails.add(String(em).toLowerCase());
          for (const un of entry.usernames || []) revokedUsers.add(String(un).toLowerCase());
        }

        setUsersList((prev) =>
          prev.filter((item) => {
            if (!item || typeof item !== 'object') return true;
            const row = item as { id?: string; email?: string; username?: string };
            const id = String(row.id || '');
            const em = String(row.email || '').toLowerCase();
            const un = String(row.username || '').toLowerCase();
            return !revokedIds.has(id) && !revokedEmails.has(em) && !revokedUsers.has(un);
          })
        );
      } catch {}
    };

    pruneRevokedUsers();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'feeltan_revoked_users') pruneRevokedUsers();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);




  const [profileName, setProfileName] = useState('');
  const [profileCategory, setProfileCategory] = useState<CrewCategoryKey>('sound_en');
  const [profileCategories, setProfileCategories] = useState<string[]>(['sound_en']);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string>('');
  const [profileBioImages, setProfileBioImages] = useState<[string, string, string]>(['', '', '']);
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(true);
  const [profileRateInfo, setProfileRateInfo] = useState('');
  const [profileBio, setProfileBio] = useState('');

  useEffect(() => {
    safeSetStorage(
      "feeltan_profile_draft",
      JSON.stringify({
        profileName,
        profileCategory,
        profileCategories,
        profileAvatarUrl,
        profileBioImages,
        profileRateInfo,
        profileBio,
        isEditingProfile,
      })
    );
  }, [
    profileName,
    profileCategory,
    profileCategories,
    profileAvatarUrl,
    profileBioImages,
    profileRateInfo,
    profileBio,
    isEditingProfile,
  ]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [supportMenuOpen, setSupportMenuOpen] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authFirstName, setAuthFirstName] = useState('');
  const [authLastName, setAuthLastName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authLineId, setAuthLineId] = useState('');
  const [authError, setAuthError] = useState('');
  const [pendingActionMessage, setPendingActionMessage] = useState('');

  const [posts, setPosts] = useState<JobPost[]>([]);
  const [bookings, setBookings] = useState<JobBooking[]>([]);

  useEffect(() => {
    if (!supabase || !currentUser) {
      setUnreadCounts({});
      return;
    }
    const myId = String(currentUser.id);
    const myBookingIds = Array.from(
      new Set(
        (bookings || [])
          .filter((b) => {
            const rec = b as unknown as Record<string, unknown>;
            const ownerId = String(
              rec.hirer_id ?? rec.user_id ?? rec.owner_id ?? rec.employer_id ?? rec.poster_id ?? ''
            );
            const applicantId = String(
              rec.applicant_id ??
                rec.worker_id ??
                rec.talent_id ??
                rec.candidate_id ??
                ''
            );
            return ownerId === myId || applicantId === myId;
          })
          .map((b) => String((b as unknown as Record<string, unknown>).id ?? ''))
          .filter((id) => id.length > 0)
      )
    );

    if (myBookingIds.length === 0) {
      setUnreadCounts({});
      return;
    }

    const myBookingSet = new Set(myBookingIds);

    const loadUnread = async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from('chat_messages')
        .select('booking_id, sender_id')
        .eq('is_read', false)
        .neq('sender_id', myId)
        .in('booking_id', myBookingIds);
      if (error || !data) {
        if (error) console.warn('[unread] loadUnread error:', error.message);
        return;
      }

      const counts: Record<string, number> = {};
      for (const row of data) {
        const bId = String(row.booking_id);
        if (!myBookingSet.has(bId)) continue;
        counts[bId] = (counts[bId] ?? 0) + 1;
      }
      setUnreadCounts(counts);
    };

    void loadUnread();
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadUnread();
      }
    }, 3000);

    const bc =
      typeof window !== 'undefined' && 'BroadcastChannel' in window
        ? new BroadcastChannel('feeltan-unread')
        : null;
    const onBcMessage = () => {
      void loadUnread();
    };
    bc?.addEventListener('message', onBcMessage);

    const syncChannel = supabase
      .channel('feeltan-unread-sync')
      .on('broadcast', { event: 'sync' }, () => {
        void loadUnread();
      })
      .subscribe();

    const channel = supabase
      .channel(`unread-badges-${myId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload) => {
          const nextRow = (payload.new ?? {}) as { booking_id?: string; sender_id?: string };
          const prevRow = (payload.old ?? {}) as { booking_id?: string; sender_id?: string };
          const bId = String(nextRow.booking_id ?? prevRow.booking_id ?? '');
          if (bId && !myBookingSet.has(bId)) return;
          void loadUnread();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void loadUnread();
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[unread] realtime status:', status);
        }
      });

    return () => {
      void supabase?.removeChannel(syncChannel);
      void supabase?.removeChannel(channel);
      window.clearInterval(pollTimer);

      bc?.removeEventListener('message', onBcMessage);
      bc?.close();    };
  }, [currentUser, bookings]);

  useEffect(() => {
    if (activeChatBooking !== null || !currentUser?.id || !supabase) return;
    const ids = bookings.map((b) => b.id).filter(Boolean);
    if (ids.length === 0) return;
    void supabase
      .from('chat_messages')
      .select('booking_id')
      .eq('is_read', false)
      .neq('sender_id', currentUser.id)
      .in('booking_id', ids)
      .then(({ data }) => {
        if (!data) return;
        const counts: Record<string, number> = {};
        for (const row of data) {
          const k = String(row.booking_id);
          counts[k] = (counts[k] ?? 0) + 1;
        }
        setUnreadCounts(counts);
      });
  }, [activeChatBooking, currentUser?.id, bookings]);





  useEffect(() => {
    try {
      window.localStorage.removeItem("feeltan_bookings");
    } catch {}
  }, []);

  useEffect(() => {
    safeSetStorage("feeltan_bookings", JSON.stringify(bookings));
  }, [bookings]);
  const [toastMsg, setToastMsg] = useState('');

  const [inspectingBooking, setInspectingBooking] = useState<JobBooking | null>(null);
  const [viewingPublicUser, setViewingPublicUser] = useState<UserAccount | null>(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<UserAccount | null>(null);

  const [newPostType, setNewPostType] = useState<PostType>('hire');
  const [newPostCategory, setNewPostCategory] = useState<CrewCategoryKey>('sound_en');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostStartDate, setNewPostStartDate] = useState('2026-12-20');
  const [newPostEndDate, setNewPostEndDate] = useState('2026-12-20');
  const [newPostLocation, setNewPostLocation] = useState('');
  const [newPostBudget, setNewPostBudget] = useState('');
  const [newPostDetails, setNewPostDetails] = useState('');
  const [newPostCustomRole, setNewPostCustomRole] = useState('');

  const [completingBooking, setCompletingBooking] = useState<JobBooking | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);

  const isAdmin = false;

  useEffect(() => {
    if (!currentUser) return;
    if (newPostType === 'seek') {
      showToast(
        lang === 'th'
          ? 'โพสหางานปิดปรับปรุง'
          : 'Looking-for-work posting is under maintenance.'
      );
      return;
    }
    setProfileName(currentUser.name);
    setProfileCategory(currentUser.category);
    setProfileRateInfo(currentUser.rateInfo);
    setProfileBio(currentUser.bio);
    const anyUser = currentUser as unknown as Record<string, unknown>;
    const rawCats = Array.isArray(anyUser.categories)
      ? (anyUser.categories as string[]).filter(Boolean)
      : currentUser.category
      ? [String(currentUser.category)]
      : ['sound_en'];
    setProfileCategories(rawCats.length > 0 ? rawCats : ['sound_en']);
    setProfileAvatarUrl(typeof anyUser.avatarUrl === 'string' ? anyUser.avatarUrl : '');
    const rawBioImgs = Array.isArray(anyUser.bioImages) ? (anyUser.bioImages as string[]) : [];
    setProfileBioImages([
      String(rawBioImgs[0] ?? ''),
      String(rawBioImgs[1] ?? ''),
      String(rawBioImgs[2] ?? ''),
    ]);
  }, [currentUser]);

  const purgeExpiredPosts = useCallback(() => {
    const now = Date.now();
    setPosts((prevPosts) => {
      const expiredIds: string[] = [];
      const kept = prevPosts.filter((post) => {
        const completedTs =
          post.completedAt ??
          bookings.find(
            (b) => b.postId === post.id && b.status === 'completed' && b.completedAt
          )?.completedAt;

        if (completedTs && now - completedTs >= ONE_MONTH_MS) {
          expiredIds.push(post.id);
          return false;
        }
        return true;
      });

      if (expiredIds.length > 0 && supabase) {
        expiredIds.forEach((id) => {
          void supabase.from('posts').delete().eq('id', id);
        });
      }
      return kept;
    });
  }, [bookings]);

  useEffect(() => {
    purgeExpiredPosts();
    const timer = setInterval(purgeExpiredPosts, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [purgeExpiredPosts]);

  const isPostOwner = useCallback(
    (post: Pick<JobPost, 'authorId' | 'authorName'>) => {
      if (!currentUser) return false;
      const currentUuid = toValidUuid(String(currentUser.id ?? ''));
      const postUuid = toValidUuid(String(post.authorId ?? ''));
      const idMatch =
        Boolean(currentUser.id && post.authorId && currentUser.id === post.authorId) ||
        Boolean(currentUuid && postUuid && currentUuid === postUuid);
      const nameMatch =
        Boolean(currentUser.name && post.authorName) &&
        currentUser.name.trim().toLowerCase() === post.authorName.trim().toLowerCase();
      return idMatch || nameMatch;
    },
    [currentUser]
  );
  const handleStartEditPost = useCallback((post: JobPost) => {
    setEditingPostId(post.id);
    setNewPostType(post.postType);
    setNewPostCategory(post.category);
    setNewPostTitle(post.title);
    setNewPostStartDate(post.startDate);
    setNewPostEndDate(post.endDate);
    setNewPostLocation(post.location === '-' ? '' : post.location);
    setNewPostBudget(post.budget === '-' ? '' : post.budget);
    setNewPostDetails(post.details);
    setNewPostCustomRole('');
    setActiveTab('post');
  }, []);

  const handleCancelEditPost = useCallback(() => {
    setEditingPostId(null);
    setNewPostTitle('');
    setNewPostBudget('');
    setNewPostDetails('');
    setNewPostCustomRole('');
  }, []);

  const handleDeletePost = useCallback(
    async (post: JobPost) => {
      if (!isPostOwner(post)) return;
      const confirmMsg =
        lang === 'th'
          ? `ยืนยันลบโพสต์ "${post.title}" ?`
          : `Delete post "${post.title}"?`;
      if (!window.confirm(confirmMsg)) return;

      const prevPosts = posts;
      setPosts((cur) => cur.filter((p) => p.id !== post.id));

      if (supabase) {
        const postUuid = toValidUuid(String(post.id ?? ''));
        const { data, error } = await supabase
          .from('posts')
          .delete()
          .eq('id', postUuid)
          .select('id');
        if (error || !data || data.length === 0) {
          setPosts(prevPosts);
          showToast(
            lang === 'th'
              ? `ลบโพสต์ไม่สำเร็จ: ${error?.message || 'ไม่พบแถวหรือไม่มีสิทธิ์ลบ'}`
              : `Failed to delete post: ${error?.message || 'Not found or permission denied'}`
          );
          return;
        }
      }

      if (editingPostId === post.id) {
        handleCancelEditPost();
      }
      showToast(lang === 'th' ? 'ลบโพสต์แล้ว' : 'Post deleted');
    },
    [isPostOwner, lang, posts, editingPostId, handleCancelEditPost]
  );


  const isUserVerified = useCallback(
    (userId?: string, displayName?: string) => {
      if (userId && currentUser?.id === userId) {
        return Boolean(currentUser.isVerified);
      }
      const foundById = userId ? usersList.find((u) => u.id === userId) : undefined;
      if (foundById) return Boolean(foundById.isVerified);
      if (displayName) {
        const foundByName = usersList.find(
          (u) => u.name.toLowerCase() === displayName.toLowerCase()
        );
        if (foundByName) return Boolean(foundByName.isVerified);
      }
      return false;
    },
    [currentUser, usersList]
  );

  const isValidImageSrc = (val: unknown): val is string => {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    if (!trimmed) return false;
    return (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/')
    );
  };

  const pickUploadedImage = useCallback(
    (sourceObj: unknown, fallbackId?: string): string => {
      const obj = (sourceObj && typeof sourceObj === 'object' ? sourceObj : {}) as Record<string, unknown>;
      const targetId = String(obj.id ?? fallbackId ?? '').trim();
      const targetName = String(obj.name ?? '').trim().toLowerCase();
      const targetUsername = String(obj.username ?? '').trim().toLowerCase();

      const fromUsersList =
        (targetId ? usersList.find((u) => String(u.id).trim() === targetId) : undefined) ||
        (targetUsername ? usersList.find((u) => String(u.username || '').trim().toLowerCase() === targetUsername) : undefined) ||
        (targetName ? usersList.find((u) => String(u.name || '').trim().toLowerCase() === targetName) : undefined);

      const listObj = (fromUsersList && typeof fromUsersList === 'object' ? fromUsersList : {}) as Record<string, unknown>;

      const isSameAsCurrent = Boolean(
        currentUser &&
          ((targetId && String(currentUser.id).trim() === targetId) ||
            (targetName && String(currentUser.name || '').trim().toLowerCase() === targetName))
      );

      let draftAvatar = '';
      if (typeof window !== 'undefined' && isSameAsCurrent) {
        try {
          const rawDraft = window.localStorage.getItem('feeltan_profile_draft');
          if (rawDraft) {
            const parsedDraft = JSON.parse(rawDraft) as Record<string, unknown>;
            if (isValidImageSrc(parsedDraft.profileAvatarUrl)) {
              draftAvatar = parsedDraft.profileAvatarUrl.trim();
            }
          }
        } catch {}
      }

      const galleryCandidates: unknown[] = [
        ...(Array.isArray(obj.bioImages) ? obj.bioImages : []),
        ...(Array.isArray(obj.bio_images) ? obj.bio_images : []),
        ...(Array.isArray(listObj.bioImages) ? listObj.bioImages : []),
        ...(Array.isArray(listObj.bio_images) ? listObj.bio_images : []),
        ...(isSameAsCurrent ? profileBioImages : []),
      ];

      const candidates: unknown[] = [
        isSameAsCurrent ? profileAvatarUrl : '',
        obj.avatarUrl,
        obj.avatar_url,
        listObj.avatarUrl,
        listObj.avatar_url,
        isSameAsCurrent ? currentUser?.avatarUrl : '',
        draftAvatar,
        ...galleryCandidates,
      ];

      for (const item of candidates) {
        if (isValidImageSrc(item)) {
          return item.trim();
        }
      }
      return '';
    },
    [usersList, currentUser, profileAvatarUrl, profileBioImages]
  );

  const handleOpenUserProfile = useCallback(
    (userId?: string, fallbackName?: string, fallbackCategory: CrewCategoryKey = 'sound_en') => {
      const matched =
        (userId && currentUser?.id === userId ? currentUser : undefined) ||
        (userId ? usersList.find((u) => u.id === userId) : undefined) ||
        (fallbackName ? usersList.find((u) => u.name.toLowerCase() === fallbackName.toLowerCase()) : undefined);

      if (matched) {
        const anyMatched = matched as unknown as Record<string, unknown>;
        const rawBioImgs = Array.isArray(matched.bioImages)
          ? matched.bioImages
          : Array.isArray(anyMatched.bio_images)
          ? (anyMatched.bio_images as string[])
          : ['', '', ''];
        const cleanedBio: [string, string, string] = [
          String(rawBioImgs[0] ?? ''),
          String(rawBioImgs[1] ?? ''),
          String(rawBioImgs[2] ?? ''),
        ];
        const uploadedAvatar =
          (typeof matched.avatarUrl === 'string' && matched.avatarUrl.trim()) ||
          (typeof anyMatched.avatar_url === 'string' && String(anyMatched.avatar_url).trim()) ||
          (currentUser && matched.id === currentUser.id && profileAvatarUrl.trim()) ||
          cleanedBio.find((img) => Boolean(img.trim())) ||
          '';

        setViewingPublicUser({
          ...matched,
          avatarUrl: uploadedAvatar,
          bioImages: cleanedBio,
        });
        return;
      }

      const display = (fallbackName || 'สมาชิก feeltan').trim();
      const slug = display.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'member';
      setViewingPublicUser({
        id: userId || `user-${slug}`,
        name: display,
        username: slug,
        email: '',
        category: fallbackCategory,
        rateInfo: '-',
        bio: '',
        isBanned: false,
        isVerified: false,
        completedJobs: 0,
        ratingSum: 0,
        ratingAvg: 0,
        categories: [fallbackCategory],
        avatarUrl: '',
        bioImages: ['', '', ''],
      });
    },
    [currentUser, usersList, profileAvatarUrl]
  );

  const VerifiedName = useCallback(
    ({
      userId,
      name,
      className = '',
    }: {
      userId?: string;
      name: string;
      className?: string;
    }) => {
      const verified = isUserVerified(userId, name);
      return (
        <span className={`inline-flex items-center gap-1 ${className}`}>
          <span>{name}</span>
          {verified && (
            <span className="inline-flex shrink-0 items-center rounded-full border border-rose-300/60 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-rose-200">
              {t.verifiedBadge}
            </span>
          )}
        </span>
      );
    },
    [isUserVerified, t.verifiedBadge]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const pushNotification = useCallback(
    (title: string, detail: string, targetUserId?: string, postId?: string | null) => {
      const uid = String(targetUserId ?? currentUser?.id ?? '').trim();
      if (!uid) return;
      if (supabase) {
        void supabase.from('notifications').insert({
          user_id: uid,
          post_id: postId ?? null,
          title,
          message: detail,
          is_read: false,
        });
      }
    },
    [lang]
  );


  useEffect(() => {
    if (!supabase || !currentUser) return;
    let cancelled = false;
    const mountedAt = Date.now();
    let consecutiveMisses = 0;

    const queryExists = async (
      curId: string,
      curEmail: string,
      curUsername: string
    ): Promise<{ exists: boolean; hadError: boolean }> => {
      let hadError = false;
      if (curId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(curId)) {
        const { data, error } = await supabase.from('profiles').select('id').eq('id', curId).maybeSingle();
        if (error) hadError = true;
        if (data) return { exists: true, hadError: false };
      }
      if (curEmail) {
        const { data, error } = await supabase.from('profiles').select('id').ilike('email', curEmail).limit(1).maybeSingle();
        if (error) hadError = true;
        if (data) return { exists: true, hadError: false };
      }
      if (curUsername) {
        const { data, error } = await supabase.from('profiles').select('id').ilike('username', curUsername).limit(1).maybeSingle();
        if (error) hadError = true;
        if (data) return { exists: true, hadError: false };
      }
      return { exists: false, hadError };
    };

    const verifyProfileExists = async () => {
      if (Date.now() - mountedAt < 8000) return;
      try {
        const curId = String((currentUser as { id?: string }).id || '').trim();
        const curEmail = String((currentUser as { email?: string }).email || '').trim().toLowerCase();
        const curUsername = String((currentUser as { username?: string }).username || '').trim().toLowerCase();

        const first = await queryExists(curId, curEmail, curUsername);
        if (first.exists) {
          consecutiveMisses = 0;
          return;
        }
        if (first.hadError) return;

        // Retry once after a short delay to avoid false sign-outs during sync/replication lag
        await new Promise((r) => window.setTimeout(r, 1500));
        if (cancelled) return;
        const second = await queryExists(curId, curEmail, curUsername);
        if (second.exists) {
          consecutiveMisses = 0;
          return;
        }
        if (second.hadError) return;

        consecutiveMisses += 1;
        if (!cancelled && consecutiveMisses >= 2) {
          setCurrentUser(null);
          try {
            window.localStorage.removeItem('feeltan_current_user');
            window.localStorage.removeItem('oncue_current_user');
            window.localStorage.removeItem('currentUser');
            window.sessionStorage.clear();
          } catch {}
          if (supabase.auth) {
            void supabase.auth.signOut();
          }
          showToast(lang === 'th' ? 'บัญชีนี้ถูกลบออกจากระบบแล้ว' : 'This account has been removed.');
        }
      } catch {}
    };

    const timer = window.setTimeout(() => { void verifyProfileExists(); }, 8500);
    const onFocus = () => { void verifyProfileExists(); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void verifyProfileExists();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [currentUser, lang, showToast]);
  useEffect(() => {
    let mounted = true;
    async function loadInitialData() {
      if (!supabase) return;

      const { data: dbProfiles } = await supabase.from('profiles').select('*');
      if (mounted && Array.isArray(dbProfiles)) {
        const prevByEmail = new Map<string, UserAccount>();
        usersList.forEach((u) => prevByEmail.set(u.email.toLowerCase(), u));

        const dbEmails = new Set<string>();
        const nextUsers: UserAccount[] = [];

        dbProfiles.forEach((row: Record<string, unknown>) => {
          const emailStr = String(row.email ?? '').trim().toLowerCase();
          if (!emailStr) return;
          dbEmails.add(emailStr);
          const existing = prevByEmail.get(emailStr);
          nextUsers.push({
            id: String(row.id ?? existing?.id ?? `user-${emailStr}`),
            name: String(row.full_name ?? existing?.name ?? emailStr.split('@')[0]),
            username: String(row.username ?? existing?.username ?? emailStr.split('@')[0]),
            password: existing?.password,
            email: emailStr,
            bio: String(row.bio ?? existing?.bio ?? ''),
            bioImages: [
              String(
                (Array.isArray(row.bio_images) && row.bio_images[0]) ||
                  (Array.isArray(existing?.bioImages) && existing.bioImages[0]) ||
                  ''
              ),
              String(
                (Array.isArray(row.bio_images) && row.bio_images[1]) ||
                  (Array.isArray(existing?.bioImages) && existing.bioImages[1]) ||
                  ''
              ),
              String(
                (Array.isArray(row.bio_images) && row.bio_images[2]) ||
                  (Array.isArray(existing?.bioImages) && existing.bioImages[2]) ||
                  ''
              ),
            ] as [string, string, string],
            avatarUrl: String(row.avatar_url ?? existing?.avatarUrl ?? ''),
            category: (['sound_en', 'lighting', 'sound_cue', 'av_cue'].includes(String(row.category))
              ? String(row.category)
              : existing?.category ?? 'sound_en') as CrewCategoryKey,
            rateInfo: String(row.rate_info ?? existing?.rateInfo ?? 'ตกลงหน้างาน'),
            isBanned: Boolean(row.is_banned ?? existing?.isBanned ?? false),
            bannedUntil: (row.banned_until as string | null | undefined) ?? existing?.bannedUntil ?? null,
            isVerified: Boolean(row.is_verified ?? existing?.isVerified ?? false),
            completedJobs: existing?.completedJobs ?? 0,
            ratingSum: existing?.ratingSum ?? 0,
            ratingAvg: existing?.ratingAvg ?? 0.0,
          });
        });

        setUsersList(nextUsers);
        try {
          localStorage.setItem('feeltan_users_list', JSON.stringify(nextUsers));
        } catch {}

        setCurrentUser((prevUser) => {
          if (!prevUser) return prevUser;
          const prevEmail = String(prevUser.email ?? '').trim().toLowerCase();
          const matched = nextUsers.find(
            (u) =>
              (prevEmail && u.email.toLowerCase() === prevEmail) ||
              (prevUser.id && u.id === prevUser.id)
          );
          if (!matched) {
            try {
              localStorage.removeItem('feeltan_current_user');
              localStorage.removeItem('oncue_current_user');
            } catch {}
            return null;
          }
          return {
            ...prevUser,
            isVerified: matched.isVerified,
            isBanned: matched.isBanned,
            bannedUntil: matched.bannedUntil ?? null,
          };
        });
      }

      const { data: dbPosts } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (mounted && Array.isArray(dbPosts)) {
        const now = Date.now();
        const mapped: JobPost[] = dbPosts
          .map((row: Record<string, unknown>): JobPost => {
            const startStr = String(row.start_date ?? row.event_date ?? '2026-12-20');
            const endStr = String(row.end_date ?? startStr);
            const completedAtMs = row.completed_at
              ? new Date(String(row.completed_at)).getTime()
              : undefined;
            const resolvedPostType: PostType = row.post_type === 'seek' ? 'seek' : 'hire';

            return {
              id: String(row.id ?? ''),
              authorId: String(row.author_id ?? 'user'),
              authorName: String(row.author_name ?? 'ฟิวแทน User'),
              postType: resolvedPostType,
              category: (CATEGORIES.some((c) => c.key !== 'all' && c.key === String(row.category))
                ? String(row.category)
                : 'other') as CrewCategoryKey,
              title: String(row.title ?? 'รายการงาน'),
              startDate: startStr,
              endDate: endStr,
              location: String(row.location ?? '-'),
              budget: String(row.budget ?? '-'),
              details: String(row.details ?? ''),
              isClosed: Boolean(row.is_closed),
              completedAt: Number.isFinite(completedAtMs) ? completedAtMs : undefined,
            };
          })
          .filter((p) => {
            if (p.completedAt && now - p.completedAt >= ONE_MONTH_MS) {
              void supabase?.from('posts').delete().eq('id', p.id);
              return false;
            }
            return true;
          });
        setPosts(mapped);
      }

      const rawUid = String(currentUser?.id ?? '').trim();
      const activeUid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawUid)
        ? rawUid
        : '';
      const { data: dbBookings } = activeUid
        ? await supabase
            .from('bookings')
            .select('*')
            .or(`hirer_id.eq.${activeUid},crew_id.eq.${activeUid}`)
            .order('created_at', { ascending: false })
        : { data: [] };

      if (mounted && dbBookings) {
        const mappedBookings: JobBooking[] = dbBookings.map((row: Record<string, unknown>): JobBooking => ({
          id: String(row.id ?? `booking-${Date.now()}`),
          postId: String(row.post_id ?? ''),
          postType: row.post_type === 'seek' ? 'seek' : 'hire',
          jobTitle: String(row.job_title ?? 'รายการงาน'),
          category: (['sound_en', 'lighting', 'sound_cue', 'av_cue'].includes(String(row.category))
            ? String(row.category)
            : 'sound_en') as CrewCategoryKey,
          hirerId: String(row.hirer_id ?? ''),
          hirerName: String(row.hirer_name ?? 'ผู้จ้างงาน'),
          crewId: String(row.crew_id ?? ''),
          crewName: String(row.crew_name ?? 'ทีมงาน'),
          crewBio: String(row.crew_bio ?? ''),
          crewRateInfo: String(row.crew_rate_info ?? ''),
          crewCategory: (['sound_en', 'lighting', 'sound_cue', 'av_cue'].includes(String(row.crew_category))
            ? String(row.crew_category)
            : 'sound_en') as CrewCategoryKey,
          crewRatingAvg: Number(row.crew_rating_avg ?? 5),
          crewCompletedJobs: Number(row.crew_completed_jobs ?? 0),
          status: (row.status === 'confirmed' || row.status === 'completed' || row.status === 'cancelled'
            ? row.status
            : 'pending_hirer') as JobBooking['status'],
          ratingScore: row.rating_score === null || row.rating_score === undefined ? null : Number(row.rating_score),
          reviewText: String(row.review_text ?? ''),
        }));
        const normUid = activeUid.trim().toLowerCase();
        const filteredBookings = normUid
          ? mappedBookings.filter((b) => {
              const rec = b as unknown as Record<string, unknown>;
              const hId = String(rec.hirerId ?? rec.hirer_id ?? '').trim().toLowerCase();
              const cId = String(rec.crewId ?? rec.crew_id ?? '').trim().toLowerCase();
              return hId === normUid || cId === normUid;
            })
          : [];
        if (filteredBookings.length > 0) {
          setBookings((prev) => {
            const map = new Map<string, JobBooking>();
            for (const b of prev) map.set(b.id, b);
            for (const b of filteredBookings) map.set(b.id, b);
            return Array.from(map.values());
          });
        }
      }
    }
    void loadInitialData();
if (!supabase) return;
const channel = supabase
  .channel('public-posts-realtime')
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'posts' },
    () => {
      void loadInitialData();
    }
  )
  .subscribe();

return () => {
  mounted = false;
  void supabase.removeChannel(channel);
};
  }, []);

  const openAuthModal = (mode: 'register' | 'login', message = '') => {
    setAuthMode(mode);
    setAuthError('');
    setPendingActionMessage(message);
    setAuthModalOpen(true);
  };

  const openAdminModal = () => {
    if (typeof window !== "undefined") {
      window.location.href = "/admin";
    }
  };

  const requireAuth = (actionLabel: string): boolean => {
    if (!currentUser) {
      openAuthModal(
        'register',
        lang === 'th'
          ? `กรุณาสมัครสมาชิกหรือเข้าสู่ระบบก่อนจึงจะ "${actionLabel}" ได้ครับ`
          : `Please register or log in before "${actionLabel}".`
      );
      return false;
    }
    const banInfo = getBanInfo(currentUser);
    if (banInfo.active && !isAdmin) {
      const msg = banInfo.untilText
        ? `บัญชีถูกระงับการใช้งานชั่วคราว (จะปลดล็อคอัตโนมัติวันที่ ${banInfo.untilText})`
        : 'บัญชีถูกแบนถาวรโดยแอดมิน ไม่สามารถโพสต์หรือรับงานได้';
      showToast(msg);
      return false;
    }
    return true;
  };

  const finalizeUserSession = (account: UserAccount, isNewReg: boolean) => {
    setUsersList((prev) => {
      const exists = prev.some(
        (u) => u.id === account.id || u.email.toLowerCase() === account.email.toLowerCase()
      );
      return exists
        ? prev.map((u) =>
            u.id === account.id || u.email.toLowerCase() === account.email.toLowerCase()
              ? { ...u, ...account, isVerified: u.isVerified || account.isVerified }
              : u
          )
        : [account, ...prev];
    });
    if (isNewReg) {
      try {
        const keysToClean: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && /revok|deleted|banned|removed/i.test(k)) keysToClean.push(k);
        }
        keysToClean.forEach((k) => localStorage.removeItem(k));
      } catch {}
    } else if (isUserRevokedLocally(account?.id, account?.email, account?.username)) {
      showToast(lang === 'th' ? 'บัญชีนี้ถูกลบออกจากระบบแล้ว' : 'This account has been removed.');
      return;
    }
    setCurrentUser(account);
    setAuthModalOpen(false);
    setPendingActionMessage('');
    setAuthError('');
    setAuthUsername('');
    setAuthPassword('');
    setAuthName('');
    setAuthEmail('');
    showToast(
      lang === 'th'
        ? isNewReg
          ? `สมัครสมาชิกสำเร็จ (${account.name})`
          : `เข้าสู่ระบบสำเร็จ (${account.name})`
        : isNewReg
        ? `Registered as ${account.name}`
        : `Signed in as ${account.name}`
    );

    const validAccountId = toValidUuid(String(account?.id ?? ''));
    if (supabase && account && validAccountId && isValidUuid(validAccountId)) {
      supabase
        .from('profiles')
        .upsert({
          id: validAccountId,
          full_name: account.name ?? '',
          username: account.username ?? '',
          email: account.email ?? '',
          category: account.category ?? '',
          rate_info: account.rateInfo ?? '',
          bio: account.bio ?? '',
          is_verified: Boolean(account.isVerified),
        })
        .then(({ error }) => {
          if (error) console.error('Profile upsert error:', error);
          if (error) {
            console.error('Auth profile upsert error:', error.message);
            showToast(
              lang === 'th'
                ? `บันทึกโปรไฟล์ลงฐานข้อมูลไม่สำเร็จ: ${error.message}`
                : `Failed to save profile: ${error.message}`
            );
          }
        });
    }
  };

  
  useEffect(() => {
    if (!currentUser) return;
    const kickOut = () => {
      setCurrentUser(null);
      try {
        localStorage.removeItem('feeltan_current_user');
        localStorage.removeItem('currentUser');
      } catch {}
      if (supabase?.auth) {
        void supabase.auth.signOut();
      }
      showToast(lang === 'th' ? 'บัญชีนี้ถูกลบออกจากระบบแล้ว' : 'This account has been removed.');
    };
    const isRevoked = (ids: string[] = [], emails: string[] = [], usernames: string[] = []) => {
      const curId = String((currentUser as { id?: string }).id || '');
      const curEmail = String((currentUser as { email?: string }).email || '').toLowerCase();
      const curUser = String((currentUser as { username?: string }).username || '').toLowerCase();
      return (
        (curId && ids.includes(curId)) ||
        (curEmail && emails.includes(curEmail)) ||
        (curUser && usernames.includes(curUser))
      );
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'feeltan_revoked_users' || !e.newValue) return;
      try {
        const list = JSON.parse(e.newValue);
        if (Array.isArray(list) && list.some((item) => isRevoked(item.ids, item.emails, item.usernames))) {
          kickOut();
        }
      } catch {}
    };
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel('feeltan-auth-sync');
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'USER_DELETED' && isRevoked(ev.data.ids, ev.data.emails, ev.data.usernames)) {
          kickOut();
        }
      };
    } catch {}
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      ch?.close();
    };
  }, [currentUser, lang, showToast]);

  const handleForgotPassword = async () => {
    if (!supabase?.auth) return;
    const input = authUsername.trim();
    if (!input) {
      const msg =
        lang === 'th'
          ? 'กรุณากรอกอีเมลหรือ Username ที่ใช้สมัครก่อนกดลืมรหัสผ่าน'
          : 'Please enter your email or username first.';
      setAuthError(msg);
      showToast(msg);
      return;
    }

    let targetEmail = input.includes('@') ? input.toLowerCase() : '';
    if (!targetEmail) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('email')
        .ilike('username', input)
        .limit(1)
        .maybeSingle();
      if (prof?.email) targetEmail = String(prof.email).toLowerCase();
    }

    if (!targetEmail) {
      const msg =
        lang === 'th'
          ? 'ไม่พบอีเมลที่ผูกกับบัญชีนี้'
          : 'No email found for this account.';
      setAuthError(msg);
      showToast(msg);
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      const msg = lang === 'th' ? `ส่งลิงก์ไม่สำเร็จ: ${error.message}` : error.message;
      setAuthError(msg);
      showToast(msg);
      return;
    }

    const okMsg =
      lang === 'th'
        ? `ส่งลิงก์รีเซ็ตรหัสผ่านไปที่ ${targetEmail} แล้ว กรุณาเช็กกล่องจดหมายหรือ Spam`
        : `Password reset link sent to ${targetEmail}.`;
    setAuthError(okMsg);
    showToast(okMsg);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanUsername = authUsername.trim();
    const cleanPassword = authPassword.trim();
    const cleanName = authName.trim();
    const cleanEmail = authEmail.trim().toLowerCase();

    if (!cleanUsername || !cleanPassword) {
      setAuthError(
        lang === 'th' ? 'กรุณากรอก Username และ Password' : 'Please enter Username and Password.'
      );
      return;
    }

    if (authMode === 'register') {
      if (!cleanName) {
        setAuthError(
          lang === 'th' ? 'กรุณากรอกชื่อบนระบบ' : 'Please enter your display name.'
        );
        return;
      }
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setAuthError(
          lang === 'th' ? 'กรุณากรอกอีเมลให้ถูกต้อง' : 'Please enter a valid email address.'
        );
        return;
      }

      const duplicateEmail = usersList.some((u) => u.email.toLowerCase() === cleanEmail);
      let isDupInDb = false;
      if (!duplicateEmail && supabase) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (existingProfile) isDupInDb = true;
      }

      if (duplicateEmail || isDupInDb) {
        const dupAlert =
          lang === 'th'
            ? `อีเมล "${cleanEmail}" ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น`
            : `Email "${cleanEmail}" is already in use. Please use another email.`;
        setAuthError(dupAlert);
        showToast(dupAlert);
        return;
      }

      const duplicateUsername = usersList.some(
        (u) => u.username.toLowerCase() === cleanUsername.toLowerCase()
      );
      if (duplicateUsername) {
        const userDupAlert =
          lang === 'th'
            ? 'Username นี้ถูกใช้งานแล้ว กรุณาเปลี่ยน Username'
            : 'This username is already taken.';
        setAuthError(userDupAlert);
        showToast(userDupAlert);
        return;
      }

      let authUserId = '';
      if (supabase?.auth) {
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: {
              username: cleanUsername,
              full_name: cleanName,
            },
          },
        });
        if (signUpErr) {
          const msg = signUpErr.message || 'Sign up failed';
          setAuthError(lang === 'th' ? `สมัครสมาชิกไม่สำเร็จ: ${msg}` : msg);
          showToast(lang === 'th' ? `สมัครสมาชิกไม่สำเร็จ: ${msg}` : msg);
          return;
        }
        authUserId = signUpData.user?.id ?? '';
        if (!signUpData.session) {
          const verifyMsg =
            lang === 'th'
              ? 'สมัครสำเร็จแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ'
              : 'Registered. Please verify your email before signing in.';
          setAuthError(verifyMsg);
          showToast(verifyMsg);
          return;
        }
      }

      const newAccount: UserAccount = {
        id: authUserId || `user-${cleanUsername.toLowerCase()}-${Date.now()}`,
        name: cleanName,
        username: cleanUsername,
        password: cleanPassword,
        email: cleanEmail,
        category: 'sound_en',
        rateInfo: 'ตกลงหน้างาน',
        bio: 'ฟิวแทน Member',
        isBanned: false,
        isVerified: false,
        completedJobs: 0,
        ratingSum: 0,
        ratingAvg: 0.0,
      };
      if (supabase) {
        const { data: existingByEmail } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', cleanEmail)
          .maybeSingle();
        const candidateUid =
          String(existingByEmail?.id ?? '').trim() ||
          String(sanitizeUuid(newAccount.id) ?? '').trim() ||
          String(newAccount.id ?? '').trim();
        if (isValidUuid(candidateUid)) {
          const { error: profErr } = await upsertProfileDetails(supabase, {
            userId: candidateUid,
            username: cleanUsername,
            firstName: authFirstName || cleanName,
            lastName: authLastName,
            phone: authPhone,
            email: cleanEmail,
            lineId: authLineId,
          });
          if (profErr) {
            console.error('Profile details upsert error:', profErr.message, profErr.code, profErr.details);
            showToast(
              lang === 'th'
                ? `บันทึกโปรไฟล์ไม่สำเร็จ: ${profErr.message}`
                : `Profile save failed: ${profErr.message}`
            );
          }
        }
      }

      finalizeUserSession(newAccount, true);
      return;
    }

    let loginEmail = cleanUsername.includes('@') ? cleanUsername.toLowerCase() : '';
    const matchedLocal = usersList.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername.toLowerCase() ||
        u.email.toLowerCase() === cleanUsername.toLowerCase()
    );
    if (!loginEmail && matchedLocal?.email) {
      loginEmail = matchedLocal.email.toLowerCase();
    }
    if (!loginEmail && supabase) {
      const { data: profByUser } = await supabase
        .from('profiles')
        .select('email')
        .ilike('username', cleanUsername)
        .limit(1)
        .maybeSingle();
      if (profByUser?.email) loginEmail = String(profByUser.email).toLowerCase();
    }

    if (supabase?.auth && loginEmail) {
      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: cleanPassword,
      });
      if (signInErr || !signInData.user) {
        setAuthError(
          lang === 'th'
            ? `เข้าสู่ระบบไม่สำเร็จ: ${signInErr?.message || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'}`
            : signInErr?.message || 'Invalid credentials.'
        );
        return;
      }

      const authId = signInData.user.id;
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authId)
        .maybeSingle();

      const resolvedAccount: UserAccount = {
        id: authId,
        name: String(profileRow?.full_name || matchedLocal?.name || signInData.user.user_metadata?.full_name || cleanUsername),
        username: String(profileRow?.username || matchedLocal?.username || signInData.user.user_metadata?.username || cleanUsername),
        password: '',
        email: String(profileRow?.email || loginEmail),
        category: (profileRow?.category as UserAccount['category']) || matchedLocal?.category || 'sound_en',
        rateInfo: String(profileRow?.rate_info || matchedLocal?.rateInfo || 'ตกลงหน้างาน'),
        bio: String(profileRow?.bio || matchedLocal?.bio || 'ฟิวแทน Member'),
        isBanned: Boolean(profileRow?.is_banned ?? matchedLocal?.isBanned ?? false),
        isVerified: Boolean(profileRow?.is_verified ?? matchedLocal?.isVerified ?? false),
        completedJobs: Number(profileRow?.completed_jobs ?? matchedLocal?.completedJobs ?? 0),
        ratingSum: Number(profileRow?.rating_sum ?? matchedLocal?.ratingSum ?? 0),
        ratingAvg: Number(profileRow?.rating_avg ?? matchedLocal?.ratingAvg ?? 0),
      };

      const matchedBan = getBanInfo(resolvedAccount);
      if (matchedBan.active) {
        await supabase.auth.signOut();
        setAuthError(
          matchedBan.untilText
            ? `บัญชีนี้ถูกระงับชั่วคราว จะปลดล็อคอัตโนมัติวันที่ ${matchedBan.untilText}`
            : 'บัญชีนี้ถูกแบนถาวรโดยแอดมิน'
        );
        return;
      }

      finalizeUserSession(resolvedAccount, false);
      return;
    }

    const matched = matchedLocal;
    if (!matched) {
      setAuthError(
        lang === 'th'
          ? 'ไม่พบบัญชีนี้ในระบบ กรุณาลงทะเบียนก่อนเข้าสู่ระบบ'
          : 'Account not found. Please register before logging in.'
      );
      return;
    }
    if (matched.password && matched.password !== cleanPassword) {
      setAuthError(lang === 'th' ? 'รหัสผ่านไม่ถูกต้อง' : 'Incorrect password.');
      return;
    }
    const matchedBan = getBanInfo(matched);
    if (matchedBan.active) {
      setAuthError(
        matchedBan.untilText
          ? `บัญชีนี้ถูกระงับชั่วคราว จะปลดล็อคอัตโนมัติวันที่ ${matchedBan.untilText}`
          : 'บัญชีนี้ถูกแบนถาวรโดยแอดมิน'
      );
      return;
    }
    finalizeUserSession(matched, false);
  };

  const handleConfirmDeleteUser = async (targetUser: UserAccount) => {
    setUsersList((prev) => prev.filter((u) => u.id !== targetUser.id));

    if (currentUser && currentUser.id === targetUser.id) {
      setCurrentUser(null);
      setActiveTab('feed');
    }

    if (supabase) {
      const uuidVal = toValidUuid(String(targetUser.id ?? ''));
      const { error } = await supabase.from('profiles').delete().eq('id', uuidVal);
      if (error) {
        console.error('Admin delete profile error:', error.message);
      }
    }

    setPendingDeleteUser(null);
    showToast(
      lang === 'th'
        ? `ลบแอคเค้า "${targetUser.name}" เรียบร้อยแล้ว`
        : `Deleted account "${targetUser.name}"`
    );
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveTab('feed');
    showToast(lang === 'th' ? 'ออกจากระบบแล้ว' : 'Logged out');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!isEditingProfile) {
      setIsEditingProfile(true);
      return;
    }

    const cleanName = profileName.trim() || currentUser.name;
    const cleanCategories =
      Array.isArray(profileCategories) && profileCategories.length > 0
        ? Array.from(new Set(profileCategories.filter(Boolean)))
        : [String(profileCategory || currentUser.category || 'sound_en')];
    const primaryCategory = (cleanCategories[0] || 'sound_en') as CrewCategoryKey;
    const cleanRate = profileRateInfo.trim();
    const cleanBio = profileBio.trim();
    const cleanAvatar = typeof profileAvatarUrl === 'string' ? profileAvatarUrl.trim() : '';
    const cleanBioImages: [string, string, string] = [
      typeof profileBioImages[0] === 'string' ? profileBioImages[0].trim() : '',
      typeof profileBioImages[1] === 'string' ? profileBioImages[1].trim() : '',
      typeof profileBioImages[2] === 'string' ? profileBioImages[2].trim() : '',
    ];

    const updatedUser: UserAccount = {
      ...currentUser,
      name: cleanName,
      category: primaryCategory,
      categories: cleanCategories,
      rateInfo: cleanRate,
      bio: cleanBio,
      avatarUrl: cleanAvatar,
      bioImages: cleanBioImages,
    };

    setCurrentUser(updatedUser);
    safeSetStorage('feeltan_current_user', JSON.stringify(updatedUser));

    setUsersList((prev) => {
      const nextList = prev.map((u) => {
        const sameUser =
          String(u.id) === String(currentUser.id) ||
          (currentUser.email && u.email.toLowerCase() === currentUser.email.toLowerCase());
        return sameUser ? { ...u, ...updatedUser } : u;
      });
      safeSetStorage('feeltan_users_list', JSON.stringify(nextList));
      return nextList;
    });

    setPosts((prev) =>
      prev.map((p) =>
        String(p.authorId) === String(currentUser.id)
          ? { ...p, authorName: cleanName }
          : p
      )
    );

    if (viewingPublicUser && String(viewingPublicUser.id) === String(currentUser.id)) {
      setViewingPublicUser(updatedUser);
    }

    if (supabase) {
      const uuidVal = toValidUuid(String(currentUser.id ?? ''));
      const normalizedEmail = String(currentUser.email ?? '').trim().toLowerCase();
      const { error } = await supabase.from('profiles').upsert(
        {
          id: uuidVal,
          email: normalizedEmail,
          username: currentUser.username,
          full_name: cleanName,
          category: primaryCategory,
          categories: cleanCategories,
          rate_info: cleanRate,
          bio: cleanBio,
          avatar_url: cleanAvatar,
          bio_images: cleanBioImages,
          is_verified: Boolean(currentUser.isVerified),
        },
        { onConflict: 'id' }
      );

      if (error) {
        console.error('Save profile error:', error.message);
        showToast(
          lang === 'th'
            ? `บันทึกโปรไฟล์ไม่สำเร็จ: ${error.message}`
            : `Failed to save profile: ${error.message}`
        );
        return;
      }
    }

    setIsEditingProfile(false);
    showToast(
      lang === 'th' ? 'บันทึกโปรไฟล์เรียบร้อยแล้ว' : 'Profile saved'
    );
  };


  const handleOpenPostTab = (presetType?: PostType) => {
    if (presetType === 'seek') {
      showToast(
        lang === 'th'
          ? 'โพสหางานปิดปรับปรุง'
          : 'Looking-for-work posting is under maintenance.'
      );
      return;
    }
    if (!requireAuth(t.postHire)) return;
    if (presetType) setNewPostType(presetType);
    setActiveTab('post');
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth(newPostType === 'hire' ? t.postHire : t.postSeek)) return;
    if (!currentUser) return;

    if (!newPostTitle.trim()) {
      showToast(lang === 'th' ? 'กรุณากรอกหัวข้อโพสต์' : 'Please enter a title.');
      return;
    }

    if (!newPostStartDate) {
      showToast(lang === 'th' ? 'กรุณาระบุวันเริ่มงาน' : 'Please select start date.');
      return;
    }

    const safeEndDate =
      newPostEndDate && newPostEndDate >= newPostStartDate ? newPostEndDate : newPostStartDate;

    const resolvedCategory: CrewCategoryKey = (newPostCategory || 'sound_en') as CrewCategoryKey;
    const trimmedTitle = newPostTitle.trim();
    const effectiveEndDate = newPostEndDate || newPostStartDate;
    if (editingPostId) {
      const targetId = editingPostId;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === targetId
            ? {
                ...p,
                postType: newPostType,
                category: resolvedCategory,
                title: trimmedTitle,
                startDate: newPostStartDate,
                endDate: effectiveEndDate,
                location: newPostLocation.trim() || '-',
                budget: newPostBudget.trim() || '-',
                details: newPostDetails.trim(),
              }
            : p
        )
      );
      setEditingPostId(null);
      setNewPostTitle('');
      setNewPostBudget('');
      setNewPostDetails('');
      setNewPostCustomRole('');
      setActiveTab('feed');
      showToast(lang === 'th' ? 'บันทึกการแก้ไขโพสต์แล้ว' : 'Post updated');

      if (supabase) {
        const postUuid = toValidUuid(String(targetId));
        const { data, error } = await supabase
          .from('posts')
          .update({
            post_type: newPostType,
            category: resolvedCategory,
            title: trimmedTitle,
            event_date: newPostStartDate,
            start_date: newPostStartDate,
            end_date: effectiveEndDate,
            location: newPostLocation.trim() || '-',
            budget: newPostBudget.trim() || '-',
            details: newPostDetails.trim(),
          })
          .eq('id', postUuid)
          .select('id');
        if (error || !data || data.length === 0) {
          showToast(
            lang === 'th'
              ? `อัปเดตโพสต์ไม่สำเร็จ: ${error?.message || 'ไม่พบแถวหรือไม่มีสิทธิ์แก้ไข'}`
              : `Failed to update post: ${error?.message || 'Not found or permission denied'}`
          );
        }
      }
      return;
    }

    const created: JobPost = {
      id: `post-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      postType: newPostType,
      category: newPostCategory,
      title: newPostTitle.trim(),
      startDate: newPostStartDate,
      endDate: safeEndDate,
      location: newPostLocation.trim() || (lang === 'th' ? 'ยังไม่ระบุสถานที่' : 'TBD'),
      budget: newPostBudget.trim() || (lang === 'th' ? 'ตกลงหน้างาน' : 'Negotiable'),
      details: newPostDetails.trim(),
      isClosed: false,
    };

    setPosts((prev) => [created, ...prev]);
    setNewPostTitle('');
    setNewPostLocation('');
    setNewPostBudget('');
    setNewPostDetails('');
    setNewPostCustomRole('');
    setActiveTab('feed');
    showToast(lang === 'th' ? 'เผยแพร่โพสต์แล้ว' : 'Post published');
    pushNotification(
      lang === 'th' ? 'มีโพสต์ใหม่' : 'New post',
      `${currentUser.name}: "${created.title}" (${formatDateRange(created.startDate, created.endDate)})`
    );

    if (supabase) {
      const postId = toValidUuid(String(created.id ?? ""));
      const authorUuid = toValidUuid(String(currentUser.id ?? ""));
      const payload = {
        id: postId,
        author_id: authorUuid,
        author_name: currentUser.name,
        post_type: created.postType,
        category: created.category,
        title: created.title,
        event_date: created.startDate,
        start_date: created.startDate,
        end_date: created.endDate,
        location: created.location,
        budget: created.budget,
        details: created.details,
        is_closed: false,
      };

      void (async () => {
        try {
          // Ensure author profile row exists before inserting post to satisfy posts_author_id_fkey
          const profilePayload: Record<string, unknown> = {
            id: authorUuid,
            full_name: currentUser.name,
            username: currentUser.username || currentUser.name,
            email: currentUser.email || null,
            category: currentUser.category,
            rate_info: currentUser.rateInfo,
          };
          const { error: profileErr } = await supabase
            .from('profiles')
            .upsert(profilePayload, { onConflict: 'id' });
          if (profileErr) {
            console.warn('Profile upsert before post insert warning:', profileErr.message);
          }

          const sanitizedPayload: Record<string, unknown> = { ...payload };
          for (const key of ['author_id', 'user_id', 'owner_id', 'accepted_user_id', 'hired_user_id']) {
            if (key in sanitizedPayload && !String(sanitizedPayload[key] || '').trim()) {
              sanitizedPayload[key] = null;
            }
          }
          if ('id' in sanitizedPayload && !String(sanitizedPayload.id || '').trim()) {
            delete sanitizedPayload.id;
          }
          let { error } = await supabase.from('posts').insert(sanitizedPayload);

          if (error && error.message.includes('posts_author_id_fkey')) {
            // Fallback: look up an existing profile id or retry with null author_id if nullable
            const { data: existingProfile } = await supabase
              .from('profiles')
              .select('id')
              .limit(1)
              .maybeSingle();

            if (existingProfile?.id) {
              const retry = await supabase
                .from('posts')
                .insert({ ...payload, author_id: String(existingProfile.id) });
              error = retry.error;
            } else {
              const retryNull = await supabase
                .from('posts')
                .insert({ ...payload, author_id: null });
              error = retryNull.error;
            }
          }

          if (error) {
            console.error('Post insert error:', error.message);
            showToast(
              lang === 'th'
                ? `บันทึกโพสต์ไม่สำเร็จ: ${error.message}`
                : `Failed to save post: ${error.message}`
            );
          }
        } catch (err) {
          console.error('Post insert unexpected error:', err);
        }
      })();
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const resolveBookingCrewUuid = async (
client: NonNullable<typeof supabase>,
user: { id?: string; email?: string; name?: string; username?: string }
): Promise<string | null> => {
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const email = String(user?.email ?? '').trim().toLowerCase();
if (email && email.includes('@')) {
  const { data: byEmail, error } = await client
    .from('profiles')
    .select('id')
    .ilike('email', email)
    .limit(1)
    .maybeSingle();
  const foundEmail = !error ? sanitizeUuid(byEmail?.id) : null;
  if (foundEmail && uuidRegex.test(foundEmail)) return foundEmail;
}

const username = String(user?.username ?? user?.name ?? '').trim().toLowerCase();
if (username) {
  const { data: byUser, error } = await client
    .from('profiles')
    .select('id')
    .ilike('username', username)
    .limit(1)
    .maybeSingle();
  const foundUser = !error ? sanitizeUuid(byUser?.id) : null;
  if (foundUser && uuidRegex.test(foundUser)) return foundUser;
}

try {
  const { data: authData } = await client.auth.getUser();
  const authId = sanitizeUuid(authData?.user?.id);
  if (authId && uuidRegex.test(authId)) return authId;
} catch {
  // ignore auth lookup error
}

const direct = sanitizeUuid(user?.id);
if (direct && uuidRegex.test(direct)) return direct;

const seed = email || username || String(user?.id ?? '').trim();
if (seed && typeof toValidUuid === 'function') {
  const deterministic = sanitizeUuid(toValidUuid(seed));
  if (deterministic && uuidRegex.test(deterministic)) return deterministic;
}

return null;
};

  const isBookingHirer = (
    booking: JobBooking & { hirer_id?: string; post_id?: string },
    postsList: JobPost[],
    user: { id?: string; email?: string; name?: string } | null
  ): boolean => {
    if (!user) return false;
    const userIds = [user.id, (user as { email?: string }).email]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .filter(Boolean);
    const bHirerIds = [booking.hirerId, booking.hirer_id]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .filter(Boolean);
    if (bHirerIds.some((id) => userIds.includes(id))) return true;

    const postId = String(booking.postId ?? booking.post_id ?? '').trim();
    if (!postId) return false;
    const matchedPost = postsList.find((p) => String(p.id) === postId);
    if (!matchedPost) return false;
    const ownerIds = [
      matchedPost.authorId,
      (matchedPost as { author_id?: string }).author_id,
    ]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .filter(Boolean);
    return ownerIds.some((id) => userIds.includes(id));
  };

  const broadcastLiveSync = (
    action: 'bookings_changed' | 'posts_changed' | 'full_sync',
    payload?: Record<string, unknown>
  ) => {
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('feeltan:live-sync', { detail: { action, payload } }));
        if ('BroadcastChannel' in window) {
          const ch = new BroadcastChannel('feeltan_sync');
          ch.postMessage({ action, payload, ts: Date.now() });
          ch.close();
        }
      } catch {
        // ignore channel errors
      }
    }
    if (action === 'bookings_changed' || action === 'full_sync') {
      const uid = String(currentUser?.id ?? '').trim();
      if (uid) {
        void (loadBookingsFromSupabase as (userId: string) => Promise<void>)(uid);
      }
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const triggerReload = () => {
      const uid = String(currentUser?.id ?? '').trim();
      if (uid) {
        void (loadBookingsFromSupabase as (userId: string) => Promise<void>)(uid);
      }
    };
    const onCustomSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: string }>).detail;
      if (!detail?.action || detail.action === 'bookings_changed' || detail.action === 'full_sync') {
        triggerReload();
      }
    };
    window.addEventListener('feeltan:live-sync', onCustomSync);

    let ch: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel('feeltan_sync');
      ch.onmessage = (ev: MessageEvent<{ action?: string }>) => {
        const action = ev.data?.action;
        if (!action || action === 'bookings_changed' || action === 'full_sync') {
          triggerReload();
        }
      };
    }

    return () => {
      window.removeEventListener('feeltan:live-sync', onCustomSync);
      ch?.close();
    };
  }, [currentUser?.id]);

  const handleAcceptOrApplyJob = (post: JobPost) => {
    if (!requireAuth(post.postType === 'seek' ? t.applySeekJob : t.acceptJob)) return;
    if (!currentUser) return;

    const myIds = [currentUser.id, currentUser.email, currentUser.name]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .filter(Boolean);

    const existingMine = bookings.filter((b) => {
      if (String(b.postId) !== String(post.id)) return false;
      const crewIds = [b.crewId, (b as { crew_id?: string }).crew_id, b.crewName]
        .map((v) => String(v ?? '').trim().toLowerCase())
        .filter(Boolean);
      return crewIds.some((id) => myIds.includes(id));
    });

    if (existingMine.length > 0) {
      const idsToRemove = existingMine.map((b) => b.id);
      setBookings((prev) => {
        const next = prev.filter((b) => !idsToRemove.includes(b.id));
        const activeUserId = String(currentUser.id ?? '').trim();
        if (activeUserId) {
          safeSetStorage(`feeltan_bookings_${activeUserId}`, JSON.stringify(next));
        }
        return next;
      });
      broadcastLiveSync('bookings_changed');

      if (supabase) {
        void (async () => {
          const { error: delByIdErr } = await supabase
            .from('bookings')
            .delete()
            .in('id', idsToRemove);
          if (delByIdErr) {
            console.error('Booking delete by id error:', delByIdErr.message);
          }
          if (currentUser?.id && post?.id) {
            await supabase
              .from('bookings')
              .delete()
              .eq('post_id', post.id)
              .eq('crew_id', currentUser.id);
          }
          broadcastLiveSync('bookings_changed');
        })();
      }

      showToast(lang === 'th' ? 'ยกเลิกการสมัครแล้ว' : 'Application cancelled.');
      return;
    }

    const bookingId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const rawHirerId = String(
      post.authorId ?? (post as { author_id?: string }).author_id ?? ''
    ).trim();
    const cleanHirerId = sanitizeUuid(rawHirerId) ?? rawHirerId;

    const newBooking: JobBooking = {
      id: bookingId,
      postId: post.id,
      postType: post.postType,
      jobTitle: post.title,
      category: post.category,
      hirerId: cleanHirerId,
      hirerName: post.authorName,
      crewId: currentUser.id,
      crewName: currentUser.name,
      crewBio: currentUser.bio ?? '',
      crewRateInfo: currentUser.rateInfo ?? '',
      crewCategory: currentUser.category ?? post.category,
      crewRatingAvg: currentUser.ratingAvg ?? 5,
      crewCompletedJobs: currentUser.completedJobs ?? 0,
      status: 'pending_hirer',
      ratingScore: null,
      reviewText: '',
    };

    setBookings((prev) => {
      const next = [newBooking, ...prev];
      const activeUserId = String(currentUser.id ?? '').trim();
      if (activeUserId) {
        safeSetStorage(`feeltan_bookings_${activeUserId}`, JSON.stringify(next));
      }
      return next;
    });
    broadcastLiveSync('bookings_changed');

    if (supabase) {
      void (async () => {
        const resolvedCrewUuid = await resolveBookingCrewUuid(supabase, currentUser);
        if (!resolvedCrewUuid) {
          showToast(
            lang === 'th'
              ? 'กรุณาเข้าสู่ระบบด้วยบัญชีที่ผูก UUID ก่อนบันทึกคิว'
              : 'Please sign in with a UUID-linked account to save bookings.'
          );
          return;
        }

        const { error: crewProfileErr } = await supabase
          .from('profiles')
          .upsert(
            {
              id: resolvedCrewUuid,
              full_name: currentUser.name ?? '',
              username: (currentUser as { username?: string }).username ?? currentUser.name ?? '',
              email: currentUser.email ?? '',
            },
            { onConflict: 'id', ignoreDuplicates: false }
          );
        if (crewProfileErr) {
          console.warn('Ensure crew profile before booking insert:', crewProfileErr.message);
        }

        const { error } = await supabase.from('bookings').insert({
          id: newBooking.id,
          post_id: newBooking.postId,
          post_type: newBooking.postType,
          job_title: newBooking.jobTitle,
          category: newBooking.category,
          hirer_id:
            sanitizeUuid(newBooking.hirerId) ||
            sanitizeUuid(String((post as unknown as Record<string, unknown>).authorId ?? (post as unknown as Record<string, unknown>).author_id ?? '')) ||
            null,
          hirer_name: newBooking.hirerName,
          crew_id: resolvedCrewUuid,
          crew_name: newBooking.crewName,
          crew_bio: newBooking.crewBio,
          crew_rate_info: newBooking.crewRateInfo,
          crew_category: newBooking.crewCategory,
          crew_rating_avg: newBooking.crewRatingAvg,
          crew_completed_jobs: newBooking.crewCompletedJobs,
          status: newBooking.status,
          rating_score: newBooking.ratingScore,
          review_text: newBooking.reviewText,
        });

        if (error) {
          console.error('Booking insert error:', error.message, error.code, error.details, error.hint);
          showToast(
            lang === 'th'
              ? `บันทึกคิวไม่สำเร็จ: ${error.message}`
              : `Failed to save booking: ${error.message}`
          );
          return;
        }

        setBookings((prev) => {
          const next = prev.map((b) =>
            b.id === newBooking.id ? { ...b, crewId: resolvedCrewUuid } : b
          );
          const syncUids = Array.from(
            new Set(
              [String(currentUser.id ?? '').trim(), resolvedCrewUuid.trim()].filter(Boolean)
            )
          );
          for (const uid of syncUids) {
            safeSetStorage(`feeltan_bookings_${uid}`, JSON.stringify(next));
          }
          return next;
        });
        broadcastLiveSync('bookings_changed');
      })();
    }

    showToast(
      lang === 'th'
        ? post.postType === 'seek'
          ? 'กดจ้างแล้ว! ขึ้นในคิวให้ผู้จ้างเลือกและยืนยัน'
          : 'กดสมัครงานแล้ว! ขึ้นในคิวให้ผู้จ้างเลือกและยืนยัน'
        : 'Submitted! Added to queue for hirer selection.'
    );
  };

  const handleGoSelectApplicant = () => {
    if (!requireAuth(t.goSelectApplicant)) return;
    setActiveTab('jobs');
  };

  const loadBookingsFromSupabase = async (userId: string) => {
    if (!supabase || !userId) return;
    const normalizedId = userId.trim().toLowerCase();

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      if (error) console.warn('loadBookingsFromSupabase error:', error.message, error.code);
      return;
    }

    const ownedPostIds = new Set(
      posts
        .filter((p) => {
          const rec = p as unknown as Record<string, unknown>;
          const aid = String(rec.authorId ?? rec.author_id ?? '').trim().toLowerCase();
          return aid && aid === normalizedId;
        })
        .map((p) => String(p.id))
    );

    const filtered = data.filter((row: Record<string, unknown>) => {
      const hId = String(row.hirer_id ?? row.hirerId ?? '').trim().toLowerCase();
      const cId = String(row.crew_id ?? row.crewId ?? '').trim().toLowerCase();
      const pId = String(row.post_id ?? row.postId ?? '');
      return hId === normalizedId || cId === normalizedId || (pId && ownedPostIds.has(pId));
    });

    const mapped: JobBooking[] = filtered.map((row: Record<string, unknown>) => ({
      id: String(row.id ?? ''),
      postId: String(row.post_id ?? row.postId ?? ''),
      postType: (row.post_type === 'seek' ? 'seek' : 'offer') as JobBooking['postType'],
      jobTitle: String(row.job_title ?? row.jobTitle ?? ''),
      category: String(row.category ?? 'sound') as JobBooking['category'],
      hirerId: String(row.hirer_id ?? row.hirerId ?? ''),
      hirerName: String(row.hirer_name ?? row.hirerName ?? ''),
      crewId: String(row.crew_id ?? row.crewId ?? ''),
      crewName: String(row.crew_name ?? row.crewName ?? ''),
      crewBio: String(row.crew_bio ?? row.crewBio ?? ''),
      crewRateInfo: String(row.crew_rate_info ?? row.crewRateInfo ?? ''),
      crewCategory: String(row.crew_category ?? row.category ?? 'sound') as JobBooking['crewCategory'],
      crewRatingAvg: Number(row.crew_rating_avg ?? 5),
      crewCompletedJobs: Number(row.crew_completed_jobs ?? 0),
      status: (row.status === 'confirmed' ? 'confirmed' : 'pending_hirer') as JobBooking['status'],
      ratingScore: row.rating_score == null ? null : Number(row.rating_score),
      reviewText: String(row.review_text ?? ''),
    }));

    setBookings((prev) => {
      const byId = new Map<string, JobBooking>();
      for (const b of mapped) byId.set(b.id, b);
      for (const b of prev) {
        if (!byId.has(b.id)) byId.set(b.id, b);
      }
      const next = Array.from(byId.values());
      safeSetStorage(`feeltan_bookings_${userId}`, JSON.stringify(next));
      return next;
    });
  };

useEffect(() => {
  const uid = String(currentUser?.id ?? '').trim();
  if (!uid || !supabase) return;
  void loadBookingsFromSupabase(uid);

  const channel = supabase
    .channel(`feeltan-bookings-sync-${uid}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'bookings' },
      () => {
        void loadBookingsFromSupabase(uid);
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}, [currentUser?.id]);

  const getAccountCompletedStats = (accountId: string) => {
    const uid = String(accountId || '').trim().toLowerCase();
    const completedList = bookings.filter((b) => {
      if (b.status !== 'completed') return false;
      const crewMatch = String(b.crewId || '').trim().toLowerCase() === uid;
      const hirerMatch = String(b.hirerId || '').trim().toLowerCase() === uid;
      return crewMatch || hirerMatch;
    });
    const rated = completedList.filter((b) => typeof b.ratingScore === 'number' && b.ratingScore > 0);
    const avg =
      rated.length > 0
        ? Number(
            (
              rated.reduce((sum, b) => sum + Number(b.ratingScore || 0), 0) / rated.length
            ).toFixed(1)
          )
        : 0;
    return {
      completedList,
      completedCount: completedList.length,
      avgRating: avg,
    };
  };

  const handleHirerConfirmApplicant = (booking: JobBooking) => {
    if (!requireAuth(t.confirmApplicant)) return;
    if (!isBookingHirer(booking, posts, currentUser)) {
      showToast(lang === 'th' ? 'เฉพาะเจ้าของโพสต์เท่านั้นที่กดยืนยันได้' : 'Only the post owner can confirm.');
      return;
    }

    setBookings((prev) => {
      const next: JobBooking[] = prev.map((b) => (b.id === booking.id ? { ...b, status: 'confirmed' as const } : b));
      const activeUserId = String(currentUser?.id ?? ''); if (activeUserId) safeSetStorage(`feeltan_bookings_${activeUserId}`, JSON.stringify(next));
        broadcastLiveSync('bookings_changed');
      return next;
    });
    setPosts((prev) => {
      const nextPosts = prev.map((p) => (p.id === booking.postId ? { ...p, isClosed: true } : p));
      safeSetStorage('feeltan_posts', JSON.stringify(nextPosts));
          broadcastLiveSync('posts_changed');
      return nextPosts;
    });

    showToast(
      lang === 'th'
        ? `ยืนยันผู้สมัคร "${booking.crewName}" แล้ว`
        : `Confirmed applicant "${booking.crewName}".`
    );
    pushNotification(lang === 'th' ? 'ยืนยันผู้สมัครแล้ว' : 'Applicant Confirmed', `ยืนยัน "${booking.crewName}" สำหรับ "${booking.jobTitle}"`
    , undefined, null);
    safeSetStorage(
      'feeltan_bookings',
      JSON.stringify(
        bookings.map((b) => (b.id === booking.id ? { ...b, status: 'confirmed' as const } : b))
      )
    );
    safeSetStorage(
      'feeltan_posts',
      JSON.stringify(
        posts.map((p) => (p.id === booking.postId ? { ...p, isClosed: true } : p))
      )
    );
    broadcastLiveSync('bookings_changed');
    broadcastLiveSync('posts_changed');

    if (supabase) {
      void (async () => {
        const { error: bookingErr } = await supabase
          .from('bookings')
          .update({ status: 'confirmed' })
          .eq('id', booking.id);
        if (bookingErr) {
          console.warn('Supabase confirm booking failed:', bookingErr);
        }

        const { error: postErr } = await supabase
          .from('posts')
          .update({ is_closed: true })
          .eq('id', booking.postId);
        if (postErr) {
          console.warn('Supabase close post failed:', postErr);
        }
      })();
    }
    setActiveChatBooking({ ...booking, status: 'confirmed' });


  };

  const handleCancelMyApplication = async (post: JobPost) => {
    if (!requireAuth(t.cancelApplyJob) || !currentUser) return;

    const myIds = [currentUser.id, currentUser.email, currentUser.name]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .filter(Boolean);

    const targets = bookings.filter((b) => {
      if (String(b.postId) !== String(post.id)) return false;
      const rawB = b as unknown as Record<string, unknown>;
      const crewIds = [b.crewId, rawB.crew_id, b.crewName]
        .map((v) => String(v ?? '').trim().toLowerCase())
        .filter(Boolean);
      return crewIds.some((id) => myIds.includes(id));
    });

    if (supabase) {
      for (const b of targets) {
        const { error } = await supabase.from('bookings').delete().eq('id', b.id);
        if (error) {
          console.error('Cancel booking delete error:', error.message, error.code);
          showToast(
            lang === 'th'
              ? `ยกเลิกสมัครไม่สำเร็จ: ${error.message}`
              : `Failed to cancel application: ${error.message}`
          );
          return;
        }
      }
      const uidUuid = sanitizeUuid(currentUser.id);
      if (uidUuid) {
        const { error: fallbackErr } = await supabase
          .from('bookings')
          .delete()
          .eq('post_id', post.id)
          .eq('crew_id', uidUuid);
        if (fallbackErr) {
          console.warn('Cancel booking fallback delete warning:', fallbackErr.message);
        }
      }
    }

    const targetIds = new Set(targets.map((b) => String(b.id)));
    setBookings((prev) => {
      const next = prev.filter((b) => {
        if (targetIds.has(String(b.id))) return false;
        const samePost = String(b.postId) === String(post.id);
        const rawB = b as unknown as Record<string, unknown>;
        const crewIds = [b.crewId, rawB.crew_id, b.crewName]
          .map((v) => String(v ?? '').trim().toLowerCase())
          .filter(Boolean);
        return !(samePost && crewIds.some((id) => myIds.includes(id)));
      });
      safeSetStorage('feeltan_bookings', JSON.stringify(next));
      const activeUserId = String(currentUser.id ?? '');
      if (activeUserId) safeSetStorage(`feeltan_bookings_${activeUserId}`, JSON.stringify(next));
      return next;
    });

    showToast(t.applyCancelled);
  };

  const handleHirerCancelApplicant = (booking: JobBooking) => {
      if (!requireAuth(t.cancelApplicant)) return;
      if (!isBookingHirer(booking, posts, currentUser)) {
        showToast(
          lang === 'th'
            ? 'เฉพาะเจ้าของโพสต์เท่านั้นที่ยกเลิกรายชื่อได้'
            : 'Only the post owner can cancel applicants.'
        );
        return;
      }

      const targetBookingId = String(booking.id);
      const targetPostId = String(booking.postId);
      const targetCrewId = String(booking.crewId);
      if (supabase) {
        void supabase
          .from('bookings')
          .delete()
          .eq('id', targetBookingId)
          .then(({ error }) => {
            if (error) {
              console.error('Hirer cancel booking delete error:', error.message, error.code);
            }
          });
      }

      const remainingConfirmed = bookings.some(
        (b) =>
          String(b.id) !== targetBookingId &&
          String(b.postId) === targetPostId &&
          b.status === 'confirmed'
      );

      setBookings((prev) => {
        const next = prev.filter((b) => String(b.id) !== targetBookingId);
        const activeUserId = String(currentUser?.id ?? ''); if (activeUserId) safeSetStorage(`feeltan_bookings_${activeUserId}`, JSON.stringify(next));
        broadcastLiveSync('bookings_changed');
        return next;
      });

      if (!remainingConfirmed) {
        setPosts((prev) => {
          const nextPosts = prev.map((p) =>
            String(p.id) === targetPostId ? { ...p, isClosed: false } : p
          );
          safeSetStorage('feeltan_posts', JSON.stringify(nextPosts));
          broadcastLiveSync('posts_changed');
          return nextPosts;
        });
      }

      if (supabase) {
        void (async () => {
          try {
            const { error: delByIdErr } = await supabase
              .from('bookings')
              .delete()
              .eq('id', booking.id);
            if (delByIdErr) {
              console.error('Supabase delete by id error:', delByIdErr);
            }
            if (targetPostId && targetCrewId) {
              const { error: delPairErr } = await supabase
                .from('bookings')
                .delete()
                .eq('post_id', booking.postId)
                .eq('crew_id', booking.crewId);
              if (delPairErr) {
                console.error('Supabase delete by post/crew error:', delPairErr);
              }
            }
          } catch (err) {
            console.error('Failed to delete booking from Supabase:', err);
          }
        })();
      }

      showToast(
        lang === 'th' ? `นำ "${booking.crewName}" ออกจากรายการแล้ว` : `Removed "${booking.crewName}"`
      );
      pushNotification(lang === 'th' ? 'นำผู้สมัครออก' : 'Applicant removed', `นำ "${booking.crewName}" ออกจาก "${booking.jobTitle}"`
      , undefined, null);
    };

    const handleCrewFinishJob = (bookingId: string) => {
    if (!requireAuth(t.crewFinishJob)) return;
    let finishedTitle = '';

    setBookings((prev) =>
      prev.map((b) => {
        if (b.id === bookingId) {
          finishedTitle = b.jobTitle;
          return { ...b, status: 'pending_hirer_completion' };
        }
        return b;
      })
    );

    showToast(
      lang === 'th'
        ? 'กดจบงานแล้ว! รอผู้จ้างยืนยันจบงานพร้อมให้ดาว/รีวิว'
        : 'Marked finished! Waiting for hirer confirmation + rating.'
    );
    pushNotification(lang === 'th'
        ? 'กดจบงาน • รอผู้จ้างยืนยันจบงาน'
        : 'Finished • Awaiting hirer confirm', `"${finishedTitle}" รอผู้จ้างยืนยันจบงานและให้คะแนน/รีวิว`
    , undefined, null);
  };

  const handleHirerConfirmCompletion = async (payload: { rating: number; review: string }) => {
    if (!completingBooking) return;
    const target = completingBooking;
    const finishedAtMs = Date.now();

    setBookings((prev) =>
      prev.map((b) =>
        b.id === target.id
          ? {
              ...b,
              status: 'completed',
              ratingScore: payload.rating,
              reviewText: payload.review,
              completedAt: finishedAtMs,
            }
          : b
      )
    );

    setPosts((prev) =>
      prev.map((p) => (p.id === target.postId ? { ...p, completedAt: finishedAtMs } : p))
    );

    if (supabase) {
      void supabase
        .from('posts')
        .update({ completed_at: new Date(finishedAtMs).toISOString() })
        .eq('id', target.postId);
    }

    setUsersList((prev) =>
      prev.map((u) => {
        if (u.id !== target.crewId) return u;
        const nextCount = u.completedJobs + 1;
        const nextSum = u.ratingSum + payload.rating;
        const nextAvg = Number((nextSum / nextCount).toFixed(1));
        return { ...u, completedJobs: nextCount, ratingSum: nextSum, ratingAvg: nextAvg };
      })
    );

    if (currentUser?.id === target.crewId) {
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const nextCount = prev.completedJobs + 1;
        const nextSum = prev.ratingSum + payload.rating;
        return {
          ...prev,
          completedJobs: nextCount,
          ratingSum: nextSum,
          ratingAvg: Number((nextSum / nextCount).toFixed(1)),
        };
      });
    }

    showToast(
      lang === 'th'
        ? `ยืนยันจบงานและให้ ★ ${(Number(payload.rating ?? 0) || 0).toFixed(1)} แล้ว (โพสต์จะถูกลบอัตโนมัติหลังจบงาน 1 เดือน)`
        : `Confirmed completion & rated ★ ${(Number(payload.rating ?? 0) || 0).toFixed(1)} (Post auto-deletes 1 month after completion)`
    );
    pushNotification(lang === 'th'
        ? `ยืนยันจบงานแล้ว • ★ ${(Number(payload.rating ?? 0) || 0).toFixed(1)}`
        : `Job completed • ★ ${(Number(payload.rating ?? 0) || 0).toFixed(1)}`, `"${target.jobTitle}"${payload.review ? ` • "${payload.review}"` : ''}`
    , undefined, null);

    setCompletingBooking(null);
  };

  const calendarDays = useMemo(() => {
    const firstDayWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
    const totalDaysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string }> = [];

    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ day: null, iso: `empty-${i}` });
    }
    for (let d = 1; d <= totalDaysInMonth; d++) {
      cells.push({ day: d, iso: toISODate(calendarYear, calendarMonth, d) });
    }
    return cells;
  }, [calendarYear, calendarMonth]);

  const calendarMonthLabel = useMemo(() => {
    const dt = new Date(calendarYear, calendarMonth, 1);
    return dt.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [calendarYear, calendarMonth, lang]);

  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarYear((y) => y - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarYear((y) => y + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchCategory = selectedCategory === 'all' || post.category === selectedCategory;
      if (!matchCategory) return false;

      if (
        selectedCalendarDate &&
        !isDateWithinRange(selectedCalendarDate, post.startDate, post.endDate)
      ) {
        return false;
      }

      if (postTypeFilter === 'closed') return post.isClosed;
      if (postTypeFilter === 'all') return !post.isClosed;
      return !post.isClosed && post.postType === postTypeFilter;
    });
  }, [posts, selectedCategory, selectedCalendarDate, postTypeFilter]);

  const markAllNotificationsRead = () => {
  };

  const weekdayLabels =
    lang === 'th'
      ? ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="min-h-screen w-full bg-[#060508] text-white sm:py-4">
      {(() => {
        const ban = getBanInfo(currentUser);
        if (!ban.active || isAdmin) return null;
        return (
          <div
            data-feeltan-ban-banner="true"
            className="w-full border-b border-rose-700/70 bg-rose-950/90 px-4 py-3 text-center text-sm text-rose-100"
          >
            {ban.untilText
              ? `บัญชีของคุณถูกระงับการใช้งานชั่วคราว ไม่สามารถโพสต์หางานหรือรับงานได้ — ระบบจะปลดล็อคอัตโนมัติวันที่ ${ban.untilText}`
              : 'บัญชีของคุณถูกแบนถาวรโดยแอดมิน ไม่สามารถโพสต์หางานหรือรับงานได้'}
          </div>
        );
      })()}
      <div className="ruby-neon-shell relative mx-auto flex min-h-screen w-full max-w-[430px] flex-col overflow-x-hidden pb-24 sm:min-h-[calc(100vh-2rem)] sm:rounded-[32px] sm:border sm:border-rose-500/30">
        <header className="sticky top-0 z-30 border-b border-rose-500/20 bg-[#0A0609]/90 px-3.5 py-2.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className="flex items-center gap-2 text-left"
            >
              <span className="ruby-neon-btn inline-flex h-8 items-center justify-center rounded-xl px-2.5 text-xs font-black tracking-tight text-white">
                FeelTan
              </span>
              <span className="text-sm font-extrabold tracking-tight text-white">ฟิวแทน</span>
            </button>

            <div className="flex items-center gap-1.5">
              <div className="flex rounded-xl border border-rose-500/30 bg-[#080508] p-0.5 text-[10px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setLang('th')}
                  className={`rounded-lg px-2 py-1 transition ${
                    lang === 'th' ? 'ruby-neon-btn text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  ไทย
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`rounded-lg px-2 py-1 transition ${
                    lang === 'en' ? 'ruby-neon-btn text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  EN
                </button>
              </div>

              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isAdmin) {
                      setActiveTab('admin');
                    } else {
                      setActiveTab('account');
                      markAllNotificationsRead();
                    }
                  }}
                  className="ruby-sheen-card flex items-center gap-1.5 rounded-xl border border-rose-400/45 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  <span className="max-w-[115px] truncate">
                    <VerifiedName userId={currentUser.id} name={isAdmin ? 'Admin' : currentUser.name} />
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="ruby-neon-btn rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                >
                  {t.registerOrLogin}
                </button>
              )}
            </div>
          </div>
        </header>

        {toastMsg && (
          <div className="px-3.5 pt-2.5">
            <div className="ruby-sheen-card rounded-xl border border-rose-400/50 px-3 py-2 text-xs font-semibold text-rose-100">
              {toastMsg}
            </div>
          </div>
        )}

        <main className="flex-1 px-3.5 pt-3">
          {activeTab === 'feed' && (
            <div className="space-y-3">
              <section className="ruby-sheen-banner rounded-2xl border border-rose-400/35 p-3.5">
                <p className="text-[10px] font-black tracking-widest text-rose-200">{t.heroTitle}</p>
                <h1 className="mt-1 text-sm font-extrabold leading-snug text-white">{t.heroSubtitle}</h1>
                {!currentUser && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-rose-100/80">{t.heroGuestNote}</p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenPostTab('hire')}
                    className="ruby-neon-btn rounded-xl py-2 text-xs font-extrabold text-white"
                  >
                    {t.postHire}
                  </button>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title={lang === 'th' ? 'ปิดปรับปรุง' : 'Under maintenance'}
                    onClick={() =>
                      showToast(
                        lang === 'th'
                          ? 'โพสหางานปิดปรับปรุง'
                          : 'Looking-for-work posting is under maintenance.'
                      )
                    }
                    className="cursor-not-allowed rounded-xl border border-rose-300/25 bg-black/40 py-2 text-xs font-extrabold text-rose-200/55 opacity-60"
                  >
                    {t.postSeek}
                  </button>
                </div>
              </section>

              <section className="ruby-sheen-card space-y-2.5 rounded-2xl border border-rose-500/25 p-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-rose-500/25 bg-[#080508] p-1">
                  <button
                    type="button"
                    onClick={() => setFeedViewMode('list')}
                    className={`rounded-lg py-1.5 text-xs font-extrabold transition ${
                      feedViewMode === 'list' ? 'ruby-neon-btn text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {t.viewList}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedViewMode('calendar')}
                    className={`rounded-lg py-1.5 text-xs font-extrabold transition ${
                      feedViewMode === 'calendar' ? 'ruby-neon-btn text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {t.viewCalendar}
                  </button>
                </div>

                {feedViewMode === 'calendar' && (
                  <div className="space-y-2.5 rounded-xl border border-rose-500/25 bg-[#080508] p-2.5">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={handlePrevMonth}
                        className="rounded-lg border border-rose-500/30 bg-[#14090F] px-2.5 py-1 text-xs font-bold text-rose-200 hover:text-white"
                      >
                        ◀
                      </button>
                      <span className="text-xs font-extrabold text-white">{calendarMonthLabel}</span>
                      <button
                        type="button"
                        onClick={handleNextMonth}
                        className="rounded-lg border border-rose-500/30 bg-[#14090F] px-2.5 py-1 text-xs font-bold text-rose-200 hover:text-white"
                      >
                        ▶
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-rose-300/80">
                      {weekdayLabels.map((w) => (
                        <div key={w} className="py-0.5">
                          {w}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {calendarDays.map((cell) => {
                        if (!cell.day) {
                          return <div key={cell.iso} className="h-11 rounded-lg" />;
                        }

                        const matchingCount = posts.filter((p) => {
                          const catOk = selectedCategory === 'all' || p.category === selectedCategory;
                          const statusOk =
                            postTypeFilter === 'closed'
                              ? p.isClosed
                              : postTypeFilter === 'all'
                              ? !p.isClosed
                              : !p.isClosed && p.postType === postTypeFilter;
                          return catOk && statusOk && isDateWithinRange(cell.iso, p.startDate, p.endDate);
                        }).length;

                        const isSelected = selectedCalendarDate === cell.iso;

                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() =>
                              setSelectedCalendarDate((prev) => (prev === cell.iso ? '' : cell.iso))
                            }
                            className={`flex h-11 flex-col items-center justify-center rounded-lg border text-xs transition ${
                              isSelected
                                ? 'ruby-neon-btn border-rose-200 font-black text-white'
                                : matchingCount > 0
                                ? 'border-rose-400/45 bg-rose-950/45 font-bold text-white hover:border-rose-300'
                                : 'border-rose-500/15 bg-[#11080D] text-neutral-400 hover:text-white'
                            }`}
                          >
                            <span>{cell.day}</span>
                            {matchingCount > 0 && (
                              <span
                                className={`mt-0.5 rounded-full px-1.5 text-[9px] font-extrabold leading-tight ${
                                  isSelected
                                    ? 'bg-black/45 text-white'
                                    : 'bg-rose-500/80 text-white'
                                }`}
                              >
                                {matchingCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedCalendarDate ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-[#12080E] px-2.5 py-2">
                        <span className="text-[11px] font-extrabold text-rose-300">
                          {t.selectedDateLabel}: {selectedCalendarDate} ({filteredPosts.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedCalendarDate('')}
                          className="rounded-md border border-rose-400/40 bg-black/50 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:text-white"
                        >
                          {t.clearDateFilter}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-neutral-400">{t.calendarHint}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-extrabold text-rose-300">{t.categoryLabel}</span>
                  <div className="flex flex-wrap gap-0.5 rounded-lg border border-rose-500/25 bg-[#080508] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setPostTypeFilter('all')}
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        postTypeFilter === 'all' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                      }`}
                    >
                      {t.allPosts}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostTypeFilter('hire')}
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        postTypeFilter === 'hire' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                      }`}
                    >
                      {t.hireFilter}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostTypeFilter('seek')}
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        postTypeFilter === 'seek' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                      }`}
                    >
                      {t.seekFilter}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostTypeFilter('closed')}
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        postTypeFilter === 'closed' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                      }`}
                    >
                      {t.closedFilter}
                    </button>
                  </div>
                </div>

                <CategoryFilter selected={selectedCategory} onSelect={setSelectedCategory} />
              </section>

              <section className="space-y-2.5">
                {selectedCalendarDate && feedViewMode === 'list' && (
                  <div className="ruby-sheen-card flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 px-3 py-2">
                    <span className="text-[11px] font-extrabold text-rose-300">
                      {t.selectedDateLabel}: {selectedCalendarDate} ({filteredPosts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCalendarDate('')}
                      className="rounded-md border border-rose-400/40 bg-black/50 px-2.5 py-0.5 text-[10px] font-bold text-rose-200 hover:text-white"
                    >
                      {t.clearDateFilter}
                    </button>
                  </div>
                )}

                {filteredPosts.length === 0 ? (
                  <div className="ruby-sheen-card rounded-2xl border border-rose-500/25 p-6 text-center text-xs text-neutral-400">
                    {t.emptyPosts}
                  </div>
                ) : (
                  filteredPosts.map((post) => {
                    const postApplicants = bookings.filter((b) => b.postId === post.id);
                    const myApplied = currentUser
                      ? postApplicants.some((b) => {
                          const rawB = b as unknown as Record<string, unknown>;
                          const rawU = currentUser as unknown as Record<string, unknown>;
                          const rawP = post as unknown as Record<string, unknown>;

                          const bPostIds = [b.postId, rawB.post_id]
                            .map((v) => String(v ?? '').trim().toLowerCase())
                            .filter(Boolean);
                          const pIds = [post.id, rawP.post_id]
                            .map((v) => String(v ?? '').trim().toLowerCase())
                            .filter(Boolean);
                          if (bPostIds.length && pIds.length && !bPostIds.some((id) => pIds.includes(id))) {
                            return false;
                          }

                          const userIds = [
                            currentUser.id,
                            rawU.authUserId,
                            rawU.auth_user_id,
                            rawU.email,
                          ]
                            .map((v) => String(v ?? '').trim().toLowerCase())
                            .filter(Boolean);
                          const crewIds = [b.crewId, rawB.crew_id]
                            .map((v) => String(v ?? '').trim().toLowerCase())
                            .filter(Boolean);

                          if (crewIds.some((id) => userIds.includes(id))) return true;

                          const uName = String(currentUser.name ?? '').trim().toLowerCase();
                          const cName = String(b.crewName ?? rawB.crew_name ?? '').trim().toLowerCase();
                          return Boolean(uName && cName && uName === cName);
                        })
                      : false;
                    const countUnit =
                      post.postType === 'seek' ? t.seekApplicantsCount : t.applicantsCount;
                    const actionBtnLabel = myApplied
                      ? (lang === 'th' ? 'ยกเลิกสมัคร' : 'Cancel Application')
                      : post.postType === 'seek'
                        ? t.applySeekJob
                        : t.acceptJob;

                    return (
                      <article
                        key={post.id}
                        className="ruby-sheen-card space-y-2.5 rounded-2xl border border-rose-500/30 p-3.5 transition hover:border-rose-400/65"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                                post.isClosed
                                  ? 'bg-neutral-800 text-neutral-300'
                                  : post.postType === 'hire'
                                  ? 'ruby-neon-btn text-white'
                                  : 'border border-rose-400/50 bg-rose-950/50 text-rose-200'
                              }`}
                            >
                              {post.isClosed
                                ? t.closedTag
                                : post.postType === 'hire'
                                ? t.hireTag
                                : t.seekTag}
                            </span>
                            <span className="rounded-md border border-rose-500/30 bg-[#0A0609] px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              {getCategoryLabel(post.category)}
                            </span>
                          </div>
                          <span className="text-xs font-extrabold text-rose-300">{post.budget}</span>
                        </div>

                        <h2 className="text-sm font-extrabold text-white">{post.title}</h2>
                        {post.details && (
                          <p className="text-xs leading-relaxed text-neutral-300">{post.details}</p>
                        )}

                        {postApplicants.length > 0 && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-[#080508] px-3 py-2">
                            <span className="text-[11px] font-extrabold text-rose-300">
                              {postApplicants.length} {countUnit}
                            </span>
                            {!isAdmin && isPostOwner(post) && (
                              <button
                                type="button"
                                onClick={handleGoSelectApplicant}
                                className="ruby-neon-btn rounded-lg px-2.5 py-1 text-[10px] font-extrabold text-white"
                              >
                                {t.goSelectApplicant}
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-rose-500/20 pt-2.5">
                          <div className="min-w-0 text-[11px] text-neutral-400">
                            <p className="truncate font-semibold text-rose-100">
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenUserProfile(post.authorId, post.authorName, post.category)
                                }
                                className="inline-flex items-center gap-1 text-left font-semibold text-rose-100 underline-offset-2 hover:text-rose-300 hover:underline"
                              >
                                <VerifiedName userId={post.authorId} name={post.authorName} />
                              </button>
                            </p>
                            <p className="truncate">
                              {formatDateRange(post.startDate, post.endDate)} • {post.location}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isPostOwner(post) && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditPost(post)}
                                  className="rounded-xl border border-rose-400/40 bg-[#1B0D14] px-2.5 py-2 text-[11px] font-extrabold text-rose-200 hover:border-rose-300"
                                >
                                  {t.editPostBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePost(post)}
                                  className="rounded-xl border border-rose-500/50 bg-[#2A0B14] px-2.5 py-2 text-[11px] font-extrabold text-rose-300 hover:bg-rose-950"
                                >
                                  {t.deletePost}
                                </button>
                              </div>
                            )}

                            {!post.isClosed && !isPostOwner(post) && (
                              <button
                                type="button"
                                onClick={() => (myApplied ? void handleCancelMyApplication(post) : handleAcceptOrApplyJob(post))}
                                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold text-white ${
                                  myApplied ? 'bg-rose-950/80 border border-rose-400/50' : 'ruby-neon-btn'
                                }`}
                              >
                                {actionBtnLabel}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            </div>
          )}

          {activeTab === 'post' && (
            <section className="ruby-sheen-card rounded-2xl border border-rose-500/35 p-4">
              {!currentUser ? (
                <div className="space-y-3 py-6 text-center">
                  <h2 className="text-base font-extrabold text-rose-400">{t.needAuthTitle}</h2>
                  <p className="text-xs text-neutral-300">{t.needAuthDesc}</p>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register', t.needAuthDesc)}
                    className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
                  >
                    {t.registerOrLogin}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreatePost} className="space-y-3">
                  <div>
                    <h2 className="text-base font-extrabold text-rose-400">{t.createPostTitle}</h2>
                    <p className="text-[11px] text-neutral-400">
                      <VerifiedName userId={currentUser.id} name={currentUser.name} />
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewPostType('hire')}
                      className={`rounded-xl border py-2 text-xs font-extrabold ${
                        newPostType === 'hire'
                          ? 'ruby-neon-btn border-rose-300 text-white'
                          : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                      }`}
                    >
                      {t.postTypeHire}
                    </button>
                    <button
                      type="button"
                      onClick={() => showToast?.(lang === "th" ? "เมนูหางานปิดปรับปรุงชั่วคราว" : "Job seeking is temporarily under maintenance")} disabled
                      className={`rounded-xl border py-2 text-xs font-extrabold ${
                        newPostType === 'seek'
                          ? 'ruby-neon-btn border-rose-300 text-white'
                          : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                      }`}
                    >{lang === 'th' ? 'หางาน (ปิดปรับปรุง)' : 'Find Work (Maintenance)'}</button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                          [
                            'sound_en',
                            'lighting',
                            'sound_cue',
                            'av_cue',
                            'singer',
                            'drummer',
                            'guitarist',
                            'bassist',
                            'keyboardist',
                            'other',
                          ] as const
                        ).map((catKey) => (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => setNewPostCategory(catKey)}
                            className={`rounded-xl border py-2 px-2 text-xs font-extrabold ${
                              newPostCategory === catKey
                                ? 'ruby-neon-btn border-rose-300 text-white'
                                : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                            }`}
                          >
                            {getCategoryLabel(catKey)}
                          </button>
                        ))}
                  </div>
                      {newPostCategory === 'other' && (
                        <div className="mt-2">
                          <label className="block text-[11px] font-bold text-rose-100">
                            {lang === 'th' ? 'ระบุตำแหน่งเพิ่มเติม (อื่นๆ)' : 'Specify Custom Role (Other)'}
                          </label>
                          <input
                            type="text"
                            value={newPostCustomRole}
                            onChange={(e) => setNewPostCustomRole(e.target.value)}
                            placeholder={
                              lang === 'th'
                                ? 'เช่น สเตจเมเนเจอร์, แซกโซโฟน, ทรัมเป็ต...'
                                : 'e.g., Stage Manager, Saxophone, Trumpet...'
                            }
                            className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                          />
                        </div>
                      )}

                  <input
                    type="text"
                    required
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                    placeholder={t.postTitlePlaceholder}
                    className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-rose-200">
                        {t.startDateLabel}
                      </label>
                      <input
                        type="date"
                        required
                        value={newPostStartDate}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          setNewPostStartDate(nextStart);
                          if (!newPostEndDate || newPostEndDate < nextStart) {
                            setNewPostEndDate(nextStart);
                          }
                        }}
                        className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-rose-200">
                        {t.endDateLabel}
                      </label>
                      <input
                        type="date"
                        required
                        min={newPostStartDate}
                        value={newPostEndDate}
                        onChange={(e) => setNewPostEndDate(e.target.value)}
                        className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newPostBudget}
                      onChange={(e) => setNewPostBudget(e.target.value)}
                      placeholder={t.budgetPlaceholder}
                      className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newPostLocation}
                      onChange={(e) => setNewPostLocation(e.target.value)}
                      placeholder={t.locationPlaceholder}
                      className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>

                  <textarea
                    rows={3}
                    value={newPostDetails}
                    onChange={(e) => setNewPostDetails(e.target.value)}
                    placeholder={t.detailsPlaceholder}
                    className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] p-3 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />

                  <button
                    type="submit"
                    className="ruby-neon-btn w-full rounded-xl py-2.5 text-xs font-extrabold text-white"
                  >
                    {t.submitPost}
                  </button>
                </form>
              )}
            </section>
          )}

          {activeTab === 'jobs' && (
            <section className="space-y-2.5">
              <div className="ruby-sheen-card rounded-2xl border border-rose-500/35 p-3.5">
                <h2 className="text-sm font-extrabold text-rose-400">{t.jobsTitle}</h2>
                <p className="mt-1 text-[11px] text-neutral-300">{t.jobsSubtitle}</p>
              </div>

              {bookings.filter((b) => b.status !== 'completed').length === 0 ? (
                <div className="ruby-sheen-card rounded-2xl border border-rose-500/25 p-6 text-center text-xs text-neutral-400">
                  {t.emptyJobs}
                </div>
              ) : (
                bookings.filter((b) => b.status !== 'completed').map((booking) => (
                  <article
                    key={booking.id}
                    className="ruby-sheen-card space-y-2.5 rounded-2xl border border-rose-500/30 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          {getCategoryLabel(booking.category)}
                        </span>
                        <span className="rounded-md border border-rose-500/25 bg-[#0A0609] px-1.5 py-0.5 text-[10px] text-neutral-300">
                          {booking.postType === 'seek' ? t.seekTag : t.hireTag}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          booking.status === 'completed'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : booking.status === 'pending_hirer_completion'
                            ? 'bg-amber-500/20 text-amber-200'
                            : booking.status === 'confirmed'
                            ? 'ruby-neon-btn text-white'
                            : 'bg-rose-950/80 text-rose-200'
                        }`}
                      >
                        {booking.status === 'pending_hirer' && (String(booking.hirerId) === String(currentUser?.id) ? (lang === 'th' ? 'รอคุณเลือกและยืนยันผู้สมัคร' : 'Awaiting your confirmation') : t.statusPendingHirer)}
                        {booking.status === 'confirmed' && t.statusConfirmed}
                        {booking.status === 'pending_hirer_completion' && t.statusPendingCompletion}
                        {booking.status === 'completed' && t.statusCompleted}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-white">{booking.jobTitle}</h3>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/20 bg-[#080508] px-2.5 py-2 text-[11px]">
                      <div className="space-y-0.5">
                        <p className="font-bold text-rose-100">
                          <VerifiedName userId={booking.crewId} name={booking.crewName} />
                          <span className="ml-1.5 text-rose-300">
                            ★ {(Number(booking.crewRatingAvg ?? 0) || 0).toFixed(1)}
                          </span>
                        </p>
                        {(!isAdmin) && (
                          <p className="text-[10px] text-neutral-400">
                            {t.ratePrefix}: {booking.crewRateInfo || '-'}
                          </p>
                        )}
                      </div>

                      {(!isAdmin) && (
                        <button
                          type="button"
                          onClick={() => setInspectingBooking(booking)}
                          className="rounded-md border border-rose-400/40 bg-black/50 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-950"
                        >
                          {t.viewApplicantProfile}
                        </button>
                      )}
                    </div>

                    {booking.status === 'completed' && booking.ratingScore !== null && (
                      <div className="rounded-xl border border-rose-500/25 bg-[#0A0609] p-2.5 text-xs space-y-1">
                        <p className="font-bold text-rose-400">
                          {t.ratingGiven}: ★ {(Number(booking.ratingScore ?? 0) || 0).toFixed(1)} / 5.0
                        </p>
                        <p className="text-[11px] text-neutral-300">
                          {t.reviewLabel}: {booking.reviewText ? `"${booking.reviewText}"` : t.noReview}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      {booking.status === 'pending_hirer' && !isAdmin && isBookingHirer(booking, posts, currentUser) && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleHirerConfirmApplicant(booking)}
                            className="ruby-neon-btn rounded-xl px-3 py-1.5 text-xs font-extrabold text-white"
                          >
                            {t.confirmApplicant}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleHirerCancelApplicant(booking)}
                            className="rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-bold text-neutral-300"
                          >
                            {t.cancelApplicant}
                          </button>
                        </>
                      )}

                        {booking.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => {
                              const bId = String(booking.id);
                              setUnreadCounts((prev) => (prev[bId] ? { ...prev, [bId]: 0 } : prev));
                              setActiveChatBooking(booking);
                              if (supabase && currentUser?.id) {
                                void supabase
                                  .from('chat_messages')
                                  .update({ is_read: true })
                                  .eq('booking_id', booking.id)
                                  .neq('sender_id', currentUser.id);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                          >
                            <span>💬</span>
                            <span>{lang === 'th' ? 'เปิดแชท' : 'Open Chat'}</span>{(unreadCounts[String(booking.id)] ?? 0) > 0 && (<span className="ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unreadCounts[String(booking.id)] > 99 ? '99+' : unreadCounts[String(booking.id)]}</span>)}
                          </button>
                        )}
                      {booking.status === 'confirmed' && Boolean(currentUser) && (
                        <button
                          type="button"
                          onClick={() => handleCrewFinishJob(booking.id)}
                          className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.crewFinishJob}
                        </button>
                      )}

                      {booking.status === 'pending_hirer_completion' && (!isAdmin) && (
                        <button
                          type="button"
                          onClick={() => setCompletingBooking(booking)}
                          className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.hirerConfirmFinish}
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>
          )}

          {activeTab === 'account' && (
            <section className="space-y-3">
              {!currentUser ? (
                <div className="ruby-sheen-card space-y-3 rounded-2xl border border-rose-500/35 p-5 text-center">
                  <h2 className="text-base font-extrabold text-rose-400">{t.accountTitle}</h2>
                  <p className="text-xs text-neutral-300">{t.accountGuestDesc}</p>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
                  >
                    {t.registerOrLogin}
                  </button>
                </div>
              ) : (
                <>
                  <div className="ruby-sheen-card rounded-2xl border border-rose-500/35 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {!isAdmin && (
                          <span className="rounded border border-rose-500/30 bg-[#0A0609] px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            {getCategoryLabel(currentUser.category)}
                          </span>
                        )}
                        <h2 className="mt-1.5 text-base font-extrabold text-white">
                          <VerifiedName userId={currentUser.id} name={currentUser.name} />
                        </h2>
                        <p className="text-[11px] text-rose-200/90">{currentUser.rateInfo}</p>
                        <p className="mt-0.5 text-[11px] text-neutral-400">{currentUser.bio}</p>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="rounded-xl border border-rose-500/30 bg-[#0A0609] px-2.5 py-1.5 text-[11px] font-bold text-rose-200"
                      >
                        {t.logout}
                      </button>
                    </div>



                    {!isAdmin && (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-rose-500/20 pt-3">
                      <div className="rounded-xl border border-rose-500/25 bg-[#0A0609] p-2.5">
                        <p className="text-[10px] text-neutral-400">{t.avgRating}</p>
                        <p className="mt-0.5 text-base font-black text-rose-400">
                          ★ {(Number(currentUser.ratingAvg ?? 0) || 0).toFixed(1)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-rose-500/25 bg-[#0A0609] p-2.5">
                        <p className="text-[10px] text-neutral-400">{t.completedCount}</p>
                        <p className="mt-0.5 text-base font-black text-white">
                          {currentUser.completedJobs} {t.timesUnit}
                        </p>
                      </div>
                    </div>
                    )}
                  </div>

                  {!isAdmin && (
<form
                    onSubmit={handleSaveProfile}
                    className="ruby-sheen-card space-y-3 rounded-2xl border border-rose-500/35 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-rose-400">{t.profileSectionTitle}</h3>
                      <span className="rounded-full border border-rose-500/30 bg-[#0A0609] px-2.5 py-0.5 text-[10px] font-bold text-rose-200">
                        {isEditingProfile ? 'กำลังแก้ไข' : 'ล็อกอยู่'}
                      </span>
                    </div>
              {(() => {
                const stats = getAccountCompletedStats(currentUser.id);
                return (
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-xs text-white/80">
                      <span>{t.avgRating}: ★ {stats.avgRating.toFixed(1)}</span>
                      <span>{t.completedCount}: {stats.completedCount} {t.timesUnit}</span>
                    </div>
                    <div className="text-sm font-semibold text-white">งานที่ปิดจ็อบสมบูรณ์</div>
                    {stats.completedList.length === 0 ? (
                      <div className="text-xs text-white/50">ยังไม่มีงานที่ปิดจ็อบสมบูรณ์</div>
                    ) : (
                      stats.completedList.map((item) => (
                        <div key={item.id} className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-white">{item.jobTitle}</span>
                            <span className="text-amber-300">★ {Number(item.ratingScore ?? 0).toFixed(1)}</span>
                          </div>
                          <div className="mt-1 text-white/70">
                            {item.reviewText ? item.reviewText : t.noReview}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                );
              })()}

                    {/* กรอบรูปโปรไฟล์ที่อัปโหลดรูปเองได้ */}
                    <div className="flex items-center gap-3 rounded-xl border border-rose-500/25 bg-[#0A0609] p-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-rose-400/50 bg-[#14090F]">
                        {profileAvatarUrl ? (
                          <img
                            src={profileAvatarUrl}
                            alt="รูปโปรไฟล์"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-lg font-black text-rose-300">
                            {(profileName || currentUser.name || 'U').slice(0, 1)}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <p className="text-[11px] font-bold text-rose-100">รูปโปรไฟล์</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                              isEditingProfile
                                ? 'border-rose-400/50 bg-rose-950/50 text-white hover:bg-rose-900/60'
                                : 'cursor-not-allowed border-neutral-700 bg-neutral-900 text-neutral-500'
                            }`}
                          >
                            อัปโหลดรูปโปรไฟล์
                            <input
                              type="file"
                              accept="image/*"
                              disabled={!isEditingProfile}
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  const dataUrl = await readCompressedImageFile(file, 600, 0.8);
                                  setProfileAvatarUrl(dataUrl);
                                } catch {
                                  showToast('อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {profileAvatarUrl && (
                            <button
                              type="button"
                              disabled={!isEditingProfile}
                              onClick={() => setProfileAvatarUrl('')}
                              className="rounded-lg border border-rose-500/30 px-2 py-1 text-[10px] font-bold text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              ลบรูป
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-rose-100">
                        {t.profileNameLabel}
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!isEditingProfile}
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-bold text-rose-100">
                          {t.profileCategoryLabel} (เลือกได้หลายตำแหน่ง)
                        </label>
                        <span className="text-[10px] text-rose-300">
                          เลือกแล้ว {profileCategories.length} ตำแหน่ง
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {ALL_PROFILE_CATEGORY_KEYS.map((catKey) => {
                          const isSelected = profileCategories.includes(catKey);
                          return (
                            <button
                              key={catKey}
                              type="button"
                              disabled={!isEditingProfile}
                              onClick={() => {
                                setProfileCategories((prev) => {
                                  const exists = prev.includes(catKey);
                                  const next = exists
                                    ? prev.filter((item) => item !== catKey)
                                    : [...prev, catKey];
                                  const resolved = next.length > 0 ? next : [catKey];
                                  setProfileCategory(resolved[0] as CrewCategoryKey);
                                  return resolved;
                                });
                              }}
                              className={`rounded-xl border py-1.5 px-2 text-xs font-bold transition ${
                                isSelected
                                  ? 'ruby-neon-btn border-rose-300 text-white'
                                  : 'border-rose-500/25 bg-[#0A0609] text-neutral-300 hover:border-rose-400/50'
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              {getCategoryLabel(catKey as CrewCategoryKey)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-rose-100">
                        {t.profileRateLabel}
                      </label>
                      <input
                        type="text"
                        disabled={!isEditingProfile}
                        value={profileRateInfo}
                        onChange={(e) => setProfileRateInfo(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-rose-100">
                        {t.profileBioLabel}
                      </label>
                      <textarea
                        rows={3}
                        disabled={!isEditingProfile}
                        value={profileBio}
                        onChange={(e) => setProfileBio(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] p-3 text-xs text-white focus:border-rose-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      />

                      {/* กรอบอัปโหลดรูปใน Bio 3 รูป */}
                      <div className="mt-2.5 space-y-1.5">
                        <p className="text-[11px] font-bold text-rose-100">
                          รูปภาพประกอบใน Bio (สูงสุด 3 รูป)
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {[0, 1, 2].map((slotIdx) => {
                            const imgSrc = profileBioImages[slotIdx] || '';
                            return (
                              <div
                                key={slotIdx}
                                className="flex flex-col justify-between overflow-hidden rounded-xl border border-rose-500/30 bg-[#0A0609] p-1.5"
                              >
                                <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-rose-500/35 bg-[#12070D]">
                                  {imgSrc ? (
                                    <img
                                      src={imgSrc}
                                      alt={`รูป Bio ${slotIdx + 1}`}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-[10px] font-semibold text-neutral-400">
                                      กรอบที่ {slotIdx + 1}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1.5 flex items-center justify-between gap-1">
                                  <label
                                    className={`flex-1 cursor-pointer truncate rounded-md border px-1.5 py-1 text-center text-[10px] font-bold ${
                                      isEditingProfile
                                        ? 'border-rose-400/40 bg-rose-950/40 text-rose-100 hover:bg-rose-900/60'
                                        : 'cursor-not-allowed border-neutral-800 bg-neutral-900 text-neutral-500'
                                    }`}
                                  >
                                    {imgSrc ? 'เปลี่ยน' : 'เลือกรูป'}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={!isEditingProfile}
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        try {
                                          const dataUrl = await readCompressedImageFile(file, 900, 0.78);
                                          setProfileBioImages((prev) => {
                                            const next: [string, string, string] = [
                                              prev[0] || '',
                                              prev[1] || '',
                                              prev[2] || '',
                                            ];
                                            next[slotIdx] = dataUrl;
                                            return next;
                                          });
                                        } catch {
                                          showToast('อัปโหลดรูป Bio ไม่สำเร็จ');
                                        }
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                  {imgSrc && (
                                    <button
                                      type="button"
                                      disabled={!isEditingProfile}
                                      onClick={() =>
                                        setProfileBioImages((prev) => {
                                          const next: [string, string, string] = [
                                            prev[0] || '',
                                            prev[1] || '',
                                            prev[2] || '',
                                          ];
                                          next[slotIdx] = '';
                                          return next;
                                        })
                                      }
                                      className="rounded-md border border-rose-500/30 px-1.5 py-1 text-[10px] font-bold text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      ลบ
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className={`w-full rounded-xl py-2 text-xs font-extrabold text-white ${
                        isEditingProfile
                          ? 'ruby-neon-btn'
                          : 'border border-rose-400/50 bg-[#1B0D14] hover:border-rose-300'
                      }`}
                    >
                      {isEditingProfile ? t.saveProfileBtn : 'แก้ไขโปรไฟล์'}
                    </button>
                  </form>
                  )}


                </>
              )}
            </section>
          )}

          <div className="mt-6 flex justify-end pb-2">
            <button
              type="button"
              onClick={() => (isAdmin ? setActiveTab('admin') : openAdminModal())}
              className="text-[10px] lowercase tracking-wider text-neutral-700 transition hover:text-rose-300"
            >
              admin
            </button>
          </div>
          <AdminSupportChat
        mode="user"
        currentUserId={currentUser?.id || null}
        currentUsername={currentUser?.username || null}
        currentEmail={currentUser?.email || null}
        lang={lang}
        externalOpen={supportChatOpen}
        onExternalClose={() => setSupportChatOpen(false)}
        hideFloatingButton
      />
</main>

        {currentUser && (
          <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px] border-t border-rose-500/25 bg-[#090508]/95 px-1.5 py-1.5 backdrop-blur-md sm:rounded-b-[32px]">
            <div className={`grid gap-1 ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'}`}>
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`relative rounded-xl py-2 text-[10px] font-extrabold transition ${
                  activeTab === 'feed'
                    ? 'ruby-active-pill border border-rose-400/50 text-rose-200'
                    : 'text-neutral-400 hover:text-rose-200'
                }`}
              >
                {t.navHome}
              </button>

              <button
                type="button"
                onClick={() => handleOpenPostTab()}
                className={`rounded-xl py-2 text-[10px] font-extrabold transition ${
                  activeTab === 'post'
                    ? 'ruby-active-pill border border-rose-400/50 text-rose-200'
                    : 'text-neutral-400 hover:text-rose-200'
                }`}
              >
                {t.navPost}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('jobs')}
                className={`rounded-xl py-2 text-[10px] font-extrabold transition ${
                  activeTab === 'jobs'
                    ? 'ruby-active-pill border border-rose-400/50 text-rose-200'
                    : 'text-neutral-400 hover:text-rose-200'
                }`}
              >
                {t.navJobs} ({bookings.filter((b) => b.status !== 'completed').length})
              {totalUnreadBookings > 0 && (<span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">{totalUnreadBookings > 99 ? '99+' : totalUnreadBookings}</span>)}</button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('account');
                  markAllNotificationsRead();
                }}
                className={`rounded-xl py-2 text-[10px] font-extrabold transition ${
                  activeTab === 'account'
                    ? 'ruby-active-pill border border-rose-400/50 text-rose-200'
                    : 'text-neutral-400 hover:text-rose-200'
                }`}
              >
                {t.navAccount}
                
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`rounded-xl py-2 text-[10px] font-extrabold transition ${
                    activeTab === 'admin'
                      ? 'ruby-neon-btn text-white'
                      : 'text-rose-300 hover:bg-rose-950/50'
                  }`}
                >
                  {t.navAdmin}
                </button>
              )}
            </div>
      <div className="relative z-30 mt-1 mb-2 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setSupportMenuOpen((prev) => !prev)}
          className="text-[11px] text-neutral-400 underline underline-offset-2 hover:text-rose-300 transition"
        >
          {lang === 'th' ? 'ติดต่อแอดมิน' : 'Contact Admin'}
        </button>
        {supportMenuOpen && (
          <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-rose-500/30 bg-[#140a10]/95 px-3 py-1.5 text-[11px] shadow-xl">
            <button
              type="button"
              onClick={() => {
                setSupportMenuOpen(false);
                setSupportChatOpen(true);
              }}
              className="text-emerald-300 hover:text-emerald-200 font-medium"
            >
              {lang === 'th' ? 'แชทแอดมินด่วน' : 'Live Chat'}
            </button>
            <span className="text-white/20">|</span>
            <a
              href={`mailto:${ADMIN_CONTACT_EMAIL}?subject=FeelTan%20Support`}
              onClick={() => setSupportMenuOpen(false)}
              className="text-rose-300 hover:text-rose-200"
            >
              {lang === 'th' ? 'ส่งอีเมล' : 'Email'}
            </a>
          </div>
        )}
      </div>

          </nav>
        )}
      </div>

      {inspectingBooking && (!isAdmin) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
          <div className="ruby-sheen-card w-full max-w-[380px] space-y-3 rounded-2xl border border-rose-400/50 p-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  {getCategoryLabel(inspectingBooking.crewCategory)}
                </span>
                <h3 className="mt-1 text-base font-extrabold text-white">
                  <VerifiedName userId={inspectingBooking.crewId} name={inspectingBooking.crewName} />
                </h3>
                <p className="text-xs font-bold text-rose-400">
                  ★ {(Number(inspectingBooking.crewRatingAvg ?? 0) || 0).toFixed(1)} / 5.0 •{' '}
                  {inspectingBooking.crewCompletedJobs} {t.timesUnit}
                </p>
                {inspectingBooking.crewRateInfo && (
                  <p className="mt-0.5 text-[11px] text-rose-200">
                    {t.ratePrefix}: {inspectingBooking.crewRateInfo}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInspectingBooking(null)}
                className="rounded-lg border border-rose-500/30 bg-[#0A0609] px-2 py-1 text-xs text-neutral-400"
              >
                {t.close}
              </button>
            </div>

            <p className="rounded-xl border border-rose-500/20 bg-[#0A0609] p-3 text-xs leading-relaxed text-neutral-200">
              {inspectingBooking.crewBio}
            </p>

            {inspectingBooking.status === 'pending_hirer' && (
              <div className="flex justify-end gap-2">
                {!isAdmin && isBookingHirer(inspectingBooking, posts, currentUser) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleHirerCancelApplicant(inspectingBooking);
                        setInspectingBooking(null);
                      }}
                      className="rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-bold text-neutral-300"
                    >
                      {t.cancelApplicant}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleHirerConfirmApplicant(inspectingBooking);
                        setInspectingBooking(null);
                      }}
                      className="ruby-neon-btn rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white"
                    >
                      {t.confirmApplicant}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleAuthSubmit}
            className="ruby-sheen-card w-full max-w-[400px] space-y-3 rounded-2xl border border-rose-400/50 p-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-extrabold text-rose-400">
                {authMode === 'register' ? t.modalRegister : t.modalLogin}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-lg border border-rose-500/30 bg-[#0A0609] px-2 py-1 text-xs text-neutral-400"
              >
                {t.close}
              </button>
            </div>

            {pendingActionMessage && (
              <div className="rounded-xl border border-rose-400/45 bg-rose-950/50 px-3 py-2 text-[11px] font-semibold text-rose-200">
                {pendingActionMessage}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-rose-500/25 bg-[#0A0609] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`rounded-lg py-1.5 text-[11px] font-bold ${
                  authMode === 'register' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                }`}
              >
                {t.tabRegister}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`rounded-lg py-1.5 text-[11px] font-bold ${
                  authMode === 'login' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                }`}
              >
                {t.tabLogin}
              </button>
            </div>

            {authMode === 'register' ? (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.usernameLabel}</label>
                  <input
                    type="text"
                    value={authUsername}
                    onChange={(e) => {
                      setAuthUsername(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.passwordLabel}</label>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => {
                      setAuthPassword(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.nameLabel}</label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => {
                      setAuthName(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.emailLabel}</label>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(e) => {
                      setAuthEmail(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-rose-100">
                      {lang === 'th' ? 'ชื่อจริง *' : 'First Name *'}
                    </label>
                    <input
                      type="text"
                      value={authFirstName}
                      onChange={(e) => {
                        setAuthFirstName(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-rose-100">
                      {lang === 'th' ? 'นามสกุล *' : 'Last Name *'}
                    </label>
                    <input
                      type="text"
                      value={authLastName}
                      onChange={(e) => {
                        setAuthLastName(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-rose-100">
                      {lang === 'th' ? 'เบอร์โทรศัพท์ *' : 'Phone *'}
                    </label>
                    <input
                      type="tel"
                      value={authPhone}
                      onChange={(e) => {
                        setAuthPhone(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-rose-100">
                      LINE ID
                    </label>
                    <input
                      type="text"
                      value={authLineId}
                      onChange={(e) => {
                        setAuthLineId(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.usernameLabel}</label>
                  <input
                    type="text"
                    value={authUsername}
                    onChange={(e) => {
                      setAuthUsername(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.passwordLabel}</label>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => {
                      setAuthPassword(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] text-rose-300 underline underline-offset-2 hover:text-rose-200"
                  >
                    {lang === 'th' ? 'ลืมรหัสผ่าน?' : 'Forgot password?'}
                  </button>
                </div>
              </div>
            )}

            {authError && (
              <p className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-1.5 text-xs text-rose-200">
                {authError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-xl border border-rose-500/25 bg-[#14090F] px-3.5 py-2 text-xs font-bold text-neutral-300"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
              >
                {authMode === 'register' ? t.confirmRegister : t.confirmLogin}
              </button>
            </div>
          </form>
        </div>
      )}



            {activeChatBooking && currentUser && (
        <ChatModal
          open={Boolean(activeChatBooking)}
          onClose={() => setActiveChatBooking(null)}
          bookingId={String(activeChatBooking.id)}
          postTitle={posts.find((p) => p.id === activeChatBooking.postId)?.title ?? ''}
          currentUserId={String(currentUser.id)}
          currentUserName={String(currentUser.name ?? '')}
          partnerName={
            String(activeChatBooking.hirerId) === String(currentUser.id)
              ? String(activeChatBooking.crewName ?? '')
              : String(activeChatBooking.hirerName ?? '')
          }
          lang={lang}
          onMessagesRead={(bId) => setUnreadCounts((prev) => ({ ...prev, [bId]: 0 }))}
        />
      )}
      <CompleteJobModal
        isOpen={Boolean(completingBooking)}
        jobTitle={completingBooking?.jobTitle ?? ''}
        targetName={completingBooking?.crewName ?? ''}
        onClose={() => setCompletingBooking(null)}
        onSubmit={handleHirerConfirmCompletion}
      />
    

      {viewingPublicUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-rose-500/35 bg-[#120A10] p-4 text-xs text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-rose-500/20 pb-3">
              <div className="flex items-center gap-3">
                {pickUploadedImage(viewingPublicUser, viewingPublicUser.id) ? (
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-rose-400/50 bg-[#14090F]">
                    <img
                      src={pickUploadedImage(viewingPublicUser, viewingPublicUser.id)}
                      alt={viewingPublicUser.name}
                      onError={(e) => {
                        console.warn('รูปโปรไฟล์สาธารณะโหลดไม่ได้:', e.currentTarget.src.slice(0, 80));
                        console.log('avatar src failed:', e.currentTarget.src.slice(0, 120));
                      }}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    <VerifiedName userId={viewingPublicUser.id} name={viewingPublicUser.name} />
                  </h3>
                  <p className="mt-0.5 text-[11px] text-neutral-400">@{viewingPublicUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingPublicUser(null)}
                className="rounded-xl border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-[11px] font-bold text-neutral-300 hover:bg-neutral-800"
              >
                {lang === 'th' ? 'ปิด' : 'Close'}
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div>
                <span className="text-[11px] text-neutral-400">
                  {lang === 'th' ? 'ตำแหน่ง / หมวดหมู่:' : 'Categories:'}{' '}
                </span>
                <span className="font-semibold text-white">
                  {(Array.isArray(viewingPublicUser.categories) && viewingPublicUser.categories.length > 0
                    ? viewingPublicUser.categories
                    : [String(viewingPublicUser.category || 'sound_en')]
                  )
                    .map((c) => getCategoryLabel(c as CrewCategoryKey))
                    .join(', ')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-neutral-400">
                  {lang === 'th' ? 'เรตค่าตัว / ประสบการณ์:' : 'Rate / Experience:'}{' '}
                </span>
                <span className="font-semibold text-white">{viewingPublicUser.rateInfo || '-'}</span>
              </div>
              <div>
                <p className="text-[11px] text-neutral-400">
                  {lang === 'th' ? 'รายละเอียดโปรไฟล์ / ผลงาน (Bio):' : 'Bio:'}
                </p>
                <p className="mt-1 whitespace-pre-line rounded-xl border border-rose-500/15 bg-[#0A0508] p-2.5 text-[11px] text-rose-50">
                  {viewingPublicUser.bio || '-'}
                </p>
              </div>
              {Array.isArray(viewingPublicUser.bioImages) && viewingPublicUser.bioImages.some(Boolean) && (
                <div>
                  <p className="mb-1.5 text-[11px] text-neutral-400">
                    {lang === 'th' ? 'รูปภาพประกอบใน Bio:' : 'Bio Gallery:'}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {viewingPublicUser.bioImages.map((imgSrc, idx) =>
                      imgSrc ? (
                        <img
                          key={idx}
                          src={imgSrc}
                          alt={`Bio ${idx + 1}`}
                          className="h-20 w-full rounded-xl border border-rose-500/25 object-cover"
                        />
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
            {pendingDeleteUser && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
                <div className="w-full max-w-sm rounded-3xl border border-red-500/40 bg-[#14080C] p-4 text-xs text-white shadow-2xl">
                  <h3 className="text-sm font-extrabold text-red-200">
                    {lang === 'th' ? 'ยืนยันการลบแอคเค้า' : 'Confirm Account Deletion'}
                  </h3>
                  <p className="mt-2 leading-relaxed text-neutral-200">
                    {lang === 'th'
                      ? `ต้องการลบแอคเค้าของ "${pendingDeleteUser.name}" (@${pendingDeleteUser.username}) ใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้`
                      : `Are you sure you want to delete "${pendingDeleteUser.name}" (@${pendingDeleteUser.username})? This cannot be undone.`}
                  </p>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingDeleteUser(null)}
                      className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] font-bold text-neutral-200 hover:bg-white/10"
                    >
                      {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmDeleteUser(pendingDeleteUser)}
                      className="rounded-xl border border-red-400/50 bg-red-600 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-red-500"
                    >
                      {lang === 'th' ? 'ยืนยันลบแอคเค้า' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              </div>
            )}
    </div>

  );
}