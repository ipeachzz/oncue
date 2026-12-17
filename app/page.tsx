'use client';

export const dynamic = 'force-dynamic';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryFilter, CATEGORIES, type CategoryKey, type CrewCategoryKey } from '@/components/CategoryFilter';
import { CompleteJobModal } from '@/components/CompleteJobModal';
import { supabase } from '@/lib/supabase';

type Lang = 'th' | 'en';
type UserRole = 'hirer' | 'crew' | 'admin';
type PostType = 'hire' | 'seek';
type BookingStatus = 'pending_hirer' | 'confirmed' | 'pending_hirer_completion' | 'completed';
type ActiveTab = 'feed' | 'post' | 'jobs' | 'account' | 'admin';
type AdminSubCategory = 'posts' | 'chats' | 'users';
type FeedViewMode = 'list' | 'calendar';

interface UserAccount {
  id: string;
  name: string;
  username: string;
  password?: string;
  email: string;
  role: UserRole;
  category: CrewCategoryKey;
  rateInfo: string;
  bio: string;
  isBanned: boolean;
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
  authorRole: UserRole;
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

interface ChatMessage {
  id: string;
  threadUserId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  sentAt: string;
}


const ADMIN_CREDENTIALS = {
  username: 'admin01',
  password: 'admin01',
};

const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const UI_COPY = {
  th: {
    registerOrLogin: 'สมัคร / เข้าสู่ระบบ',
    heroTitle: 'FEELTAN · LIVE CREW & MUSICIANS',
    heroSubtitle: 'หาคนแทนและรับงานแทนได้ครบ ทั้งทีมโปรดักชันและนักดนตรีแบบเรียลไทม์',
    heroGuestNote: 'สมัครสมาชิกหรือเข้าสู่ระบบเพื่อใช้งานฟีเจอร์การโพสต์ จ้างงาน/สมัคร และจัดการคิวได้ทันที',
    postHire: '+ ประกาศหาทีมงาน',
    postSeek: '+ โพสต์หางาน',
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
    acceptedBadge: 'ยกเลิกสมัครงาน',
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
    roleModeLabel: 'โหมดการใช้งานปัจจุบัน',
    roleCrewLabel: 'ผู้สมัคร / ทีมงาน (Crew)',
    roleHirerLabel: 'ผู้จ้างงาน (Hirer)',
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
    postSeek: '+ Post Looking for Work',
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
    acceptedBadge: 'Cancel Application',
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
    roleModeLabel: 'Current Mode',
    roleCrewLabel: 'Applicant / Crew',
    roleHirerLabel: 'Hirer',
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


const INITIAL_CHATS: ChatMessage[] = [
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
  if (uuidRegex.test(raw)) return raw;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "10000000-1000-4000-8000-100000000000";
};


const hasUserActedOnPost = (
  bookingsList: Array<{ postId?: string; post_id?: string; crewId?: string; crew_id?: string; hirerId?: string; hirer_id?: string; applicantId?: string }>,
  postId: string,
  userId?: string | null
): boolean => {
  if (!userId) return false;
  return bookingsList.some((b) => {
    const bPostId = String(b.postId ?? b.post_id ?? "");
    if (bPostId !== String(postId)) return false;
    const actorIds = [b.crewId, b.crew_id, b.hirerId, b.hirer_id, b.crewId]
      .filter(Boolean)
      .map(String);
    return actorIds.includes(String(userId));
  });
};

export default function FiewTanHomePage() {
  const [lang, setLang] = useState<Lang>('th');
  const t = UI_COPY[lang];

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [feedViewMode, setFeedViewMode] = useState<FeedViewMode>('list');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<'all' | PostType | 'closed'>('all');

  const [calendarYear, setCalendarYear] = useState<number>(2026);
  const [calendarMonth, setCalendarMonth] = useState<number>(11);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>('');

  const [usersList, setUsersList] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("oncue_current_user");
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
      const rawBookings = window.localStorage.getItem("feeltan_bookings");
      if (rawBookings) {
        const parsedBookings = JSON.parse(rawBookings);
        if (Array.isArray(parsedBookings)) {
          setBookings(parsedBookings);
        }
      }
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
    try {
      if (currentUser) {
        safeSetStorage("oncue_current_user", JSON.stringify(currentUser));
      } else {
        window.localStorage.removeItem("oncue_current_user");
      }
    } catch {}
  }, [currentUser]);

  useEffect(() => {
    safeSetStorage("feeltan_users_list", JSON.stringify(usersList));
  }, [usersList]);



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
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authError, setAuthError] = useState('');
  const [pendingActionMessage, setPendingActionMessage] = useState('');

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthError, setAdminAuthError] = useState('');

  const [posts, setPosts] = useState<JobPost[]>([]);
  const [bookings, setBookings] = useState<JobBooking[]>([]);

  useEffect(() => {
    try {
      const rawBookings = window.localStorage.getItem("feeltan_bookings");
      if (rawBookings) {
        const parsedBookings = JSON.parse(rawBookings);
        if (Array.isArray(parsedBookings)) {
          setBookings(parsedBookings);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    safeSetStorage("feeltan_bookings", JSON.stringify(bookings));
  }, [bookings]);
  const [chats, setChats] = useState<ChatMessage[]>(INITIAL_CHATS);
  const [toastMsg, setToastMsg] = useState('');

  const [inspectingBooking, setInspectingBooking] = useState<JobBooking | null>(null);

  const [adminCategory, setAdminCategory] = useState<AdminSubCategory>('posts');
  const [viewingAdminUser, setViewingAdminUser] = useState<UserAccount | null>(null);
  const [viewingPublicUser, setViewingPublicUser] = useState<UserAccount | null>(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<UserAccount | null>(null);
  const [selectedChatUserId, setSelectedChatUserId] = useState<string>(INITIAL_USERS[0]?.id ?? "");
  const [adminReplyText, setAdminReplyText] = useState('');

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

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!currentUser) return;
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
    (userId?: string, fallbackName?: string, fallbackRole: UserRole = 'crew', fallbackCategory: CrewCategoryKey = 'sound_en') => {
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

      const display = (fallbackName || 'สมาชิก oncue').trim();
      const slug = display.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'member';
      setViewingPublicUser({
        id: userId || `user-${slug}`,
        name: display,
        username: slug,
        email: '',
        role: fallbackRole,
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
    (title: string, detail: string) => {
      if (supabase) {
        void supabase.from('notifications').insert({
          title,
          message: detail,
          is_read: false,
        });
      }
    },
    [lang]
  );

  useEffect(() => {
    let mounted = true;
    async function loadInitialData() {
      if (!supabase) return;

      const { data: dbProfiles } = await supabase.from('profiles').select('*');
      if (mounted && dbProfiles && dbProfiles.length > 0) {
        setUsersList((prev) => {
          const byEmail = new Map<string, UserAccount>();
          prev.forEach((u) => byEmail.set(u.email.toLowerCase(), u));
          dbProfiles.forEach((row: Record<string, unknown>) => {
            const emailStr = String(row.email ?? '').trim().toLowerCase();
            if (!emailStr) return;
            const existing = byEmail.get(emailStr);
            const resolvedRole: UserRole =
              row.role === 'hirer' ? 'hirer' : row.role === 'admin' ? 'admin' : 'crew';
            byEmail.set(emailStr, {
              id: String(row.id ?? existing?.id ?? `user-${emailStr}`),
              name: String(row.full_name ?? existing?.name ?? emailStr.split('@')[0]),
              username: String(row.username ?? existing?.username ?? emailStr.split('@')[0]),
              password: existing?.password,
              email: emailStr,
              role: resolvedRole,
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
              isBanned: existing?.isBanned ?? false,
              isVerified: Boolean(row.is_verified ?? existing?.isVerified ?? false),
              completedJobs: existing?.completedJobs ?? 0,
              ratingSum: existing?.ratingSum ?? 0,
              ratingAvg: existing?.ratingAvg ?? 0.0,
            });
          });
          return Array.from(byEmail.values());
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
            const resolvedRole: UserRole =
              row.author_role === 'crew'
                ? 'crew'
                : row.author_role === 'admin'
                ? 'admin'
                : 'hirer';
            const resolvedPostType: PostType = row.post_type === 'seek' ? 'seek' : 'hire';

            return {
              id: String(row.id ?? ''),
              authorId: String(row.author_id ?? 'user'),
              authorName: String(row.author_name ?? 'ฟิวแทน User'),
              authorRole: resolvedRole,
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

      const { data: dbBookings } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false });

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
        setBookings(mappedBookings);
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
    setAdminUsernameInput('');
    setAdminPasswordInput('');
    setAdminAuthError('');
    setAdminModalOpen(true);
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
    if (currentUser.isBanned && currentUser.role !== 'admin') {
      showToast(lang === 'th' ? 'บัญชีถูกแบนโดยแอดมิน' : 'Account is banned');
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

    if (supabase && currentUser && currentUser.role !== 'admin') {
      supabase
        .from('profiles')
        .upsert({
          id: toValidUuid(String(account.id ?? "")),
          full_name: account.name ?? '',
          username: account.username ?? '',
          email: account.email ?? '',
          role: account.role ?? 'crew',
          category: account.category ?? '',
          rate_info: account.rateInfo ?? '',
          bio: account.bio ?? '',
          is_verified: Boolean(account.isVerified),
        })
        .then(({ error }) => {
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
          .eq('email', cleanEmail)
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

      const newAccount: UserAccount = {
        id: `user-${cleanUsername.toLowerCase()}-${Date.now()}`,
        name: cleanName,
        username: cleanUsername,
        password: cleanPassword,
        email: cleanEmail,
        role: 'crew',
        category: 'sound_en',
        rateInfo: 'ตกลงหน้างาน',
        bio: 'ฟิวแทน Member',
        isBanned: false,
        isVerified: false,
        completedJobs: 0,
        ratingSum: 0,
        ratingAvg: 0.0,
      };

      finalizeUserSession(newAccount, true);
      return;
    }

    const matched = usersList.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername.toLowerCase() ||
        u.email.toLowerCase() === cleanUsername.toLowerCase()
    );

    if (!matched) {
      setAuthError(
        lang === 'th'
          ? 'ไม่พบบัญชีนี้ในระบบ กรุณาลงทะเบียนก่อนเข้าสู่ระบบ'
          : 'Account not found. Please register before logging in.'
      );
      return;
    }

    if (matched.password && matched.password !== cleanPassword) {
      setAuthError(
        lang === 'th' ? 'รหัสผ่านไม่ถูกต้อง' : 'Incorrect password.'
      );
      return;
    }

    if (matched.isBanned) {
      setAuthError(lang === 'th' ? 'บัญชีนี้ถูกแบนโดยแอดมิน' : 'This account is banned.');
      return;
    }

    finalizeUserSession(matched, false);
  };

  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      adminUsernameInput.trim() === ADMIN_CREDENTIALS.username &&
      adminPasswordInput === ADMIN_CREDENTIALS.password
    ) {
      const adminAccount: UserAccount = {
        id: 'admin-01',
        name: 'Admin',
        username: 'admin01',
        email: 'admin01@oncue.app',
        role: 'admin',
        category: 'sound_en',
        rateInfo: 'Admin',
        bio: 'Administrator',
        isBanned: false,
        isVerified: true,
        completedJobs: 0,
        ratingSum: 0,
        ratingAvg: 5.0,
      };
      setCurrentUser(adminAccount);
      setAdminUsernameInput('');
      setAdminPasswordInput('');
      setAdminAuthError('');
      setAdminModalOpen(false);
      setActiveTab('admin');
      showToast(lang === 'th' ? 'เข้าสู่ระบบแอดมินสำเร็จ' : 'Admin login success');
    } else {
      setAdminAuthError(
        lang === 'th'
          ? 'Username หรือ Password แอดมินไม่ถูกต้อง'
          : 'Invalid admin username or password.'
      );
    }
  };

  const handleConfirmDeleteUser = async (targetUser: UserAccount) => {
    setUsersList((prev) => prev.filter((u) => u.id !== targetUser.id));

    if (currentUser && currentUser.id === targetUser.id) {
      setCurrentUser(null);
      setActiveTab('feed');
    }

    if (viewingAdminUser && viewingAdminUser.id === targetUser.id) {
      setViewingAdminUser(null);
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
    safeSetStorage('oncue_current_user', JSON.stringify(updatedUser));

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

    if (viewingAdminUser && String(viewingAdminUser.id) === String(currentUser.id)) {
      setViewingAdminUser(updatedUser);
    }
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
          role: currentUser.role,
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
    if (!requireAuth(presetType === 'seek' ? t.postSeek : t.postHire)) return;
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

    const created: JobPost = {
      id: `post-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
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
      supabase
        .from('posts')
        .insert({
          id: toValidUuid(String(created.id ?? "")),
          author_id: currentUser.id,
          author_name: currentUser.name,
          author_role: currentUser.role,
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
        })
        .then(({ error }) => {
          if (error) {
            console.error('Post insert error:', error.message);
            showToast(
              lang === 'th'
                ? `บันทึกโพสต์ไม่สำเร็จ: ${error.message}`
                : `Failed to save post: ${error.message}`
            );
          }
        });
    }
  };

  const handleAdminDeletePost = async (postId: string, postTitle: string) => {
    if (!isAdmin) return;
    const normalizedId = toValidUuid(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId && p.id !== normalizedId));
    setBookings((prev) => prev.filter((b) => b.postId !== postId && b.postId !== normalizedId));
    showToast(lang === 'th' ? `ลบโพสต์ "${postTitle}" แล้ว` : `Deleted "${postTitle}"`);
    pushNotification(lang === 'th' ? 'แอดมินลบโพสต์' : 'Post deleted', `"${postTitle}"`);
    if (supabase) {
      const targetIds = Array.from(new Set([postId, normalizedId].filter(Boolean)));
      const { error: postDelErr } = await supabase.from('posts').delete().in('id', targetIds);
      if (postDelErr) {
        console.error('Admin delete post error:', postDelErr.message);
        showToast(
          lang === 'th'
            ? `ลบโพสต์ในฐานข้อมูลไม่สำเร็จ: ${postDelErr.message}`
            : `Failed to delete post in DB: ${postDelErr.message}`
        );
      }
      const { error: bookingDelErr } = await supabase.from('bookings').delete().in('post_id', targetIds);
      if (bookingDelErr) {
        console.error('Admin delete post bookings error:', bookingDelErr.message);
      }
    }
  };

  const handleAdminSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanText = adminReplyText.trim();
    if (!cleanText || !selectedChatUserId) return;

    const targetUser = usersList.find((u) => u.id === selectedChatUserId);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const replyMsg: ChatMessage = {
      id: `chat-${Date.now()}`,
      threadUserId: selectedChatUserId,
      senderName: 'Admin',
      senderRole: 'admin',
      text: cleanText,
      sentAt: nowTime,
    };

    setChats((prev) => [...prev, replyMsg]);
    setAdminReplyText('');
    showToast(lang === 'th' ? `ตอบแชท ${targetUser?.name ?? ''} แล้ว` : 'Reply sent');
    pushNotification(
      lang === 'th' ? `แอดมินตอบแชทถึง ${targetUser?.name ?? 'ผู้ใช้'}` : 'Admin reply',
      `Admin: "${cleanText}"`
    );
  };

  const handleToggleVerifyUser = (userId: string) => {
    if (!isAdmin) return;
    setUsersList((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextVerified = !u.isVerified;
        if (currentUser?.id === u.id) {
          setCurrentUser({ ...currentUser, isVerified: nextVerified });
        }
        showToast(
          lang === 'th'
            ? nextVerified
              ? `มอบตรารับรองการันตีให้ "${u.name}" แล้ว`
              : `ถอดตรารับรองการันตีของ "${u.name}" แล้ว`
            : nextVerified
            ? `Verified ${u.name}`
            : `Unverified ${u.name}`
        );
        pushNotification(
          lang === 'th'
            ? nextVerified
              ? `ได้รับตรารับรองการันตี (${u.name})`
              : `ถอดตรารับรองการันตี (${u.name})`
            : nextVerified
            ? `Verified badge granted to ${u.name}`
            : `Verified badge removed from ${u.name}`,
          nextVerified
            ? `${u.name} ได้รับตราสัญลักษณ์ Verified จากแอดมิน`
            : `${u.name} ถูกถอดตราสัญลักษณ์ Verified`
        );
        if (supabase) {
          supabase
            .from('profiles')
            .update({ is_verified: nextVerified })
            .eq('id', u.id)
            .then(({ error }) => {
              if (error) {
                console.error('Verify update error:', error.message);
                showToast(
                  lang === 'th'
                    ? `อัปเดตสถานะ Verified ไม่สำเร็จ: ${error.message}`
                    : `Failed to update verified status: ${error.message}`
                );
              }
            });
        }
        return { ...u, isVerified: nextVerified };
      })
    );
  };

  const handleToggleBanUser = (userId: string) => {
    if (!isAdmin) return;
    setUsersList((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextBanned = !u.isBanned;
        showToast(
          lang === 'th'
            ? nextBanned
              ? `แบน "${u.name}" แล้ว`
              : `ปลดแบน "${u.name}" แล้ว`
            : nextBanned
            ? `Banned ${u.name}`
            : `Unbanned ${u.name}`
        );
        pushNotification(
          lang === 'th'
            ? nextBanned
              ? 'แบนผู้ใช้'
              : 'ปลดแบนผู้ใช้'
            : nextBanned
            ? 'Banned'
            : 'Unbanned',
          `${u.name}`
        );
        return { ...u, isBanned: nextBanned };
      })
    );
  };

  const handleAcceptOrApplyJob = (post: JobPost) => {
    const actionLabel = post.postType === 'seek' ? t.applySeekJob : t.acceptJob;
    if (!requireAuth(actionLabel)) return;
    if (!currentUser) return;

    if (post.isClosed) {
      showToast(lang === 'th' ? 'โพสต์นี้ยืนยันผู้สมัครแล้ว' : 'Applicant has already been confirmed.');
      return;
    }

    const alreadyApplied = hasUserActedOnPost(bookings, post.id, currentUser.id);
    if (alreadyApplied) {
      const matchingBookings = bookings.filter(
        (b) =>
          String(b.postId) === String(post.id) &&
          String(b.crewId) === String(currentUser.id)
      );
      setBookings((prev) => {
        const nextBookings = prev.filter(
          (b) =>
            !(
              String(b.postId) === String(post.id) &&
              String(b.crewId) === String(currentUser.id)
            )
        );
        safeSetStorage('feeltan_bookings', JSON.stringify(nextBookings));
        return nextBookings;
      });

      if (supabase) {
        for (const item of matchingBookings) {
          if (item.id) {
            void supabase.from('bookings').delete().eq('id', item.id);
          }
        }
        void supabase
          .from('bookings')
          .delete()
          .eq('post_id', post.id)
          .eq('crew_id', currentUser.id);
      }

      showToast(t.applyCancelled);
      return;
    }

    const booking: JobBooking = {
      id: (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') ? crypto.randomUUID() : `booking-${Date.now()}`,
      postId: post.id,
      postType: post.postType,
      jobTitle: post.title,
      category: post.category,
      hirerId: post.authorId,
      hirerName: post.authorName,
      crewId: currentUser.id,
      crewName: currentUser.name,
      crewBio: currentUser.bio,
      crewRateInfo: currentUser.rateInfo,
      crewCategory: currentUser.category,
      crewRatingAvg: currentUser.ratingAvg,
      crewCompletedJobs: currentUser.completedJobs,
      status: 'pending_hirer',
      ratingScore: null,
      reviewText: '',
    };

    setBookings((prev) => {
      const nextBookings = [booking, ...prev];
      safeSetStorage('feeltan_bookings', JSON.stringify(nextBookings));
      return nextBookings;
    });

    const authorAlertTitle =
      lang === 'th' ? 'มีคนสมัครงาน — รอคุณยืนยัน' : 'New Application — Awaiting Confirmation';
    const authorAlertBody =
      lang === 'th'
        ? `${currentUser.name || currentUser.username} สมัครงาน "${post.title}" กรุณาตรวจสอบและยืนยันผู้สมัคร`
        : `${currentUser.name || currentUser.username} applied to "${post.title}". Please review and confirm.`;

    if (typeof pushNotification === 'function') {
        pushNotification(authorAlertTitle, authorAlertBody);
      }

    if (supabase) {
      const payload: Record<string, unknown> = {
        title: authorAlertTitle,
        message: authorAlertBody,
        is_read: false,
      };
      if (typeof toValidUuid === 'function') {
        payload.user_id = post.authorId;
          payload.post_id = post.id;
      } else {
        payload.user_id = post.authorId;
        payload.post_id = post.id;
      }
      void supabase.from('notifications').insert(payload).then(({ error }) => {
        if (error) {
          console.error('Notification insert error:', error.message);
            showToast(lang === 'th' ? `ส่งแจ้งเตือนไม่สำเร็จ: ${error.message}` : `Notification failed: ${error.message}`);
        }
      });
    }
    if (supabase) {
      supabase
        .from('bookings')
          .insert({
            id: booking.id,
            post_id: booking.postId,
          post_type: booking.postType,
          job_title: booking.jobTitle,
          category: booking.category,
          hirer_id: booking.hirerId,
          hirer_name: booking.hirerName,
          crew_id: booking.crewId,
          crew_name: booking.crewName,
          crew_bio: booking.crewBio,
          crew_rate_info: booking.crewRateInfo,
          crew_category: booking.crewCategory,
          crew_rating_avg: booking.crewRatingAvg,
          crew_completed_jobs: booking.crewCompletedJobs,
          status: booking.status,
          rating_score: booking.ratingScore,
          review_text: booking.reviewText,
        })
        .then(({ error }) => {
          if (error) {
            console.error('Booking insert error:', error.message);
            showToast(
              lang === 'th'
                ? `บันทึกคิวไม่สำเร็จ: ${error.message}`
                : `Failed to save booking: ${error.message}`
            );
          }
        });
    }
    showToast(
      lang === 'th'
        ? post.postType === 'seek' ? 'กดจ้างแล้ว! ขึ้นในคิวให้ผู้จ้างเลือกและยืนยัน' : 'กดสมัครงานแล้ว! ขึ้นในคิวให้ผู้จ้างเลือกและยืนยัน'
        : 'Submitted! Added to queue for hirer selection.'
    );
    pushNotification(
      lang === 'th'
        ? post.postType === 'seek'
          ? 'มีคนสมัครงานหางาน • ขึ้นในคิวแล้ว'
          : 'มีคนสมัครงาน • ขึ้นในคิวแล้ว'
        : 'New applicant in queue',
      `มีผู้สมัครใหม่สำหรับ "${post.title}"`
    );
  };

  const handleGoSelectApplicant = () => {
    if (!requireAuth(t.goSelectApplicant)) return;
    setActiveTab('jobs');
  };

  const handleHirerConfirmApplicant = (booking: JobBooking) => {
    if (!requireAuth(t.confirmApplicant)) return;
    if (String(booking.hirerId) !== String(currentUser?.id)) {
        showToast(lang === 'th' ? 'เฉพาะเจ้าของโพสต์เท่านั้นที่กดยืนยันได้' : 'Only the post owner can confirm.');
        return;
      }

    setBookings((prev) =>
      prev.map((b) => (b.id === booking.id ? { ...b, status: 'confirmed' } : b))
    );
    setPosts((prev) =>
      prev.map((p) => (p.id === booking.postId ? { ...p, isClosed: true } : p))
    );

    showToast(
      lang === 'th'
        ? `ยืนยันผู้สมัคร "${booking.crewName}" แล้ว`
        : `Confirmed applicant "${booking.crewName}".`
    );
    pushNotification(
      lang === 'th' ? 'ยืนยันผู้สมัครแล้ว' : 'Applicant Confirmed',
      `ยืนยัน "${booking.crewName}" สำหรับ "${booking.jobTitle}"`
    );
  };

  const handleHirerCancelApplicant = (booking: JobBooking) => {
    if (!requireAuth(t.cancelApplicant)) return;
    if (String(booking.hirerId) !== String(currentUser?.id)) {
        showToast(lang === 'th' ? 'เฉพาะเจ้าของโพสต์เท่านั้นที่กดยืนยันได้' : 'Only the post owner can confirm.');
        return;
      }

    setBookings((prev) => prev.filter((b) => b.id !== booking.id));

    const hasRemainingConfirmed = bookings.some(
      (b) => b.id !== booking.id && b.postId === booking.postId && b.status === 'confirmed'
    );
    if (!hasRemainingConfirmed) {
      setPosts((prev) =>
        prev.map((p) => (p.id === booking.postId ? { ...p, isClosed: false } : p))
      );
    }

    showToast(
      lang === 'th' ? `นำ "${booking.crewName}" ออกจากรายการแล้ว` : `Removed "${booking.crewName}"`
    );
    pushNotification(
      lang === 'th' ? 'นำผู้สมัครออก' : 'Applicant removed',
      `นำ "${booking.crewName}" ออกจาก "${booking.jobTitle}"`
    );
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
    pushNotification(
      lang === 'th'
        ? 'กดจบงาน • รอผู้จ้างยืนยันจบงาน'
        : 'Finished • Awaiting hirer confirm',
      `"${finishedTitle}" รอผู้จ้างยืนยันจบงานและให้คะแนน/รีวิว`
    );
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
        ? `ยืนยันจบงานและให้ ★ ${payload.rating.toFixed(1)} แล้ว (โพสต์จะถูกลบอัตโนมัติหลังจบงาน 1 เดือน)`
        : `Confirmed completion & rated ★ ${payload.rating.toFixed(1)} (Post auto-deletes 1 month after completion)`
    );
    pushNotification(
      lang === 'th'
        ? `ยืนยันจบงานแล้ว • ★ ${payload.rating.toFixed(1)}`
        : `Job completed • ★ ${payload.rating.toFixed(1)}`,
      `"${target.jobTitle}"${payload.review ? ` • "${payload.review}"` : ''}`
    );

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

  const selectedThreadMessages = useMemo(
    () => chats.filter((m) => m.threadUserId === selectedChatUserId),
    [chats, selectedChatUserId]
  );

  const weekdayLabels =
    lang === 'th'
      ? ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="min-h-screen w-full bg-[#060508] text-white sm:py-4">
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
                    if (currentUser.role === 'admin') {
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
                    onClick={() => handleOpenPostTab('seek')}
                    className="rounded-xl border border-rose-300/45 bg-black/55 py-2 text-xs font-extrabold text-rose-100 hover:bg-black/75"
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
                      ? postApplicants.some((b) => b.crewId === currentUser.id)
                      : false;
                    const countUnit =
                      post.postType === 'seek' ? t.seekApplicantsCount : t.applicantsCount;
                    const actionBtnLabel =
                      post.postType === 'seek'
                        ? myApplied
                          ? t.appliedBadge
                          : t.applySeekJob
                        : myApplied
                        ? t.acceptedBadge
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
                            {(currentUser?.role !== 'admin') && (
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
                                  handleOpenUserProfile(post.authorId, post.authorName, post.authorRole, post.category)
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
                            {String(post.authorId) === String(currentUser?.id) && (
                              <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => setActiveTab('post')} className="rounded-xl border border-rose-400/40 bg-[#1B0D14] px-2.5 py-2 text-[11px] font-extrabold text-rose-200 hover:border-rose-300">{t.editPostBtn}</button>
                              <button
                                type="button"
                                onClick={() => handleAdminDeletePost(post.id, post.title)}
                                className="rounded-xl border border-rose-400/60 bg-rose-950/80 px-2.5 py-2 text-[11px] font-extrabold text-rose-200 hover:bg-rose-900"
                              >
                                {t.deletePost}
                              </button>
                              </div>
                            )}

                            {!post.isClosed && (
                              <button
                                type="button"
                                onClick={() => handleAcceptOrApplyJob(post)}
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
                      onClick={() => setNewPostType('seek')}
                      className={`rounded-xl border py-2 text-xs font-extrabold ${
                        newPostType === 'seek'
                          ? 'ruby-neon-btn border-rose-300 text-white'
                          : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                      }`}
                    >
                      {t.postTypeSeek}
                    </button>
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

              {bookings.length === 0 ? (
                <div className="ruby-sheen-card rounded-2xl border border-rose-500/25 p-6 text-center text-xs text-neutral-400">
                  {t.emptyJobs}
                </div>
              ) : (
                bookings.map((booking) => (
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
                            ★ {booking.crewRatingAvg.toFixed(1)}
                          </span>
                        </p>
                        {(currentUser?.role !== 'admin') && (
                          <p className="text-[10px] text-neutral-400">
                            {t.ratePrefix}: {booking.crewRateInfo || '-'}
                          </p>
                        )}
                      </div>

                      {(currentUser?.role !== 'admin') && (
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
                          {t.ratingGiven}: ★ {booking.ratingScore.toFixed(1)} / 5.0
                        </p>
                        <p className="text-[11px] text-neutral-300">
                          {t.reviewLabel}: {booking.reviewText ? `"${booking.reviewText}"` : t.noReview}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      {booking.status === 'pending_hirer' && (currentUser?.role !== 'admin') && (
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

                      {booking.status === 'confirmed' && currentUser?.role === 'crew' && (
                        <button
                          type="button"
                          onClick={() => handleCrewFinishJob(booking.id)}
                          className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.crewFinishJob}
                        </button>
                      )}

                      {booking.status === 'pending_hirer_completion' && (currentUser?.role !== 'admin') && (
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
                          ★ {currentUser.ratingAvg.toFixed(1)}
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

          {activeTab === 'admin' && (
            <section className="space-y-3">
              {!isAdmin ? (
                <div className="ruby-sheen-card space-y-3 rounded-2xl border border-rose-400/45 p-5 text-center">
                  <h2 className="text-base font-extrabold text-rose-400">{t.modalAdmin}</h2>
                  <button
                    type="button"
                    onClick={openAdminModal}
                    className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
                  >
                    {t.confirmAdmin}
                  </button>
                </div>
              ) : (
                <>
                  <div className="ruby-sheen-banner rounded-2xl border border-rose-400/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-extrabold text-white">{t.adminPanelTitle}</h2>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="rounded-xl border border-rose-300/40 bg-black/50 px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        {t.exitAdmin}
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-black/45 p-1">
                      <button
                        type="button"
                        onClick={() => setAdminCategory('posts')}
                        className={`rounded-lg py-1.5 text-[11px] font-extrabold ${
                          adminCategory === 'posts' ? 'ruby-neon-btn text-white' : 'text-rose-100/75'
                        }`}
                      >
                        {t.adminTabPosts} ({posts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminCategory('chats')}
                        className={`rounded-lg py-1.5 text-[11px] font-extrabold ${
                          adminCategory === 'chats' ? 'ruby-neon-btn text-white' : 'text-rose-100/75'
                        }`}
                      >
                        {t.adminTabChats} ({chats.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminCategory('users')}
                        className={`rounded-lg py-1.5 text-[11px] font-extrabold ${
                          adminCategory === 'users' ? 'ruby-neon-btn text-white' : 'text-rose-100/75'
                        }`}
                      >
                        {t.adminTabUsers} ({usersList.length})
                      </button>
                    </div>
                  </div>

                  {adminCategory === 'posts' && (
                    <div className="space-y-2.5">
                      {posts.length === 0 ? (
                        <div className="ruby-sheen-card rounded-2xl border border-rose-500/25 p-6 text-center text-xs text-neutral-400">
                          {t.emptyPosts}
                        </div>
                      ) : (
                        posts.map((post) => (
                          <div
                            key={post.id}
                            className="ruby-sheen-card flex items-start justify-between gap-2 rounded-2xl border border-rose-500/30 p-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="ruby-neon-btn rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                  {post.isClosed
                                    ? t.closedTag
                                    : post.postType === 'hire'
                                    ? t.hireTag
                                    : t.seekTag}
                                </span>
                                <span className="text-[10px] font-bold text-rose-300">
                                  {getCategoryLabel(post.category)}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-xs font-extrabold text-white">{post.title}</p>
                              <p className="truncate text-[10px] text-neutral-400">
                                <VerifiedName userId={post.authorId} name={post.authorName} /> •{' '}
                                {formatDateRange(post.startDate, post.endDate)}
                              </p>
                            </div>
                            <button type="button" onClick={() => setActiveTab('post')} className="rounded-xl border border-rose-400/40 bg-[#1B0D14] px-2.5 py-2 text-[11px] font-extrabold text-rose-200 hover:border-rose-300">{t.editPostBtn}</button>
                            <button
                              type="button"
                              onClick={() => handleAdminDeletePost(post.id, post.title)}
                              className="shrink-0 rounded-xl border border-rose-400/60 bg-rose-950/90 px-3 py-1.5 text-[11px] font-extrabold text-rose-100 hover:bg-rose-900"
                            >
                              {t.deletePost}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {adminCategory === 'chats' && (
                    <div className="ruby-sheen-card space-y-3 rounded-2xl border border-rose-500/35 p-3.5">
                      <div>
                        <label className="block text-[11px] font-bold text-rose-300">
                          {t.selectChatUser}
                        </label>
                        <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
                          {usersList.filter((u) => u.role !== 'admin').map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSelectedChatUserId(u.id)}
                              className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${
                                selectedChatUserId === u.id
                                  ? 'ruby-neon-btn border-rose-300 text-white'
                                  : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                              }`}
                            >
                              <VerifiedName userId={u.id} name={u.name} />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-rose-500/20 bg-[#080508] p-2.5">
                        {selectedThreadMessages.length === 0 ? (
                          <p className="py-4 text-center text-xs text-neutral-400">{t.emptyChat}</p>
                        ) : (
                          selectedThreadMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-xl p-2.5 text-xs ${
                                msg.senderRole === 'admin'
                                  ? 'ml-6 border border-rose-400/50 bg-rose-950/60 text-white'
                                  : 'mr-6 border border-rose-500/20 bg-[#14090F] text-rose-100'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="font-extrabold text-rose-300">
                                  <VerifiedName userId={msg.threadUserId} name={msg.senderName} />
                                </span>
                                <span className="text-neutral-400">{msg.sentAt}</span>
                              </div>
                              <p className="mt-1 text-xs">{msg.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form onSubmit={handleAdminSendReply} className="flex gap-2">
                        <input
                          type="text"
                          value={adminReplyText}
                          onChange={(e) => setAdminReplyText(e.target.value)}
                          placeholder={t.replyPlaceholder}
                          className="flex-1 rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="ruby-neon-btn shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.sendReply}
                        </button>
                      </form>
                    </div>
                  )}

                  {adminCategory === 'users' && (
                    <div className="space-y-2.5">
                      {usersList.filter((u) => u.role !== 'admin').map((u) => {
                        const userCats =
                          Array.isArray(u.categories) && u.categories.length > 0
                            ? u.categories
                            : [String(u.category || 'sound_en')];
                        return (
                          <div
                            key={u.id}
                            className="rounded-2xl border border-rose-500/20 bg-[#0D080C] p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="font-extrabold text-white">{u.name}</p>

                                </div>
                                <p className="mt-0.5 truncate text-[11px] text-neutral-400">
                                  @{u.username} · {u.email}
                                </p>
                                <p className="mt-1 text-[11px] text-rose-200/85">
                                  {userCats.map((c) => getCategoryLabel(c as CrewCategoryKey)).join(', ')}
                                </p>
                              </div>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
  setViewingAdminUser(u);
  if (supabase) {
    const queryFilter = u.email
      ? supabase.from('profiles').select('*').eq('email', u.email).maybeSingle()
      : supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    void queryFilter.then(({ data: freshRow }) => {
      if (!freshRow) return;
      const rowObj = freshRow as Record<string, unknown>;
      const freshBio = typeof rowObj.bio === 'string' ? rowObj.bio : (u.bio ?? '');
      const rawImgs = Array.isArray(rowObj.bio_images)
        ? rowObj.bio_images
        : Array.isArray(u.bioImages)
        ? u.bioImages
        : ['', '', ''];
      const freshBioImages: [string, string, string] = [
        String(rawImgs[0] ?? ''),
        String(rawImgs[1] ?? ''),
        String(rawImgs[2] ?? ''),
      ];
      const freshAvatar =
        typeof rowObj.avatar_url === 'string' && rowObj.avatar_url.trim()
          ? rowObj.avatar_url.trim()
          : u.avatarUrl || '';
      const freshName =
        typeof rowObj.full_name === 'string' && rowObj.full_name.trim()
          ? rowObj.full_name.trim()
          : u.name;
      const freshRate =
        typeof rowObj.rate_info === 'string'
          ? rowObj.rate_info
          : u.rateInfo || '';

      setUsersList((prev) => {
        const nextList = prev.map((item) => {
          const sameUser =
            String(item.id) === String(u.id) ||
            (u.email && item.email.toLowerCase() === u.email.toLowerCase());
          if (!sameUser) return item;
          return {
            ...item,
            name: freshName,
            bio: freshBio,
            bioImages: freshBioImages,
            avatarUrl: freshAvatar,
            rateInfo: freshRate,
          };
        });
        safeSetStorage('feeltan_users_list', JSON.stringify(nextList));
        return nextList;
      });

      setViewingAdminUser((curr) =>
        curr
          ? {
              ...curr,
              name: freshName,
              bio: freshBio,
              bioImages: freshBioImages,
              avatarUrl: freshAvatar,
              rateInfo: freshRate,
            }
          : curr
      );
    });
  }
}}
                                className="flex-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 transition hover:bg-rose-500/20"
                              >
                                {lang === 'th' ? 'ดูโปรไฟล์' : 'View Profile'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleVerifyUser(u.id)}
                                className="rounded-xl border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-900/60"
                              >
                                {u.isVerified
                                  ? (lang === 'th' ? 'ยกเลิกยืนยัน' : 'Unverify')
                                  : (lang === 'th' ? 'ยืนยันตัวตน' : 'Verify')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleBanUser(u.id)}
                                className="rounded-xl border border-amber-500/35 bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-900/60"
                              >
                                {u.isBanned
                                  ? (lang === 'th' ? 'ปลดแบน' : 'Unban')
                                  : (lang === 'th' ? 'แบน' : 'Ban')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteUser(u)}
                                className="rounded-xl border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-[11px] font-bold text-red-200 transition hover:bg-red-900/60"
                              >
                                {lang === 'th' ? 'ลบแอคเค้า' : 'Delete Account'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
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
        </main>

        {currentUser && (
          <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px] border-t border-rose-500/25 bg-[#090508]/95 px-1.5 py-1.5 backdrop-blur-md sm:rounded-b-[32px]">
            <div className={`grid gap-1 ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'}`}>
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`rounded-xl py-2 text-[10px] font-extrabold transition ${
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
                {t.navJobs} ({bookings.length})
              </button>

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
          </nav>
        )}
      </div>

      {inspectingBooking && (currentUser?.role !== 'admin') && (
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
                  ★ {inspectingBooking.crewRatingAvg.toFixed(1)} / 5.0 •{' '}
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

      {adminModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleAdminLoginSubmit}
            className="ruby-sheen-card w-full max-w-[360px] space-y-3 rounded-2xl border border-rose-400/50 p-4 text-white"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-rose-400">{t.modalAdmin}</h2>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="rounded-lg border border-rose-500/30 bg-[#0A0609] px-2 py-1 text-xs text-neutral-400"
              >
                {t.close}
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-rose-100">{t.usernameLabel}</label>
                <input
                  type="text"
                  autoComplete="off"
                  value={adminUsernameInput}
                  onChange={(e) => {
                    setAdminUsernameInput(e.target.value);
                    setAdminAuthError('');
                  }}
                  className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-rose-100">{t.passwordLabel}</label>
                <input
                  type="password"
                  autoComplete="off"
                  value={adminPasswordInput}
                  onChange={(e) => {
                    setAdminPasswordInput(e.target.value);
                    setAdminAuthError('');
                  }}
                  className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                />
              </div>
            </div>

            {adminAuthError && (
              <p className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-1.5 text-xs text-rose-200">
                {adminAuthError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="rounded-xl border border-rose-500/25 bg-[#14090F] px-3.5 py-2 text-xs font-bold text-neutral-300"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
              >
                {t.confirmAdmin}
              </button>
            </div>
          </form>
        </div>
      )}

      <CompleteJobModal
        isOpen={Boolean(completingBooking)}
        jobTitle={completingBooking?.jobTitle ?? ''}
        targetName={completingBooking?.crewName ?? ''}
        onClose={() => setCompletingBooking(null)}
        onSubmit={handleHirerConfirmCompletion}
      />
    

        {viewingAdminUser && (() => {
          const matchedFromList = usersList.find(
            (u) =>
              String(u.id) === String(viewingAdminUser.id) ||
              (viewingAdminUser.email &&
                u.email.toLowerCase() === viewingAdminUser.email.toLowerCase())
          );
          const isCurrent =
            currentUser &&
            (String(currentUser.id) === String(viewingAdminUser.id) ||
              (viewingAdminUser.email &&
                currentUser.email.toLowerCase() === viewingAdminUser.email.toLowerCase()));

          const baseUser = {
            ...viewingAdminUser,
            ...(matchedFromList || {}),
          };

          const baseAny = baseUser as unknown as Record<string, unknown>;
          const rawBaseBioImgs = Array.isArray(baseUser.bioImages)
            ? baseUser.bioImages
            : Array.isArray(baseAny.bio_images)
            ? (baseAny.bio_images as unknown[])
            : [];

          const resolvedAdminUser = isCurrent
            ? {
                ...baseUser,
                name: profileName.trim() || baseUser.name,
                category: (profileCategories[0] ||
                  baseUser.category ||
                  'sound_en') as CrewCategoryKey,
                categories:
                  profileCategories.length > 0 ? profileCategories : baseUser.categories,
                rateInfo: profileRateInfo.trim(),
                bio: profileBio,
                avatarUrl: profileAvatarUrl || baseUser.avatarUrl,
                bioImages: [
                  profileBioImages[0] || String(rawBaseBioImgs[0] ?? ''),
                  profileBioImages[1] || String(rawBaseBioImgs[1] ?? ''),
                  profileBioImages[2] || String(rawBaseBioImgs[2] ?? ''),
                ] as [string, string, string],
              }
            : {
                ...baseUser,
                bioImages: [
                  String(rawBaseBioImgs[0] ?? ''),
                  String(rawBaseBioImgs[1] ?? ''),
                  String(rawBaseBioImgs[2] ?? ''),
                ] as [string, string, string],
              };

          const adminBioList = Array.isArray(resolvedAdminUser.bioImages)
            ? resolvedAdminUser.bioImages.filter(
                (img): img is string => typeof img === 'string' && isValidImageSrc(img.trim())
              )
            : [];

          const adminAvatarSrc =
            pickUploadedImage(resolvedAdminUser, resolvedAdminUser.id) ||
            adminBioList[0] ||
            '';

          const adminCategories =
            Array.isArray(resolvedAdminUser.categories) && resolvedAdminUser.categories.length > 0
              ? resolvedAdminUser.categories
              : [String(resolvedAdminUser.category || 'sound_en')];

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
              <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-rose-500/35 bg-[#120A10] p-4 text-xs text-white shadow-2xl">
                <div className="flex items-start justify-between gap-2 border-b border-rose-500/20 pb-3">
                  <div className="flex items-center gap-3">
                    {adminAvatarSrc ? (
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-rose-500/30 bg-[#14090F]">
                        <img
                          src={adminAvatarSrc}
                          alt={resolvedAdminUser.name}
                          onError={(e) => {
                            console.warn(
                              'รูปโปรไฟล์แอดมินโหลดไม่ได้:',
                              e.currentTarget.src.slice(0, 80)
                            );
                            console.log('avatar src failed:', e.currentTarget.src.slice(0, 120));
                          }}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        {lang === 'th' ? 'รายละเอียดโปรไฟล์ผู้ใช้' : 'User Profile Details'}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-neutral-400">
                        @{resolvedAdminUser.username} · {resolvedAdminUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingAdminUser(null)}
                    className="rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/15"
                  >
                    {lang === 'th' ? 'ปิด' : 'Close'}
                  </button>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div>
                    <span className="text-[11px] text-neutral-400">
                      {lang === 'th' ? 'ชื่อบนระบบ:' : 'Display Name:'}{' '}
                    </span>
                    <span className="font-bold text-white">{resolvedAdminUser.name}</span>
                  </div>


                  <div>
                    <span className="text-[11px] text-neutral-400">
                      {lang === 'th' ? 'ตำแหน่ง / หมวดหมู่:' : 'Categories:'}{' '}
                    </span>
                    <span className="font-semibold text-white">
                      {adminCategories.map((c) => getCategoryLabel(c as CrewCategoryKey)).join(', ')}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-neutral-400">
                      {lang === 'th' ? 'เรตค่าตัว / ประสบการณ์:' : 'Rate / Experience:'}{' '}
                    </span>
                    <span className="font-semibold text-white">
                      {resolvedAdminUser.rateInfo || (lang === 'th' ? 'ตกลงหน้างาน' : 'Negotiable')}
                    </span>
                  </div>

                  <div>
                    <p className="text-[11px] text-neutral-400">
                      {lang === 'th' ? 'รายละเอียดโปรไฟล์ / ผลงาน (Bio):' : 'Bio:'}
                    </p>
                    <p className="mt-1 whitespace-pre-line rounded-xl border border-rose-500/15 bg-[#0A0508] p-2.5 text-[11px] text-rose-50">
                      {resolvedAdminUser.bio || '-'}
                    </p>
                  </div>

                  {adminBioList.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] text-neutral-400">
                        {lang === 'th' ? 'รูปภาพประกอบใน Bio:' : 'Bio Gallery:'}
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {adminBioList.map((imgSrc, idx) => (
                          <img
                            key={idx}
                            src={imgSrc}
                            alt={`Bio ${idx + 1}`}
                            onError={(e) => {
                              console.warn('รูป bio แอดมินโหลดไม่ได้:', e.currentTarget.src.slice(0, 80));
                            }}
                            className="h-20 w-full rounded-xl border border-rose-500/25 object-cover"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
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