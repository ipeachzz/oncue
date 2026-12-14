'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryFilter, CATEGORIES, type CategoryKey, type CrewCategoryKey } from '@/components/CategoryFilter';
import { CompleteJobModal } from '@/components/CompleteJobModal';
import { supabase } from '@/lib/supabase';

type Lang = 'th' | 'en';
type UserRole = 'hirer' | 'crew' | 'admin';
type PostType = 'hire' | 'seek';
type BookingStatus = 'pending_hirer' | 'confirmed' | 'completed';
type ActiveTab = 'feed' | 'post' | 'jobs' | 'account' | 'admin';
type AdminSubCategory = 'posts' | 'chats' | 'users';

interface UserAccount {
  id: string;
  name: string;
  username?: string;
  role: UserRole;
  category: CrewCategoryKey;
  bio: string;
  isBanned: boolean;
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
  eventDate: string;
  location: string;
  budget: string;
  details: string;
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
  status: BookingStatus;
  ratingScore: number | null;
  reviewText: string;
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

const UI_COPY = {
  th: {
    registerOrLogin: 'สมัคร / เข้าสู่ระบบ',
    guestMode: 'โหมดผู้เยี่ยมชม',
    hirer: 'ผู้จ้าง',
    crew: 'ทีมงาน',
    adminBadge: 'ADMIN',
    heroTitle: 'จองคิวโปรดักชัน & หางานทีมงานสายโชว์',
    heroLoggedIn: 'ยินดีต้อนรับ',
    heroGuest: 'ยังไม่ได้ลงทะเบียนหรือล็อกอิน จะกดรับงาน โพสต์หางาน หรือโพสต์จ้างงานไม่ได้',
    postHire: '+ โพสต์จ้างงาน',
    postSeek: '+ โพสต์หางาน',
    categoryLabel: 'หมวดหมู่สายงาน',
    allPosts: 'ทั้งหมด',
    hireFilter: 'จ้างงาน',
    seekFilter: 'หางาน',
    hireTag: 'จ้างงาน / หาคน',
    seekTag: 'หางาน',
    acceptJob: 'กดรับงาน',
    deletePost: 'ลบโพสต์',
    emptyPosts: 'ยังไม่มีรายการในหมวดหมู่ที่เลือก',
    navHome: 'หน้าหลัก',
    navPost: 'โพสต์',
    navJobs: 'คิว',
    navAccount: 'แอ็กเคานต์',
    navAdmin: 'แอดมิน',
    needAuthTitle: 'ต้องลงทะเบียนหรือล็อกอินก่อน',
    needAuthDesc: 'ผู้ที่ไม่ได้ลงทะเบียนและไม่ได้ล็อกอินจะไม่สามารถกดรับงาน โพสต์หางาน หรือโพสต์จ้างงานได้',
    createPostTitle: 'สร้างโพสต์ใหม่',
    postTypeHire: 'โพสต์จ้างงาน / หาคน',
    postTypeSeek: 'โพสต์หางาน',
    postTitlePlaceholder: 'หัวข้อโพสต์ *',
    budgetPlaceholder: 'เรตค่าตัว / งบ',
    locationPlaceholder: 'สถานที่ / จังหวัด',
    detailsPlaceholder: 'รายละเอียดเพิ่มเติม',
    submitPost: 'ยืนยันลงโพสต์',
    jobsTitle: 'รับงาน • ยืนยันการจ้างงาน • จบงาน',
    jobsSubtitle: 'กดรับงาน → อีกฝ่ายกดยืนยัน → กดจบงาน (บังคับดาว 0.0 - 5.0 + รีวิวเลือกพิมพ์ได้)',
    emptyJobs: 'ยังไม่มีรายการคิวงาน กดรับงานจากหน้าฟีดได้เลยครับ',
    statusPending: 'รอยืนยันการจ้างงาน',
    statusConfirmed: 'ยืนยันการจ้างงานแล้ว',
    statusCompleted: 'จบงานแล้ว',
    confirmBooking: 'ยืนยันการจ้างงาน',
    completeJob: 'จบงาน (ให้ดาว + รีวิว)',
    ratingGiven: 'เรทดาวที่ให้',
    reviewLabel: 'รีวิว',
    noReview: '(ไม่ได้พิมพ์รีวิว)',
    accountTitle: 'แอ็กเคานต์ส่วนตัว',
    accountGuestDesc: 'ลงทะเบียนหรือเข้าสู่ระบบเพื่อดูโปรไฟล์ เรทดาวเฉลี่ย และแจ้งเตือนทั้งหมด',
    logout: 'ออก',
    avgRating: 'เรทดาวเฉลี่ย',
    completedCount: 'จบงานแล้ว',
    timesUnit: 'ครั้ง',
    notificationsTitle: 'แจ้งเตือนทั้งหมด',
    markAllRead: 'อ่านแล้วทั้งหมด',
    adminPanelTitle: 'แผงควบคุมแอดมิน OnCue',
    exitAdmin: 'ออกจากแอดมิน',
    adminTabPosts: 'โพสต์ทั้งหมด',
    adminTabChats: 'แชททั้งหมด',
    adminTabUsers: 'รายชื่อ User',
    selectChatUser: 'เลือกแชทของ User ที่ต้องการดูและตอบกลับ',
    emptyChat: 'ยังไม่มีข้อความในห้องแชทนี้ พิมพ์ตอบกลับด้านล่างได้เลยครับ',
    replyPlaceholder: 'พิมพ์ข้อความตอบแชทในนามแอดมิน...',
    sendReply: 'ตอบแชท',
    banned: 'ถูกแบน',
    active: 'ปกติ',
    banUser: 'แบน user',
    unbanUser: 'ปลดแบน',
    modalRegister: 'ลงทะเบียนใช้งาน OnCue',
    modalLogin: 'เข้าสู่ระบบ OnCue',
    modalAdmin: 'เข้าสู่ระบบแอดมิน OnCue',
    tabRegister: 'ลงทะเบียน',
    tabLogin: 'เข้าสู่ระบบ',
    tabAdmin: 'แอดมิน',
    userTypeLabel: 'ประเภทผู้ใช้งาน *',
    nameLabel: 'ชื่อผู้ใช้งาน / ชื่อทีมหรือบริษัท *',
    mainCatLabel: 'สายงานหลัก',
    bioLabel: 'แนะนำตัวสั้นๆ',
    cancel: 'ยกเลิก',
    confirmRegister: 'ยืนยันลงทะเบียน',
    confirmLogin: 'เข้าสู่ระบบ',
    confirmAdmin: 'เข้าสู่ระบบแอดมิน',
    close: 'ปิด',
  },
  en: {
    registerOrLogin: 'Sign Up / Login',
    guestMode: 'Guest Mode',
    hirer: 'Hirer',
    crew: 'Crew',
    adminBadge: 'ADMIN',
    heroTitle: 'Book Production Crews & Find Show Gigs',
    heroLoggedIn: 'Welcome',
    heroGuest: 'Sign up or log in first to accept jobs, post gigs, or post job requests.',
    postHire: '+ Post Hire',
    postSeek: '+ Post Gig',
    categoryLabel: 'Categories',
    allPosts: 'All',
    hireFilter: 'Hire',
    seekFilter: 'Gig',
    hireTag: 'Hiring',
    seekTag: 'Available',
    acceptJob: 'Accept Job',
    deletePost: 'Delete',
    emptyPosts: 'No posts found in this category.',
    navHome: 'Home',
    navPost: 'Post',
    navJobs: 'Bookings',
    navAccount: 'Account',
    navAdmin: 'Admin',
    needAuthTitle: 'Sign Up or Log In Required',
    needAuthDesc: 'Unregistered or logged-out visitors cannot accept jobs or create posts.',
    createPostTitle: 'Create New Post',
    postTypeHire: 'Post Hiring',
    postTypeSeek: 'Post Availability',
    postTitlePlaceholder: 'Post title *',
    budgetPlaceholder: 'Rate / Budget',
    locationPlaceholder: 'Location / Province',
    detailsPlaceholder: 'Additional details',
    submitPost: 'Publish Post',
    jobsTitle: 'Accept • Confirm Booking • Complete Job',
    jobsSubtitle: 'Accept job → Counterparty confirms → Complete job (0.0 - 5.0 star required + optional review)',
    emptyJobs: 'No bookings yet. Tap Accept Job on the feed to start.',
    statusPending: 'Pending Confirmation',
    statusConfirmed: 'Booking Confirmed',
    statusCompleted: 'Completed',
    confirmBooking: 'Confirm Booking',
    completeJob: 'Complete (Star + Review)',
    ratingGiven: 'Rating Given',
    reviewLabel: 'Review',
    noReview: '(No written review)',
    accountTitle: 'Personal Account',
    accountGuestDesc: 'Sign up or log in to view your profile, average rating, and all notifications.',
    logout: 'Logout',
    avgRating: 'Average Rating',
    completedCount: 'Completed Jobs',
    timesUnit: 'jobs',
    notificationsTitle: 'All Notifications',
    markAllRead: 'Mark all read',
    adminPanelTitle: 'OnCue Admin Console',
    exitAdmin: 'Exit Admin',
    adminTabPosts: 'All Posts',
    adminTabChats: 'All Chats',
    adminTabUsers: 'Users',
    selectChatUser: 'Select a user thread to inspect and reply',
    emptyChat: 'No messages in this thread yet. Send a reply below.',
    replyPlaceholder: 'Type a reply as admin...',
    sendReply: 'Reply',
    banned: 'Banned',
    active: 'Active',
    banUser: 'Ban user',
    unbanUser: 'Unban',
    modalRegister: 'Register for OnCue',
    modalLogin: 'Log In to OnCue',
    modalAdmin: 'OnCue Admin Login',
    tabRegister: 'Register',
    tabLogin: 'Login',
    tabAdmin: 'Admin',
    userTypeLabel: 'Account Type *',
    nameLabel: 'Display Name / Crew or Company *',
    mainCatLabel: 'Primary Role',
    bioLabel: 'Short Bio',
    cancel: 'Cancel',
    confirmRegister: 'Register',
    confirmLogin: 'Log In',
    confirmAdmin: 'Admin Login',
    close: 'Close',
  },
} as const;

const INITIAL_USERS: UserAccount[] = [
  {
    id: 'user-studio-stage',
    name: 'Studio Stage TH',
    username: 'studiostage',
    role: 'hirer',
    category: 'sound_en',
    bio: 'ผู้จ้างงานระบบเสียงและโปรดักชันคอนเสิร์ต',
    isBanned: false,
    completedJobs: 4,
    ratingSum: 19.0,
    ratingAvg: 4.8,
  },
  {
    id: 'user-peach-cue',
    name: 'พีช ซาวด์คิว',
    username: 'peachcue',
    role: 'crew',
    category: 'sound_cue',
    bio: 'ทีมงาน Sound Cue ปล่อยคิวเพลงและซาวด์หน้างาน',
    isBanned: false,
    completedJobs: 6,
    ratingSum: 29.0,
    ratingAvg: 4.8,
  },
  {
    id: 'user-lightlab',
    name: 'LightLab Production',
    username: 'lightlab',
    role: 'hirer',
    category: 'lighting',
    bio: 'ผู้จ้างงาน Lighting Operator และทีมไฟโชว์',
    isBanned: false,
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
    title: 'หาคนคุม Sound EN งานคอนเสิร์ตกลางแจ้ง',
    eventDate: '2026-12-20',
    location: 'นนทบุรี',
    budget: '4,500 บาท / คิว',
    details: 'เช็กซาวด์บ่ายสอง เล่นจริงค่ำ คล่องมิกซ์ดิจิทัลและแก้ปัญหาหน้างานไว',
  },
  {
    id: 'post-2',
    authorId: 'user-lightlab',
    authorName: 'LightLab Production',
    authorRole: 'hirer',
    postType: 'hire',
    category: 'lighting',
    title: 'หาคน Lighting Operator งานเปิดตัวสินค้า & โชว์แสงสี',
    eventDate: '2026-12-22',
    location: 'กรุงเทพฯ',
    budget: '4,000 บาท / คิว',
    details: 'โปรแกรมคิวไฟล่วงหน้า 1 วัน คุมหน้างานวันจริงเต็มวัน',
  },
  {
    id: 'post-3',
    authorId: 'user-peach-cue',
    authorName: 'พีช ซาวด์คิว',
    authorRole: 'crew',
    postType: 'seek',
    category: 'sound_cue',
    title: 'โพสต์หางาน Sound Cue ปล่อยคิวเพลง/ซาวด์เอฟเฟกต์',
    eventDate: '2026-12-25',
    location: 'กทม. - ปริมณฑล',
    budget: '3,500 บาท / คิว',
    details: 'พร้อมซ้อมคิวล่วงหน้า ปล่อยคิวแม่นยำตามไทม์ไลน์',
  },
  {
    id: 'post-4',
    authorId: 'user-studio-stage',
    authorName: 'Studio Stage TH',
    authorRole: 'hirer',
    postType: 'hire',
    category: 'av_cue',
    title: 'หาคน AV Cue คุมสวิตช์ภาพ จอ LED และวิดีโอคิว',
    eventDate: '2026-12-27',
    location: 'กรุงเทพฯ',
    budget: '4,200 บาท / คิว',
    details: 'ทำงานร่วมกับ Stage Manager ปล่อยคิวภาพและกราฟิกตรงจังหวะ',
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
    title: 'ยินดีต้อนรับสู่ OnCue โฉมใหม่',
    detail: 'การแจ้งเตือนทั้งหมดรวมอยู่ในหน้าแอ็กเคานต์ส่วนตัวแล้ว',
    createdAt: 'วันนี้',
    isRead: false,
  },
];

function getCategoryLabel(key: CrewCategoryKey): string {
  const found = CATEGORIES.find((c) => c.key === key);
  return found ? found.label : key;
}

export default function OnCueHomePage() {
  const [lang, setLang] = useState<Lang>('th');
  const t = UI_COPY[lang];

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<'all' | PostType>('all');

  const [usersList, setUsersList] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login' | 'admin'>('register');
  const [authRole, setAuthRole] = useState<'hirer' | 'crew'>('crew');
  const [authCategory, setAuthCategory] = useState<CrewCategoryKey>('sound_en');
  const [authName, setAuthName] = useState('');
  const [authBio, setAuthBio] = useState('');
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [pendingActionMessage, setPendingActionMessage] = useState('');

  const [posts, setPosts] = useState<JobPost[]>(INITIAL_POSTS);
  const [bookings, setBookings] = useState<JobBooking[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>(INITIAL_CHATS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [toastMsg, setToastMsg] = useState('');

  const [adminCategory, setAdminCategory] = useState<AdminSubCategory>('posts');
  const [selectedChatUserId, setSelectedChatUserId] = useState<string>(INITIAL_USERS[0].id);
  const [adminReplyText, setAdminReplyText] = useState('');

  const [newPostType, setNewPostType] = useState<PostType>('hire');
  const [newPostCategory, setNewPostCategory] = useState<CrewCategoryKey>('sound_en');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostDate, setNewPostDate] = useState('');
  const [newPostLocation, setNewPostLocation] = useState('');
  const [newPostBudget, setNewPostBudget] = useState('');
  const [newPostDetails, setNewPostDetails] = useState('');

  const [completingBooking, setCompletingBooking] = useState<JobBooking | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const pushNotification = useCallback((title: string, detail: string) => {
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
  }, [lang]);

  useEffect(() => {
    let mounted = true;
    async function loadInitialData() {
      if (!supabase) return;
      const { data: dbPosts } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (mounted && dbPosts && dbPosts.length > 0) {
        const mapped: JobPost[] = dbPosts.map((row: Record<string, unknown>) => ({
          id: String(row.id ?? ''),
          authorId: String(row.author_id ?? 'user'),
          authorName: String(row.author_name ?? 'สมาชิก OnCue'),
          authorRole:
            row.author_role === 'crew' ? 'crew' : row.author_role === 'admin' ? 'admin' : 'hirer',
          postType: row.post_type === 'seek' ? 'seek' : 'hire',
          category: (['sound_en', 'lighting', 'sound_cue', 'av_cue'].includes(String(row.category))
            ? String(row.category)
            : 'sound_en') as CrewCategoryKey,
          title: String(row.title ?? 'รายการงาน'),
          eventDate: String(row.event_date ?? '-'),
          location: String(row.location ?? '-'),
          budget: String(row.budget ?? '-'),
          details: String(row.details ?? ''),
        }));
        setPosts(mapped);
      }
    }
    void loadInitialData();
    return () => {
      mounted = false;
    };
  }, []);

  const openAuthModal = (mode: 'register' | 'login' | 'admin', message = '') => {
    setAuthMode(mode);
    setAuthError('');
    setPendingActionMessage(message);
    setAuthModalOpen(true);
  };

  const requireAuth = (actionLabel: string): boolean => {
    if (!currentUser) {
      openAuthModal(
        'register',
        lang === 'th'
          ? `ต้องลงทะเบียนหรือเข้าสู่ระบบก่อนจึงจะ "${actionLabel}" ได้ครับ`
          : `Please sign up or log in before you can "${actionLabel}".`
      );
      return false;
    }
    if (currentUser.isBanned && currentUser.role !== 'admin') {
      showToast(
        lang === 'th'
          ? 'บัญชีของคุณถูกแบนโดยแอดมิน ไม่สามารถทำรายการได้ครับ'
          : 'Your account has been banned by admin.'
      );
      return false;
    }
    return true;
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (authMode === 'admin') {
      if (
        adminUsernameInput.trim() === ADMIN_CREDENTIALS.username &&
        adminPasswordInput === ADMIN_CREDENTIALS.password
      ) {
        const adminAccount: UserAccount = {
          id: 'admin-01',
          name: 'Admin01',
          username: 'admin01',
          role: 'admin',
          category: 'sound_en',
          bio: 'OnCue Administrator',
          isBanned: false,
          completedJobs: 0,
          ratingSum: 0,
          ratingAvg: 5.0,
        };
        setCurrentUser(adminAccount);
        setAdminUsernameInput('');
        setAdminPasswordInput('');
        setAuthError('');
        setPendingActionMessage('');
        setAuthModalOpen(false);
        setActiveTab('admin');
        showToast(lang === 'th' ? 'เข้าสู่ระบบแอดมิน (admin01) สำเร็จแล้ว' : 'Logged in as admin01');
        return;
      } else {
        setAuthError(
          lang === 'th'
            ? 'รหัสแอดมินไม่ถูกต้อง (user: admin01 / pass: admin01)'
            : 'Invalid admin credentials (user: admin01 / pass: admin01)'
        );
        return;
      }
    }

    const cleanName = authName.trim();
    if (!cleanName) {
      setAuthError(
        lang === 'th'
          ? 'กรุณากรอกชื่อผู้ใช้งานหรือชื่อทีมงาน/บริษัท'
          : 'Please enter your name, crew name, or company.'
      );
      return;
    }

    const existingUser = usersList.find(
      (u) => u.name.toLowerCase() === cleanName.toLowerCase() && u.role === authRole
    );

    if (existingUser?.isBanned) {
      setAuthError(
        lang === 'th'
          ? 'บัญชีนี้ถูกแบนโดยแอดมินแล้ว ไม่สามารถเข้าใช้งานได้'
          : 'This account is banned by admin.'
      );
      return;
    }

    const activeAccount: UserAccount = existingUser ?? {
      id: `user-${Date.now()}-${authRole}`,
      name: cleanName,
      username: cleanName.toLowerCase().replace(/\s+/g, '_'),
      role: authRole,
      category: authCategory,
      bio:
        authBio.trim() ||
        (authRole === 'hirer'
          ? lang === 'th'
            ? 'ผู้จ้างงานสายโปรดักชัน / อีเวนต์'
            : 'Production & Event Hirer'
          : lang === 'th'
          ? 'ทีมงานเทคนิคสายโปรดักชัน / อีเวนต์'
          : 'Production Technical Crew'),
      isBanned: false,
      completedJobs: 0,
      ratingSum: 0,
      ratingAvg: 0.0,
    };

    if (!existingUser) {
      setUsersList((prev) => [activeAccount, ...prev]);
    }

    setCurrentUser(activeAccount);
    setAuthModalOpen(false);
    setPendingActionMessage('');
    setAuthError('');
    showToast(
      lang === 'th'
        ? authMode === 'register'
          ? `ลงทะเบียนสำเร็จในฐานะ "${authRole === 'hirer' ? 'ผู้จ้าง' : 'ทีมงาน'}"`
          : `เข้าสู่ระบบสำเร็จ (${activeAccount.name})`
        : `Signed in as ${activeAccount.name}`
    );

    if (supabase) {
      void supabase.from('profiles').upsert({
        id: activeAccount.id,
        full_name: activeAccount.name,
        role: activeAccount.role,
        category: activeAccount.category,
        bio: activeAccount.bio,
      });
    }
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
      showToast(lang === 'th' ? 'กรุณากรอกหัวข้อโพสต์ก่อนครับ' : 'Please enter a post title.');
      return;
    }

    const created: JobPost = {
      id: `post-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      postType: newPostType,
      category: newPostCategory,
      title: newPostTitle.trim(),
      eventDate: newPostDate || (lang === 'th' ? 'ยังไม่ระบุวัน' : 'TBD'),
      location: newPostLocation.trim() || (lang === 'th' ? 'ยังไม่ระบุสถานที่' : 'TBD'),
      budget: newPostBudget.trim() || (lang === 'th' ? 'ตกลงหน้างาน' : 'Negotiable'),
      details: newPostDetails.trim(),
    };

    setPosts((prev) => [created, ...prev]);
    setNewPostTitle('');
    setNewPostDate('');
    setNewPostLocation('');
    setNewPostBudget('');
    setNewPostDetails('');
    setActiveTab('feed');
    showToast(lang === 'th' ? 'เผยแพร่โพสต์เรียบร้อยแล้ว' : 'Post published');
    pushNotification(
      lang === 'th' ? 'มีโพสต์ใหม่ในระบบ' : 'New post published',
      `${currentUser.name}: "${created.title}" (${getCategoryLabel(created.category)})`
    );

    if (supabase) {
      void supabase.from('posts').insert({
        author_id: currentUser.id,
        author_name: currentUser.name,
        author_role: currentUser.role,
        post_type: created.postType,
        category: created.category,
        title: created.title,
        event_date: newPostDate || null,
        location: created.location,
        budget: created.budget,
        details: created.details,
      });
    }
  };

  const handleAdminDeletePost = (postId: string, postTitle: string) => {
    if (!isAdmin) return;
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast(lang === 'th' ? `ลบโพสต์ "${postTitle}" แล้ว` : `Deleted "${postTitle}"`);
    pushNotification(
      lang === 'th' ? 'แอดมินลบโพสต์' : 'Post deleted by admin',
      `"${postTitle}"`
    );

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
    showToast(
      lang === 'th'
        ? `ตอบแชทถึง ${targetUser?.name ?? 'ผู้ใช้'} แล้ว`
        : `Replied to ${targetUser?.name ?? 'user'}`
    );
    pushNotification(
      lang === 'th'
        ? `ข้อความจากแอดมินถึง ${targetUser?.name ?? 'ผู้ใช้'}`
        : `Admin reply to ${targetUser?.name ?? 'user'}`,
      `admin01: "${cleanText}"`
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
              ? 'แอดมินแบนบัญชีผู้ใช้'
              : 'แอดมินปลดแบนบัญชีผู้ใช้'
            : nextBanned
            ? 'User banned'
            : 'User unbanned',
          `${u.name} (${nextBanned ? 'BANNED' : 'ACTIVE'})`
        );
        return { ...u, isBanned: nextBanned };
      })
    );
  };

  const handleAcceptJob = (post: JobPost) => {
    if (!requireAuth(t.acceptJob)) return;
    if (!currentUser) return;

    const alreadyBooked = bookings.some(
      (b) => b.postId === post.id && b.crewId === currentUser.id && b.status !== 'completed'
    );
    if (alreadyBooked) {
      showToast(
        lang === 'th'
          ? 'คุณกดรับงานนี้ไปแล้ว ดูสถานะได้ที่แท็บคิว'
          : 'You already accepted this job. Check Bookings tab.'
      );
      setActiveTab('jobs');
      return;
    }

    const hirerName = post.authorRole === 'hirer' ? post.authorName : t.hirer;
    const crewName = currentUser.name;

    const booking: JobBooking = {
      id: `booking-${Date.now()}`,
      postId: post.id,
      jobTitle: post.title,
      category: post.category,
      hirerId: post.authorId,
      hirerName,
      crewId: currentUser.id,
      crewName,
      status: 'pending_hirer',
      ratingScore: null,
      reviewText: '',
    };

    setBookings((prev) => [booking, ...prev]);
    setActiveTab('jobs');
    showToast(
      lang === 'th'
        ? 'กดรับงานแล้ว! รออีกฝ่ายกดยืนยันการจ้างงาน'
        : 'Job accepted! Waiting for confirmation.'
    );
    pushNotification(
      lang === 'th' ? 'กดรับงานแล้ว • รอยืนยันการจ้างงาน' : 'Job accepted • Pending confirmation',
      `${crewName} → "${post.title}"`
    );
  };

  const handleConfirmBooking = (bookingId: string) => {
    if (!requireAuth(t.confirmBooking)) return;
    let targetBooking: JobBooking | undefined;

    setBookings((prev) =>
      prev.map((item) => {
        if (item.id === bookingId) {
          targetBooking = { ...item, status: 'confirmed' };
          return targetBooking;
        }
        return item;
      })
    );

    if (targetBooking) {
      showToast(lang === 'th' ? 'ยืนยันการจ้างงานเรียบร้อยแล้ว' : 'Booking confirmed');
      pushNotification(
        lang === 'th' ? 'ยืนยันการจ้างงานแล้ว' : 'Booking confirmed',
        `"${targetBooking.jobTitle}"`
      );
    }
  };

  const handleCompleteJobSubmit = async (payload: { rating: number; review: string }) => {
    if (!completingBooking) return;
    const finished = completingBooking;

    setBookings((prev) =>
      prev.map((item) =>
        item.id === finished.id
          ? {
              ...item,
              status: 'completed',
              ratingScore: payload.rating,
              reviewText: payload.review,
            }
          : item
      )
    );

    setCurrentUser((prev) => {
      if (!prev) return prev;
      const nextCount = prev.completedJobs + 1;
      const nextSum = prev.ratingSum + payload.rating;
      const nextAvg = Number((nextSum / nextCount).toFixed(1));
      return {
        ...prev,
        completedJobs: nextCount,
        ratingSum: nextSum,
        ratingAvg: nextAvg,
      };
    });

    showToast(
      lang === 'th'
        ? `จบงานเรียบร้อย! ให้เรท ★ ${payload.rating.toFixed(1)}`
        : `Job completed! Rated ★ ${payload.rating.toFixed(1)}`
    );

    pushNotification(
      lang === 'th'
        ? `จบงานแล้ว • เรท ★ ${payload.rating.toFixed(1)}`
        : `Completed • Rated ★ ${payload.rating.toFixed(1)}`,
      `"${finished.jobTitle}"${payload.review ? ` • "${payload.review}"` : ''}`
    );

    setCompletingBooking(null);
  };

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchCategory = selectedCategory === 'all' || post.category === selectedCategory;
      const matchType = postTypeFilter === 'all' || post.postType === postTypeFilter;
      return matchCategory && matchType;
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

  return (
    <div className="min-h-screen w-full bg-[#060508] text-white sm:py-4">
      <div className="ruby-neon-shell relative mx-auto flex min-h-screen w-full max-w-[430px] flex-col overflow-x-hidden pb-28 sm:min-h-[calc(100vh-2rem)] sm:rounded-[32px] sm:border sm:border-rose-500/30">
        {/* แถบด้านบน: ไม่มีปุ่มแอดมินด้านบน + มีปุ่มเปลี่ยนภาษา ไทย / อังกฤษ */}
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
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-tight text-white">OnCue</span>
                  <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                    RUBY
                  </span>
                </div>
                <p className="text-[10px] text-rose-100/60">Sound EN • Lighting • Sound Cue • AV Cue</p>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              {/* ปุ่มเปลี่ยนภาษา ไทย / อังกฤษ */}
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
                  <span className="ruby-neon-btn rounded px-1.5 py-0.5 text-[10px] font-black text-white">
                    {currentUser.role === 'admin'
                      ? t.adminBadge
                      : currentUser.role === 'hirer'
                      ? t.hirer
                      : t.crew}
                  </span>
                  <span className="max-w-[68px] truncate">{currentUser.name}</span>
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
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-bold text-rose-200">
                    OnCue • AV &amp; Event
                  </span>
                  <span className="text-[10px] font-semibold text-rose-100/80">
                    {currentUser
                      ? currentUser.role === 'admin'
                        ? t.adminBadge
                        : currentUser.role === 'hirer'
                        ? t.hirer
                        : t.crew
                      : t.guestMode}
                  </span>
                </div>

                <h1 className="mt-2 text-base font-extrabold leading-snug text-white">{t.heroTitle}</h1>
                <p className="mt-1 text-[11px] leading-relaxed text-rose-100/80">
                  {currentUser ? `${t.heroLoggedIn} ${currentUser.name}` : t.heroGuest}
                </p>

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
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-extrabold text-rose-300">{t.categoryLabel}</span>
                  <div className="flex rounded-lg border border-rose-500/25 bg-[#080508] p-0.5 text-[10px]">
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
                  filteredPosts.map((post) => (
                    <article
                      key={post.id}
                      className="ruby-sheen-card rounded-2xl border border-rose-500/30 p-3.5 transition hover:border-rose-400/65"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                              post.postType === 'hire'
                                ? 'ruby-neon-btn text-white'
                                : 'border border-rose-400/50 bg-rose-950/50 text-rose-200'
                            }`}
                          >
                            {post.postType === 'hire' ? t.hireTag : t.seekTag}
                          </span>
                          <span className="rounded-md border border-rose-500/30 bg-[#0A0609] px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            {getCategoryLabel(post.category)}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-rose-300">{post.budget}</span>
                      </div>

                      <h2 className="mt-2 text-sm font-extrabold text-white">{post.title}</h2>
                      {post.details && (
                        <p className="mt-1 text-xs leading-relaxed text-neutral-300">{post.details}</p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-rose-500/20 pt-2.5">
                        <div className="min-w-0 text-[11px] text-neutral-400">
                          <p className="truncate font-semibold text-rose-100">
                            {post.authorName} ({post.authorRole === 'hirer' ? t.hirer : t.crew})
                          </p>
                          <p className="truncate">
                            {post.eventDate} • {post.location}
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
                          <button
                            type="button"
                            onClick={() => handleAcceptJob(post)}
                            className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                          >
                            {t.acceptJob}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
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
                      {currentUser.name} (
                      {currentUser.role === 'admin'
                        ? t.adminBadge
                        : currentUser.role === 'hirer'
                        ? t.hirer
                        : t.crew}
                      )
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
                    <input
                      type="date"
                      value={newPostDate}
                      onChange={(e) => setNewPostDate(e.target.value)}
                      className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newPostBudget}
                      onChange={(e) => setNewPostBudget(e.target.value)}
                      placeholder={t.budgetPlaceholder}
                      className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>

                  <input
                    type="text"
                    value={newPostLocation}
                    onChange={(e) => setNewPostLocation(e.target.value)}
                    placeholder={t.locationPlaceholder}
                    className="w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />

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
                            : booking.status === 'confirmed'
                            ? 'ruby-neon-btn text-white'
                            : 'bg-rose-950/80 text-rose-200'
                        }`}
                      >
                        {booking.status === 'pending_hirer' && t.statusPending}
                        {booking.status === 'confirmed' && t.statusConfirmed}
                        {booking.status === 'completed' && t.statusCompleted}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-white">{booking.jobTitle}</h3>
                    <p className="text-[11px] text-neutral-400">
                      {t.hirer}: <span className="text-rose-100">{booking.hirerName}</span> • {t.crew}:{' '}
                      <span className="text-rose-100">{booking.crewName}</span>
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

                    <div className="flex justify-end gap-2 pt-1">
                      {booking.status === 'pending_hirer' && (
                        <button
                          type="button"
                          onClick={() => handleConfirmBooking(booking.id)}
                          className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.confirmBooking}
                        </button>
                      )}
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setCompletingBooking(booking)}
                          className="ruby-neon-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                        >
                          {t.completeJob}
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
                        <div className="flex items-center gap-1.5">
                          <span className="ruby-neon-btn rounded px-2 py-0.5 text-[10px] font-black text-white">
                            {currentUser.role === 'admin'
                              ? t.adminBadge
                              : currentUser.role === 'hirer'
                              ? t.hirer
                              : t.crew}
                          </span>
                          <span className="rounded border border-rose-500/30 bg-[#0A0609] px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            {getCategoryLabel(currentUser.category)}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-base font-extrabold text-white">{currentUser.name}</h2>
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
                  <p className="text-xs text-neutral-300">user: admin01 / pass: admin01</p>
                  <button
                    type="button"
                    onClick={() => openAuthModal('admin')}
                    className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white"
                  >
                    {t.confirmAdmin}
                  </button>
                </div>
              ) : (
                <>
                  <div className="ruby-sheen-banner rounded-2xl border border-rose-400/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="rounded-md bg-black/50 px-2 py-0.5 text-[10px] font-black text-rose-200">
                          ADMIN01
                        </span>
                        <h2 className="mt-1 text-base font-extrabold text-white">{t.adminPanelTitle}</h2>
                      </div>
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
                                  {post.postType === 'hire' ? t.hireTag : t.seekTag}
                                </span>
                                <span className="text-[10px] font-bold text-rose-300">
                                  {getCategoryLabel(post.category)}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-xs font-extrabold text-white">{post.title}</p>
                              <p className="text-[10px] text-neutral-400">
                                {post.authorName} • {post.budget}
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
                              {u.name} ({u.role === 'hirer' ? t.hirer : t.crew})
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
                                <span className="font-extrabold text-rose-300">{msg.senderName}</span>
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
                          className="ruby-sheen-card flex items-center justify-between gap-2 rounded-2xl border border-rose-500/30 p-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-white">{u.name}</span>
                              <span className="rounded bg-rose-950/80 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                {u.role === 'hirer' ? t.hirer : t.crew}
                              </span>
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
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* ข้อความภาษาอังกฤษตัวเล็กด้านล่างสุดสำหรับเปิดทางเข้าแอดมิน */}
          <div className="mt-6 pb-2 text-center">
            <button
              type="button"
              onClick={() => (isAdmin ? setActiveTab('admin') : openAuthModal('admin'))}
              className="text-[11px] lowercase tracking-wider text-neutral-500 transition hover:text-rose-300"
            >
              admin
            </button>
          </div>
        </main>

        {/* แถบนำทางด้านล่าง */}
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
      </div>

      {/* โมดอลลงทะเบียน / เข้าสู่ระบบ / แอดมิน */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleAuthSubmit}
            className="ruby-sheen-card w-full max-w-[400px] space-y-3 rounded-2xl border border-rose-400/50 p-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-rose-400">
                  {authMode === 'admin'
                    ? t.modalAdmin
                    : authMode === 'register'
                    ? t.modalRegister
                    : t.modalLogin}
                </h2>
              </div>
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

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-rose-500/25 bg-[#0A0609] p-1">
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
              <button
                type="button"
                onClick={() => {
                  setAuthMode('admin');
                  setAuthError('');
                }}
                className={`rounded-lg py-1.5 text-[11px] font-bold ${
                  authMode === 'admin' ? 'ruby-neon-btn text-white' : 'text-neutral-400'
                }`}
              >
                {t.tabAdmin}
              </button>
            </div>

            {authMode === 'admin' ? (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-rose-100">Admin User</label>
                  <input
                    type="text"
                    value={adminUsernameInput}
                    onChange={(e) => {
                      setAdminUsernameInput(e.target.value);
                      setAuthError('');
                    }}
                    placeholder="admin01"
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-rose-100">Admin Password</label>
                  <input
                    type="password"
                    value={adminPasswordInput}
                    onChange={(e) => {
                      setAdminPasswordInput(e.target.value);
                      setAuthError('');
                    }}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.userTypeLabel}</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAuthRole('hirer')}
                      className={`rounded-xl border py-2 text-xs font-extrabold ${
                        authRole === 'hirer'
                          ? 'ruby-neon-btn border-rose-300 text-white'
                          : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                      }`}
                    >
                      {t.hirer}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthRole('crew')}
                      className={`rounded-xl border py-2 text-xs font-extrabold ${
                        authRole === 'crew'
                          ? 'ruby-neon-btn border-rose-300 text-white'
                          : 'border-rose-500/25 bg-[#0A0609] text-neutral-300'
                      }`}
                    >
                      {t.crew}
                    </button>
                  </div>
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
                    placeholder={lang === 'th' ? 'เช่น สตูดิโอเอ / พีช ซาวด์' : 'e.g. Studio A / Peach'}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.mainCatLabel}</label>
                  <select
                    value={authCategory}
                    onChange={(e) => setAuthCategory(e.target.value as CrewCategoryKey)}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  >
                    <option value="sound_en">sound en</option>
                    <option value="lighting">lighting</option>
                    <option value="sound_cue">sound cue</option>
                    <option value="av_cue">av cue</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-100">{t.bioLabel}</label>
                  <input
                    type="text"
                    value={authBio}
                    onChange={(e) => setAuthBio(e.target.value)}
                    placeholder={lang === 'th' ? 'ประสบการณ์งานอีเวนต์ / โชว์' : 'Event & live show experience'}
                    className="mt-1 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>
              </>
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
                {authMode === 'admin'
                  ? t.confirmAdmin
                  : authMode === 'register'
                  ? t.confirmRegister
                  : t.confirmLogin}
              </button>
            </div>
          </form>
        </div>
      )}

      <CompleteJobModal
        isOpen={Boolean(completingBooking)}
        jobTitle={completingBooking?.jobTitle ?? ''}
        targetName={
          completingBooking
            ? `${completingBooking.hirerName} / ${completingBooking.crewName}`
            : ''
        }
        onClose={() => setCompletingBooking(null)}
        onSubmit={handleCompleteJobSubmit}
      />
    </div>
  );
}