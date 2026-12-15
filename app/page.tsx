'use client';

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
  bio: string;
  isBanned: boolean;
  isVerified: boolean;
  emailVerified: boolean;
  completedJobs: number;
  ratingSum: number;
  ratingAvg: number;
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
  jobTitle: string;
  category: CrewCategoryKey;
  hirerId: string;
  hirerName: string;
  crewId: string;
  crewName: string;
  crewBio: string;
  crewCategory: CrewCategoryKey;
  crewRatingAvg: number;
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

interface AppNotification {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  isRead: boolean;
}

const ADMIN_CREDENTIALS = {
  username: 'admin01',
  password: 'admin01',
};

const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const UI_COPY = {
  th: {
    registerOrLogin: 'สมัคร / เข้าสู่ระบบ',
    heroTitle: 'LIVE CREW NETWORK FOR REAL SHOWS',
    heroSubtitle: 'เชื่อมต่อผู้จ้างงานกับทีมงานระบบเสียง แสง และคิวโชว์แบบเรียลไทม์',
    heroGuestNote: 'ต้องลงทะเบียนและยืนยันอีเมลก่อน จึงจะเข้าสู่ระบบและใช้งานฟีเจอร์ทั้งหมดได้',
    postHire: '+ ประกาศหาทีมงาน',
    postSeek: '+ หางาน',
    viewList: 'รายการโพสต์',
    viewCalendar: 'ดูในรูปแบบปฏิทิน',
    calendarHint: 'เลือกวันที่ในปฏิทินเพื่อดูรายการของวันนั้น',
    selectedDateLabel: 'รายการวันที่',
    clearDateFilter: 'ล้างวันที่เลือก',
    categoryLabel: 'หมวดหมู่',
    allPosts: 'ทั้งหมด',
    hireFilter: 'หาทีมงาน',
    seekFilter: 'หางาน',
    closedFilter: 'มีคนรับงานแล้ว',
    hireTag: 'หาทีมงาน',
    seekTag: 'หางาน',
    closedTag: 'มีคนรับงานแล้ว',
    acceptJob: 'กดรับงาน',
    acceptedBadge: 'กดรับงานแล้ว',
    applicantsCount: 'คนกดรับงาน',
    viewApplicantProfile: 'ดูโปรไฟล์ผู้สมัคร',
    confirmApplicant: 'คอนเฟิร์มงาน',
    cancelApplicant: 'ยกเลิกทีมงาน',
    deletePost: 'ลบโพสต์',
    emptyPosts: 'ไม่มีรายการในตัวกรองนี้',
    navHome: 'หน้าหลัก',
    navPost: 'โพสต์',
    navJobs: 'คิว',
    navAccount: 'แอ็กเคานต์',
    navAdmin: 'แอดมิน',
    needAuthTitle: 'ต้องลงทะเบียนและยืนยันอีเมลก่อน',
    needAuthDesc: 'กรุณาลงทะเบียนบัญชีใหม่และยืนยันอีเมลให้เรียบร้อยก่อนเข้าสู่ระบบ',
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
    jobsTitle: 'สถานะคิวงานและการปิดจ็อบ',
    jobsSubtitle: 'ทีมงานกดรับงาน → ผู้จ้างคอนเฟิร์ม → ทีมงานกดจบงาน → ผู้จ้างคอนเฟิร์มจบงาน + ดาว + รีวิว',
    emptyJobs: 'ยังไม่มีรายการคิวงาน',
    statusPendingHirer: 'รอผู้จ้างคอนเฟิร์ม',
    statusConfirmed: 'คอนเฟิร์มแล้ว • รอทีมงานจบงาน',
    statusPendingCompletion: 'ทีมงานจบงานแล้ว • รอผู้จ้างคอนเฟิร์มจบงาน',
    statusCompleted: 'ปิดจ็อบสมบูรณ์',
    crewFinishJob: 'กดจบงาน (ทีมงาน)',
    hirerConfirmFinish: 'คอนเฟิร์มจบงาน + ให้ดาว/รีวิว',
    ratingGiven: 'คะแนนจากผู้จ้าง',
    reviewLabel: 'รีวิวจากผู้จ้าง',
    noReview: '(ไม่ได้พิมพ์รีวิว)',
    accountTitle: 'แอ็กเคานต์ส่วนตัว',
    accountGuestDesc: 'ลงทะเบียนหรือเข้าสู่ระบบเพื่อดูโปรไฟล์ เรทดาวเฉลี่ย และแจ้งเตือนทั้งหมด',
    logout: 'ออก',
    avgRating: 'เรทดาวเฉลี่ย',
    completedCount: 'จบงานแล้ว',
    timesUnit: 'ครั้ง',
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
    confirmRegister: 'ส่งลิงก์ยืนยัน & สมัคร',
    verifyEmailBtn: 'ยืนยันลิงก์อีเมลแล้ว',
    confirmLogin: 'เข้าสู่ระบบ',
    confirmAdmin: 'เข้าสู่ระบบแอดมิน',
    close: 'ปิด',
  },
  en: {
    registerOrLogin: 'Sign Up / Login',
    heroTitle: 'LIVE CREW NETWORK FOR REAL SHOWS',
    heroSubtitle: 'Connect show hirers with sound, lighting, and cue crews in real time.',
    heroGuestNote: 'You must register and verify your email first before logging in.',
    postHire: '+ Post Hiring',
    postSeek: '+ Looking for Work',
    viewList: 'Feed List',
    viewCalendar: 'Calendar Grid',
    calendarHint: 'Tap a date on the calendar to inspect items on that day',
    selectedDateLabel: 'Selected Date',
    clearDateFilter: 'Clear Date',
    categoryLabel: 'Categories',
    allPosts: 'All',
    hireFilter: 'Hiring',
    seekFilter: 'Looking for Work',
    closedFilter: 'Crew Assigned',
    hireTag: 'Hiring',
    seekTag: 'Looking for Work',
    closedTag: 'Crew Assigned',
    acceptJob: 'Accept Job',
    acceptedBadge: 'Accepted',
    applicantsCount: 'applied',
    viewApplicantProfile: 'View Profile',
    confirmApplicant: 'Confirm',
    cancelApplicant: 'Cancel Crew',
    deletePost: 'Delete',
    emptyPosts: 'No posts match this filter.',
    navHome: 'Home',
    navPost: 'Post',
    navJobs: 'Bookings',
    navAccount: 'Account',
    navAdmin: 'Admin',
    needAuthTitle: 'Registration & Email Verification Required',
    needAuthDesc: 'Please register an account and verify your email before logging in.',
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
    jobsTitle: 'Booking & Job Completion Flow',
    jobsSubtitle: 'Crew accepts → Hirer confirms → Crew marks finished → Hirer confirms + star & review',
    emptyJobs: 'No bookings yet.',
    statusPendingHirer: 'Waiting for Hirer Confirm',
    statusConfirmed: 'Confirmed • Waiting Crew Finish',
    statusPendingCompletion: 'Crew Finished • Waiting Hirer Confirm',
    statusCompleted: 'Completed',
    crewFinishJob: 'Finish Job (Crew)',
    hirerConfirmFinish: 'Confirm Finish + Rate/Review',
    ratingGiven: 'Hirer Rating',
    reviewLabel: 'Hirer Review',
    noReview: '(No review written)',
    accountTitle: 'Personal Account',
    accountGuestDesc: 'Sign up or log in to view your profile, average rating, and notifications.',
    logout: 'Logout',
    avgRating: 'Average Rating',
    completedCount: 'Completed',
    timesUnit: 'jobs',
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
    confirmRegister: 'Send Verification & Register',
    verifyEmailBtn: 'Email Link Verified',
    confirmLogin: 'Log In',
    confirmAdmin: 'Log In as Admin',
    close: 'Close',
  },
} as const;

const INITIAL_USERS: UserAccount[] = [
  {
    id: 'user-studio-stage',
    name: 'Studio Stage TH',
    username: 'studiostage',
    email: 'studio@oncue.app',
    role: 'hirer',
    category: 'sound_en',
    bio: 'ผู้จ้างงานระบบเสียงและโปรดักชันคอนเสิร์ต',
    isBanned: false,
    isVerified: true,
    emailVerified: true,
    completedJobs: 4,
    ratingSum: 19.0,
    ratingAvg: 4.8,
  },
  {
    id: 'user-peach-cue',
    name: 'พีช ซาวด์คิว',
    username: 'peachcue',
    email: 'peach@oncue.app',
    role: 'crew',
    category: 'sound_cue',
    bio: 'ทีมงาน Sound Cue ปล่อยคิวเพลงและซาวด์หน้างาน ประสบการณ์ 5 ปี',
    isBanned: false,
    isVerified: true,
    emailVerified: true,
    completedJobs: 6,
    ratingSum: 29.0,
    ratingAvg: 4.8,
  },
  {
    id: 'user-lightlab',
    name: 'LightLab Production',
    username: 'lightlab',
    email: 'lightlab@oncue.app',
    role: 'hirer',
    category: 'lighting',
    bio: 'ผู้จ้างงาน Lighting Operator และทีมไฟโชว์',
    isBanned: false,
    isVerified: false,
    emailVerified: true,
    completedJobs: 2,
    ratingSum: 9.0,
    ratingAvg: 4.5,
  },
];

const INITIAL_POSTS: JobPost[] = [
  {
    id: 'post-1',
    authorId: 'user-studio-stage',
    authorName: 'Studio Stage TH',
    authorRole: 'hirer',
    postType: 'hire',
    category: 'sound_en',
    title: 'ต้องการ Sound EN คุมระบบเสียงงานคอนเสิร์ตกลางแจ้ง',
    startDate: '2026-12-20',
    endDate: '2026-12-21',
    location: 'นนทบุรี',
    budget: '4,500 บาท / คิว',
    details: 'เช็กซาวด์บ่ายสอง เล่นจริงค่ำ คล่องมิกซ์ดิจิทัลและแก้ปัญหาหน้างานไว',
    isClosed: false,
  },
  {
    id: 'post-2',
    authorId: 'user-lightlab',
    authorName: 'LightLab Production',
    authorRole: 'hirer',
    postType: 'hire',
    category: 'lighting',
    title: 'รับ Lighting Operator งานเปิดตัวสินค้า & โชว์แสงสี',
    startDate: '2026-12-22',
    endDate: '2026-12-22',
    location: 'กรุงเทพฯ',
    budget: '4,000 บาท / คิว',
    details: 'โปรแกรมคิวไฟล่วงหน้า 1 วัน คุมหน้างานวันจริงเต็มวัน',
    isClosed: false,
  },
  {
    id: 'post-3',
    authorId: 'user-peach-cue',
    authorName: 'พีช ซาวด์คิว',
    authorRole: 'crew',
    postType: 'seek',
    category: 'sound_cue',
    title: 'รับงาน Sound Cue ปล่อยคิวเพลง/ซาวด์เอฟเฟกต์',
    startDate: '2026-12-25',
    endDate: '2026-12-27',
    location: 'กทม. - ปริมณฑล',
    budget: '3,500 บาท / คิว',
    details: 'พร้อมซ้อมคิวล่วงหน้า ปล่อยคิวแม่นยำตามไทม์ไลน์',
    isClosed: false,
  },
  {
    id: 'post-4',
    authorId: 'user-studio-stage',
    authorName: 'Studio Stage TH',
    authorRole: 'hirer',
    postType: 'hire',
    category: 'av_cue',
    title: 'หา AV Cue คุมสวิตช์ภาพ จอ LED และวิดีโอคิว',
    startDate: '2026-12-27',
    endDate: '2026-12-28',
    location: 'กรุงเทพฯ',
    budget: '4,200 บาท / คิว',
    details: 'ทำงานร่วมกับ Stage Manager ปล่อยคิวภาพและกราฟิกตรงจังหวะ',
    isClosed: false,
  },
];

const INITIAL_CHATS: ChatMessage[] = [
  {
    id: 'chat-1',
    threadUserId: 'user-studio-stage',
    senderName: 'Studio Stage TH',
    senderRole: 'hirer',
    text: 'สอบถามคิว Sound EN วันที่ 20 นี้ ยังว่างไหมครับ',
    sentAt: '10:15',
  },
  {
    id: 'chat-2',
    threadUserId: 'user-peach-cue',
    senderName: 'พีช ซาวด์คิว',
    senderRole: 'crew',
    text: 'ฝากรายละเอียดคิวซ้อม Sound Cue วันที่ 25 ด้วยนะครับ',
    sentAt: '11:02',
  },
  {
    id: 'chat-3',
    threadUserId: 'user-lightlab',
    senderName: 'LightLab Production',
    senderRole: 'hirer',
    text: 'ต้องการทีม Lighting เพิ่มอีก 1 คิวหน้างานครับ',
    sentAt: '12:40',
  },
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'OnCue Notifications',
    detail: 'การแจ้งเตือนคำขอรับงาน การคอนเฟิร์ม การจบงาน และรีวิว จะแสดงรวมที่นี่',
    createdAt: 'Today',
    isRead: false,
  },
];

function getCategoryLabel(key: CrewCategoryKey): string {
  const found = CATEGORIES.find((c) => c.key === key);
  return found ? found.label : key;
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

export default function OnCueHomePage() {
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

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState(false);
  const [authError, setAuthError] = useState('');
  const [pendingActionMessage, setPendingActionMessage] = useState('');

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthError, setAdminAuthError] = useState('');

  const [posts, setPosts] = useState<JobPost[]>(INITIAL_POSTS);
  const [bookings, setBookings] = useState<JobBooking[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>(INITIAL_CHATS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [toastMsg, setToastMsg] = useState('');

  const [inspectingBooking, setInspectingBooking] = useState<JobBooking | null>(null);

  const [adminCategory, setAdminCategory] = useState<AdminSubCategory>('posts');
  const [selectedChatUserId, setSelectedChatUserId] = useState<string>(INITIAL_USERS[0].id);
  const [adminReplyText, setAdminReplyText] = useState('');

  const [newPostType, setNewPostType] = useState<PostType>('hire');
  const [newPostCategory, setNewPostCategory] = useState<CrewCategoryKey>('sound_en');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostStartDate, setNewPostStartDate] = useState('2026-12-20');
  const [newPostEndDate, setNewPostEndDate] = useState('2026-12-20');
  const [newPostLocation, setNewPostLocation] = useState('');
  const [newPostBudget, setNewPostBudget] = useState('');
  const [newPostDetails, setNewPostDetails] = useState('');

  const [completingBooking, setCompletingBooking] = useState<JobBooking | null>(null);

  const isAdmin = currentUser?.role === 'admin';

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
      const newNotif: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        createdAt: lang === 'th' ? 'เพิ่งแจ้งเตือน' : 'Just now',
        isRead: false,
      };
      setNotifications((prev) => [newNotif, ...prev]);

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
      const { data: dbPosts } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (mounted && dbPosts && dbPosts.length > 0) {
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
              authorName: String(row.author_name ?? 'OnCue User'),
              authorRole: resolvedRole,
              postType: resolvedPostType,
              category: (['sound_en', 'lighting', 'sound_cue', 'av_cue'].includes(String(row.category))
                ? String(row.category)
                : 'sound_en') as CrewCategoryKey,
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
    }
    void loadInitialData();
    return () => {
      mounted = false;
    };
  }, []);

  const openAuthModal = (mode: 'register' | 'login', message = '') => {
    setAuthMode(mode);
    setAuthError('');
    setAwaitingEmailVerification(false);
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
          ? `ต้องลงทะเบียนและยืนยันอีเมลก่อนจึงจะ "${actionLabel}" ได้ครับ`
          : `Please register and verify your email before "${actionLabel}".`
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
    const verifiedAccount: UserAccount = { ...account, emailVerified: true };
    setUsersList((prev) => {
      const exists = prev.some((u) => u.id === verifiedAccount.id);
      return exists
        ? prev.map((u) =>
            u.id === verifiedAccount.id
              ? { ...u, ...verifiedAccount, isVerified: u.isVerified || verifiedAccount.isVerified }
              : u
          )
        : [verifiedAccount, ...prev];
    });
    setCurrentUser(verifiedAccount);
    setAuthModalOpen(false);
    setAwaitingEmailVerification(false);
    setPendingActionMessage('');
    setAuthError('');
    showToast(
      lang === 'th'
        ? isNewReg
          ? `ยืนยันอีเมลและลงทะเบียนสำเร็จ (${verifiedAccount.name})`
          : `เข้าสู่ระบบสำเร็จ (${verifiedAccount.name})`
        : `Verified & signed in as ${verifiedAccount.name}`
    );

    if (supabase) {
      void supabase.from('profiles').upsert({
        id: verifiedAccount.id,
        full_name: verifiedAccount.name,
        username: verifiedAccount.username,
        email: verifiedAccount.email,
        role: verifiedAccount.role,
        category: verifiedAccount.category,
        bio: verifiedAccount.bio,
        is_verified: verifiedAccount.isVerified,
      });
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanUsername = authUsername.trim();
    const cleanPassword = authPassword.trim();
    const cleanName = authName.trim();
    const cleanEmail = authEmail.trim();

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
          lang === 'th'
            ? 'กรุณากรอกอีเมลที่ถูกต้องเพื่อรับลิงก์ยืนยันการลงทะเบียน'
            : 'Please enter a valid email address for the verification link.'
        );
        return;
      }

      const duplicateUser = usersList.some(
        (u) =>
          u.username.toLowerCase() === cleanUsername.toLowerCase() ||
          u.email.toLowerCase() === cleanEmail.toLowerCase()
      );
      if (duplicateUser) {
        setAuthError(
          lang === 'th'
            ? 'Username หรืออีเมลนี้ถูกลงทะเบียนไว้แล้ว กรุณาเข้าสู่ระบบ'
            : 'This username or email is already registered. Please log in.'
        );
        return;
      }

      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: {
              username: cleanUsername,
              full_name: cleanName,
            },
          },
        });
        if (error) {
          setAuthError(error.message);
          return;
        }
      }

      setAwaitingEmailVerification(true);
      setAuthError('');
      showToast(
        lang === 'th'
          ? `ส่งลิงก์ยืนยันการลงทะเบียนไปที่ ${cleanEmail} แล้ว`
          : `Verification link sent to ${cleanEmail}`
      );
      return;
    }

    // โหมดเข้าสู่ระบบ: ต้องลงทะเบียนไว้ก่อนเท่านั้น
    const matched = usersList.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername.toLowerCase() ||
        u.email.toLowerCase() === cleanUsername.toLowerCase()
    );

    if (!matched) {
      if (supabase && cleanUsername.includes('@')) {
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanUsername,
          password: cleanPassword,
        });
        if (!signInErr && signInData.user) {
          const meta = signInData.user.user_metadata ?? {};
          const syncedAccount: UserAccount = {
            id: signInData.user.id,
            name: String(meta.full_name ?? cleanUsername.split('@')[0]),
            username: String(meta.username ?? cleanUsername.split('@')[0]),
            password: cleanPassword,
            email: signInData.user.email ?? cleanUsername,
            role: 'crew',
            category: 'sound_en',
            bio: 'OnCue Member',
            isBanned: false,
            isVerified: false,
            emailVerified: Boolean(signInData.user.email_confirmed_at),
            completedJobs: 0,
            ratingSum: 0,
            ratingAvg: 0.0,
          };
          finalizeUserSession(syncedAccount, false);
          return;
        }
      }

      setAuthError(
        lang === 'th'
          ? 'ไม่พบบัญชีนี้ในระบบ กรุณาลงทะเบียนก่อนเข้าสู่ระบบ'
          : 'Account not found. Please register before logging in.'
      );
      return;
    }

    if (!matched.emailVerified) {
      setAuthError(
        lang === 'th'
          ? 'บัญชีนี้ยังไม่ได้ยืนยันอีเมล กรุณายืนยันอีเมลให้เรียบร้อยก่อน'
          : 'Email is not verified yet. Please verify your email first.'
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
        name: 'admin01',
        username: 'admin01',
        email: 'admin01@oncue.app',
        role: 'admin',
        category: 'sound_en',
        bio: 'Administrator',
        isBanned: false,
        isVerified: true,
        emailVerified: true,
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

  const handleConfirmEmailLinkDone = () => {
    const newAccount: UserAccount = {
      id: `user-${authUsername.trim().toLowerCase()}-${Date.now()}`,
      name: authName.trim() || authUsername.trim(),
      username: authUsername.trim(),
      password: authPassword.trim(),
      email: authEmail.trim(),
      role: 'crew',
      category: 'sound_en',
      bio: 'OnCue Member',
      isBanned: false,
      isVerified: false,
      emailVerified: true,
      completedJobs: 0,
      ratingSum: 0,
      ratingAvg: 0.0,
    };
    finalizeUserSession(newAccount, true);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveTab('feed');
    showToast(lang === 'th' ? 'ออกจากระบบแล้ว' : 'Logged out');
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
    setActiveTab('feed');
    showToast(lang === 'th' ? 'เผยแพร่โพสต์แล้ว' : 'Post published');
    pushNotification(
      lang === 'th' ? 'มีโพสต์ใหม่' : 'New post',
      `${currentUser.name}: "${created.title}" (${formatDateRange(created.startDate, created.endDate)})`
    );

    if (supabase) {
      void supabase.from('posts').insert({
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
      });
    }
  };

  const handleAdminDeletePost = (postId: string, postTitle: string) => {
    if (!isAdmin) return;
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setBookings((prev) => prev.filter((b) => b.postId !== postId));
    showToast(lang === 'th' ? `ลบโพสต์ "${postTitle}" แล้ว` : `Deleted "${postTitle}"`);
    pushNotification(lang === 'th' ? 'แอดมินลบโพสต์' : 'Post deleted', `"${postTitle}"`);
    if (supabase) {
      void supabase.from('posts').delete().eq('id', postId);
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
      senderName: 'admin01',
      senderRole: 'admin',
      text: cleanText,
      sentAt: nowTime,
    };

    setChats((prev) => [...prev, replyMsg]);
    setAdminReplyText('');
    showToast(lang === 'th' ? `ตอบแชท ${targetUser?.name ?? ''} แล้ว` : 'Reply sent');
    pushNotification(
      lang === 'th' ? `แอดมินตอบแชทถึง ${targetUser?.name ?? 'ผู้ใช้'}` : 'Admin reply',
      `admin01: "${cleanText}"`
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
          void supabase.from('profiles').update({ is_verified: nextVerified }).eq('id', u.id);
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

  const handleAcceptJob = (post: JobPost) => {
    if (!requireAuth(t.acceptJob)) return;
    if (!currentUser) return;

    if (post.isClosed) {
      showToast(lang === 'th' ? 'งานนี้มีคนรับงานแล้ว' : 'Crew has already been assigned.');
      return;
    }

    const alreadyApplied = bookings.some(
      (b) => b.postId === post.id && b.crewId === currentUser.id
    );
    if (alreadyApplied) {
      showToast(
        lang === 'th'
          ? 'คุณกดรับงานนี้ไปแล้ว รอผู้จ้างคอนเฟิร์ม'
          : 'Already applied. Waiting for hirer.'
      );
      return;
    }

    const booking: JobBooking = {
      id: `booking-${Date.now()}`,
      postId: post.id,
      jobTitle: post.title,
      category: post.category,
      hirerId: post.authorId,
      hirerName: post.authorName,
      crewId: currentUser.id,
      crewName: currentUser.name,
      crewBio: currentUser.bio,
      crewCategory: currentUser.category,
      crewRatingAvg: currentUser.ratingAvg,
      status: 'pending_hirer',
      ratingScore: null,
      reviewText: '',
    };

    setBookings((prev) => [booking, ...prev]);
    showToast(
      lang === 'th'
        ? 'กดรับงานแล้ว! รอผู้จ้างงานกดคอนเฟิร์ม'
        : 'Job accepted! Waiting for hirer confirmation.'
    );
    pushNotification(
      lang === 'th' ? 'มีทีมงานกดรับงาน • รอผู้จ้างคอนเฟิร์ม' : 'Crew applied • Awaiting hirer confirm',
      `${currentUser.name} กดรับงาน "${post.title}"`
    );
  };

  const handleHirerConfirmApplicant = (booking: JobBooking) => {
    if (!requireAuth(t.confirmApplicant)) return;

    setBookings((prev) =>
      prev.map((b) => (b.id === booking.id ? { ...b, status: 'confirmed' } : b))
    );
    setPosts((prev) =>
      prev.map((p) => (p.id === booking.postId ? { ...p, isClosed: true } : p))
    );

    showToast(
      lang === 'th'
        ? `คอนเฟิร์ม ${booking.crewName} แล้ว และเปลี่ยนสถานะเป็น "มีคนรับงานแล้ว"`
        : `Confirmed ${booking.crewName} & marked as Crew Assigned.`
    );
    pushNotification(
      lang === 'th' ? 'คอนเฟิร์มงานแล้ว • มีคนรับงานแล้ว' : 'Confirmed • Crew Assigned',
      `คอนเฟิร์ม ${booking.crewName} สำหรับงาน "${booking.jobTitle}"`
    );
  };

  const handleHirerCancelApplicant = (booking: JobBooking) => {
    if (!requireAuth(t.cancelApplicant)) return;

    setBookings((prev) => prev.filter((b) => b.id !== booking.id));

    const hasRemainingActive = bookings.some(
      (b) => b.id !== booking.id && b.postId === booking.postId && b.status === 'confirmed'
    );
    if (!hasRemainingActive) {
      setPosts((prev) =>
        prev.map((p) => (p.id === booking.postId ? { ...p, isClosed: false } : p))
      );
    }

    showToast(
      lang === 'th' ? `ยกเลิก ${booking.crewName} ออกจากงานนี้แล้ว` : `Cancelled ${booking.crewName}`
    );
    pushNotification(
      lang === 'th' ? 'ยกเลิกรายชื่อทีมงาน' : 'Crew cancelled',
      `ยกเลิก ${booking.crewName} จากงาน "${booking.jobTitle}"`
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
        ? 'ทีมงานกดจบงานแล้ว! รอผู้จ้างกดคอนเฟิร์มการจบงานพร้อมให้ดาว/รีวิว'
        : 'Marked finished by crew! Waiting for hirer confirmation + rating.'
    );
    pushNotification(
      lang === 'th'
        ? 'ทีมงานกดจบงาน • รอผู้จ้างคอนเฟิร์มจบงาน'
        : 'Crew finished • Awaiting hirer confirm',
      `งาน "${finishedTitle}" รอผู้จ้างคอนเฟิร์มจบงานและให้คะแนน/รีวิว`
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
        ? `คอนเฟิร์มจบงานและให้ ★ ${payload.rating.toFixed(1)} แล้ว (โพสต์จะถูกลบอัตโนมัติหลังจบงาน 1 เดือน)`
        : `Confirmed completion & rated ★ ${payload.rating.toFixed(1)} (Post auto-deletes 1 month after completion)`
    );
    pushNotification(
      lang === 'th'
        ? `คอนเฟิร์มจบงานแล้ว • ★ ${payload.rating.toFixed(1)}`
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

  const postsOnSelectedCalendarDate = useMemo(() => {
    if (!selectedCalendarDate) return [];
    return posts.filter((post) => {
      const matchCategory = selectedCategory === 'all' || post.category === selectedCategory;
      return matchCategory && isDateWithinRange(selectedCalendarDate, post.startDate, post.endDate);
    });
  }, [posts, selectedCalendarDate, selectedCategory]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchCategory = selectedCategory === 'all' || post.category === selectedCategory;
      if (!matchCategory) return false;
      if (postTypeFilter === 'closed') return post.isClosed;
      if (postTypeFilter === 'all') return !post.isClosed;
      return !post.isClosed && post.postType === postTypeFilter;
    });
  }, [posts, selectedCategory, postTypeFilter]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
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
              <div className="ruby-neon-btn flex h-8 w-8 items-center justify-center rounded-xl text-xs font-black text-white">
                OC
              </div>
              <span className="text-base font-extrabold tracking-tight text-white">OnCue</span>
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
                    <VerifiedName userId={currentUser.id} name={currentUser.name} />
                  </span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                      {unreadCount}
                    </span>
                  )}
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
                          return catOk && isDateWithinRange(cell.iso, p.startDate, p.endDate);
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
                      <div className="space-y-1.5 rounded-xl border border-rose-400/35 bg-[#12080E] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-rose-300">
                            {t.selectedDateLabel}: {selectedCalendarDate} ({postsOnSelectedCalendarDate.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedCalendarDate('')}
                            className="rounded-md border border-rose-400/40 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-rose-200"
                          >
                            {t.clearDateFilter}
                          </button>
                        </div>

                        {postsOnSelectedCalendarDate.length === 0 ? (
                          <p className="text-[11px] text-neutral-400">{t.emptyPosts}</p>
                        ) : (
                          <div className="space-y-1.5">
                            {postsOnSelectedCalendarDate.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/20 bg-[#080508] px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <span className="mr-1.5 rounded bg-rose-950 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
                                    {item.isClosed
                                      ? t.closedTag
                                      : item.postType === 'hire'
                                      ? t.hireTag
                                      : t.seekTag}
                                  </span>
                                  <span className="font-bold text-white">{item.title}</span>
                                </div>
                                <span className="shrink-0 text-[10px] font-bold text-rose-300">
                                  {item.budget}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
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
                          <div className="space-y-2 rounded-xl border border-rose-500/25 bg-[#080508] p-2.5">
                            <p className="text-[11px] font-extrabold text-rose-300">
                              {postApplicants.length} {t.applicantsCount}
                            </p>
                            {postApplicants.map((app) => (
                              <div
                                key={app.id}
                                className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-rose-500/15 bg-[#12080E] px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <VerifiedName
                                    userId={app.crewId}
                                    name={app.crewName}
                                    className="font-bold text-white"
                                  />
                                  <span className="ml-1.5 text-[10px] text-rose-300">
                                    ★ {app.crewRatingAvg.toFixed(1)}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setInspectingBooking(app)}
                                    className="rounded-md border border-rose-400/40 bg-black/50 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-950"
                                  >
                                    {t.viewApplicantProfile}
                                  </button>

                                  {currentUser?.role === 'hirer' && app.status === 'pending_hirer' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleHirerConfirmApplicant(app)}
                                        className="ruby-neon-btn rounded-md px-2 py-1 text-[10px] font-extrabold text-white"
                                      >
                                        {t.confirmApplicant}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleHirerCancelApplicant(app)}
                                        className="rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 text-[10px] font-bold text-neutral-300 hover:text-white"
                                      >
                                        {t.cancelApplicant}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-rose-500/20 pt-2.5">
                          <div className="min-w-0 text-[11px] text-neutral-400">
                            <p className="truncate font-semibold text-rose-100">
                              <VerifiedName userId={post.authorId} name={post.authorName} />
                            </p>
                            <p className="truncate">
                              {formatDateRange(post.startDate, post.endDate)} • {post.location}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleAdminDeletePost(post.id, post.title)}
                                className="rounded-xl border border-rose-400/60 bg-rose-950/80 px-2.5 py-2 text-[11px] font-extrabold text-rose-200 hover:bg-rose-900"
                              >
                                {t.deletePost}
                              </button>
                            )}

                            {!post.isClosed && (
                              <button
                                type="button"
                                onClick={() => handleAcceptJob(post)}
                                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold text-white ${
                                  myApplied ? 'bg-rose-950/80 border border-rose-400/50' : 'ruby-neon-btn'
                                }`}
                              >
                                {myApplied ? t.acceptedBadge : t.acceptJob}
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
                    {(['sound_en', 'lighting', 'sound_cue', 'av_cue'] as const).map((catKey) => (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setNewPostCategory(catKey)}
                        className={`rounded-xl border py-1.5 text-xs font-bold ${
                          newPostCategory === catKey
                            ? 'ruby-neon-btn border-rose-300 text-white'
                            : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                        }`}
                      >
                        {getCategoryLabel(catKey)}
                      </button>
                    ))}
                  </div>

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
                      <span className="rounded-md bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        {getCategoryLabel(booking.category)}
                      </span>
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
                        {booking.status === 'pending_hirer' && t.statusPendingHirer}
                        {booking.status === 'confirmed' && t.statusConfirmed}
                        {booking.status === 'pending_hirer_completion' && t.statusPendingCompletion}
                        {booking.status === 'completed' && t.statusCompleted}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-white">{booking.jobTitle}</h3>
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                      <VerifiedName
                        userId={booking.hirerId}
                        name={booking.hirerName}
                        className="text-rose-100"
                      />
                      <span>•</span>
                      <VerifiedName
                        userId={booking.crewId}
                        name={booking.crewName}
                        className="text-rose-100"
                      />
                    </p>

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
                      {booking.status === 'pending_hirer' && currentUser?.role === 'hirer' && (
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

                      {booking.status === 'pending_hirer_completion' && currentUser?.role === 'hirer' && (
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
                        <span className="rounded border border-rose-500/30 bg-[#0A0609] px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          {getCategoryLabel(currentUser.category)}
                        </span>
                        <h2 className="mt-1.5 text-base font-extrabold text-white">
                          <VerifiedName userId={currentUser.id} name={currentUser.name} />
                        </h2>
                        <p className="text-[11px] text-neutral-400">{currentUser.bio}</p>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="rounded-xl border border-rose-500/30 bg-[#0A0609] px-2.5 py-1.5 text-[11px] font-bold text-rose-200"
                      >
                        {t.logout}
                      </button>
                    </div>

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
                  </div>

                  <div className="ruby-sheen-card space-y-2.5 rounded-2xl border border-rose-500/35 p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-rose-400">
                        {t.notificationsTitle} ({notifications.length})
                      </h3>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-bold text-rose-200 hover:text-white"
                      >
                        {t.markAllRead}
                      </button>
                    </div>

                    <div className="space-y-2">
                      {notifications.map((notif) => (
                        <div
                          key={notif.id}
                          className={`rounded-xl border p-3 ${
                            notif.isRead
                              ? 'border-rose-500/20 bg-[#0A0609]'
                              : 'border-rose-400/50 bg-rose-950/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-white">{notif.title}</p>
                            <span className="text-[10px] text-neutral-400">{notif.createdAt}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-neutral-300">{notif.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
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
                          {usersList.map((u) => (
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
                      {usersList.map((u) => (
                        <div
                          key={u.id}
                          className="ruby-sheen-card space-y-2 rounded-2xl border border-rose-500/30 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <VerifiedName
                                  userId={u.id}
                                  name={u.name}
                                  className="text-xs font-extrabold text-white"
                                />
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                                    u.isBanned
                                      ? 'bg-red-600 text-white'
                                      : 'bg-emerald-500/20 text-emerald-300'
                                  }`}
                                >
                                  {u.isBanned ? t.banned : t.active}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[10px] text-neutral-400">
                                {getCategoryLabel(u.category)} • ★ {u.ratingAvg.toFixed(1)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleBanUser(u.id)}
                              className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-extrabold ${
                                u.isBanned
                                  ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                                  : 'ruby-neon-btn text-white'
                              }`}
                            >
                              {u.isBanned ? t.unbanUser : t.banUser}
                            </button>
                          </div>

                          <div className="flex justify-end border-t border-rose-500/15 pt-2">
                            <button
                              type="button"
                              onClick={() => handleToggleVerifyUser(u.id)}
                              className={`rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition ${
                                u.isVerified
                                  ? 'border border-rose-400/50 bg-rose-950/70 text-rose-200 hover:bg-rose-900'
                                  : 'ruby-neon-btn text-white'
                              }`}
                            >
                              {u.isVerified ? t.revokeVerify : t.grantVerify}
                            </button>
                          </div>
                        </div>
                      ))}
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
                {unreadCount > 0 && (
                  <span className="ml-1 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                    {unreadCount}
                  </span>
                )}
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

      {inspectingBooking && (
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
                  ★ {inspectingBooking.crewRatingAvg.toFixed(1)} / 5.0
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingBooking(null)}
                className="rounded-lg border border-rose-500/30 bg-[#0A0609] px-2 py-1 text-xs text-neutral-400"
              >
                {t.close}
              </button>
            </div>

            <p className="rounded-xl border border-rose-500/20 bg-[#0A0609] p-3 text-xs text-neutral-200">
              {inspectingBooking.crewBio}
            </p>

            {currentUser?.role === 'hirer' && inspectingBooking.status === 'pending_hirer' && (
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
                  setAwaitingEmailVerification(false);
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
                  setAwaitingEmailVerification(false);
                }}
                className={`rounded-lg py-1.5 text-[11px] font-bold ${
                  authMode === 'login' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                }`}
              >
                {t.tabLogin}
              </button>
            </div>

            {awaitingEmailVerification ? (
              <div className="space-y-3 rounded-xl border border-rose-400/40 bg-[#0A0609] p-3.5 text-center">
                <p className="text-xs font-bold text-rose-300">
                  {lang === 'th'
                    ? 'ส่งลิงก์ยืนยันการลงทะเบียนทางอีเมลแล้ว'
                    : 'Verification link sent to your email'}
                </p>
                <p className="text-[11px] text-neutral-300">{authEmail}</p>
                <p className="text-[11px] text-neutral-400">
                  {lang === 'th'
                    ? 'กรุณากดลิงก์ในอีเมลเพื่อยืนยันการลงทะเบียนก่อนจึงจะผ่านเข้าสู่ระบบได้'
                    : 'Click the verification link in your email to complete registration.'}
                </p>
                <button
                  type="button"
                  onClick={handleConfirmEmailLinkDone}
                  className="ruby-neon-btn w-full rounded-xl py-2 text-xs font-extrabold text-white"
                >
                  {t.verifyEmailBtn}
                </button>
              </div>
            ) : authMode === 'register' ? (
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

            {!awaitingEmailVerification && (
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
            )}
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
    </div>
  );
}