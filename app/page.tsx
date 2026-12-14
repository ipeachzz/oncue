"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type RoleMode = "hirer" | "crew";
type ActiveTab = "home" | "search" | "crew" | "chat" | "profile";

type JobItem = {
  id: string;
  title: string;
  category: string;
  location: string;
  event_date: string;
  pay_rate: string;
  hirer_name: string;
  notes?: string;
  created_at?: string;
};

type CrewProfile = {
  id: string;
  name: string;
  role_specialty: string;
  area: string;
  day_rate: string;
  gear_or_notes?: string;
  status?: string;
  created_at?: string;
};

type NotificationItem = {
  id: string;
  recipient_role: RoleMode;
  title: string;
  body: string;
  is_read: boolean;
  created_at?: string;
};

type ChatThread = {
  id: string;
  topic: string;
  hirer_name: string;
  crew_name: string;
  updated_at?: string;
};

type ChatMessage = {
  id: string;
  thread_id: string;
  sender_role: RoleMode;
  sender_name: string;
  message_text: string;
  created_at?: string;
};

function formatErr(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: string; code?: string };
    return [e.code, e.message, e.details].filter(Boolean).join(" - ") || JSON.stringify(err);
  }
  return String(err);
}

export default function OnCueHome() {
  const [role, setRole] = useState<RoleMode>("hirer");
  const [tab, setTab] = useState<ActiveTab>("home");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ทั้งหมด");

  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [crew, setCrew] = useState<CrewProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [jobTitle, setJobTitle] = useState("");
  const [jobCategory, setJobCategory] = useState("Sound Engineer");
  const [jobLocation, setJobLocation] = useState("กรุงเทพฯ");
  const [jobDate, setJobDate] = useState("2026-12-20");
  const [jobRate, setJobRate] = useState("3,500 บาท/วัน");
  const [hirerName, setHirerName] = useState("ทีมโปรดักชัน OnCue");
  const [jobNotes, setJobNotes] = useState("");

  const [crewName, setCrewName] = useState("");
  const [crewRole, setCrewRole] = useState("Lighting / MA3");
  const [crewArea, setCrewArea] = useState("กรุงเทพฯ / ปริมณฑล");
  const [crewRate, setCrewRate] = useState("3,000 บาท/วัน");
  const [crewNotes, setCrewNotes] = useState("");

  const [chatInput, setChatInput] = useState("");

  async function loadAllData(preferredThreadId?: string) {
    setLoading(true);
    try {
      const [jobsRes, crewRes, notifRes, threadRes] = await Promise.all([
        supabase.from("jobs").select("*"),
        supabase.from("crew_profiles").select("*"),
        supabase.from("notifications").select("*"),
        supabase.from("chat_threads").select("*"),
      ]);

      if (jobsRes.error) throw jobsRes.error;
      if (crewRes.error) throw crewRes.error;
      if (notifRes.error) throw notifRes.error;
      if (threadRes.error) throw threadRes.error;

      setJobs(jobsRes.data || []);
      setCrew(crewRes.data || []);
      setNotifications(notifRes.data || []);

      const loadedThreads = threadRes.data || [];
      setThreads(loadedThreads);

      const nextThreadId = preferredThreadId || activeThreadId || loadedThreads[0]?.id || "";
      setActiveThreadId(nextThreadId);
      if (nextThreadId) {
        await loadMessages(nextThreadId);
      } else {
        setMessages([]);
      }
      setStatusMsg("");
    } catch (err: unknown) {
      setStatusMsg("โหลดข้อมูลไม่สำเร็จ: " + formatErr(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(threadId: string) {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("thread_id", threadId);

    if (!error) {
      setMessages(data || []);
    }
  }

  useEffect(() => {
    loadAllData();

    const channel = supabase
      .channel("oncue-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_messages" },
        (payload) => {
          const row = payload.new as ChatMessage | undefined;
          if (row?.thread_id) {
            loadMessages(row.thread_id);
          } else if (activeThreadId) {
            loadMessages(activeThreadId);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        async () => {
          const { data } = await supabase.from("notifications").select("*");
          if (data) setNotifications(data);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (activeThreadId) {
      loadMessages(activeThreadId);
    }
  }, [activeThreadId]);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!jobTitle.trim()) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const { error } = await supabase.from("jobs").insert({
        title: jobTitle.trim(),
        category: jobCategory,
        location: jobLocation.trim() || "กรุงเทพฯ",
        event_date: jobDate,
        pay_rate: jobRate.trim() || "ตามตกลง",
        hirer_name: hirerName.trim() || "ผู้จ้างงาน",
        notes: jobNotes.trim(),
      });
      if (error) throw error;

      setJobTitle("");
      setJobNotes("");
      setStatusMsg("โพสต์งานลงฐานข้อมูลแล้ว");
      await loadAllData();
    } catch (err: unknown) {
      setStatusMsg("บันทึกงานไม่สำเร็จ: " + formatErr(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCrew(e: React.FormEvent) {
    e.preventDefault();
    if (!crewName.trim()) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const { error } = await supabase.from("crew_profiles").insert({
        name: crewName.trim(),
        role_specialty: crewRole,
        area: crewArea.trim() || "กรุงเทพฯ",
        day_rate: crewRate.trim() || "ตามตกลง",
        gear_or_notes: crewNotes.trim(),
        status: "พร้อมรับงาน",
      });
      if (error) throw error;

      setCrewName("");
      setCrewNotes("");
      setStatusMsg("ฝากโปรไฟล์ทีมงานลงฐานข้อมูลแล้ว");
      await loadAllData();
    } catch (err: unknown) {
      setStatusMsg("บันทึกโปรไฟล์ไม่สำเร็จ: " + formatErr(err));
    } finally {
      setSaving(false);
    }
  }

  async function openThreadWithNotification(
    topic: string,
    otherName: string,
    recipientRole: RoleMode,
    notifTitle: string,
    notifBody: string
  ) {
    setSaving(true);
    setStatusMsg("");
    try {
      const currentHirer = role === "hirer" ? hirerName || "ผู้จ้างงาน" : otherName;
      const currentCrew = role === "crew" ? crewName || "ทีมงาน OnCue" : otherName;

      const { data: threadData, error: threadErr } = await supabase
        .from("chat_threads")
        .insert({
          topic,
          hirer_name: currentHirer,
          crew_name: currentCrew,
        })
        .select()
        .single();

      if (threadErr) throw threadErr;

      const { error: notifErr } = await supabase.from("notifications").insert({
        recipient_role: recipientRole,
        title: notifTitle,
        body: notifBody,
        is_read: false,
      });

      if (notifErr) throw notifErr;

      await supabase.from("chat_messages").insert({
        thread_id: threadData.id,
        sender_role: role,
        sender_name: role === "hirer" ? currentHirer : currentCrew,
        message_text: notifBody,
      });

      setTab("chat");
      setStatusMsg("สร้างห้องแชทและส่งแจ้งเตือนแล้ว");
      await loadAllData(threadData.id);
    } catch (err: unknown) {
      setStatusMsg("เปิดห้องแชทไม่สำเร็จ: " + formatErr(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkRead(id: string) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);
    if (!error) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim() || !activeThreadId) return;
    setSaving(true);
    try {
      const senderName = role === "hirer" ? hirerName || "ผู้จ้างงาน" : crewName || "ทีมงาน OnCue";
      const { error } = await supabase.from("chat_messages").insert({
        thread_id: activeThreadId,
        sender_role: role,
        sender_name: senderName,
        message_text: chatInput.trim(),
      });
      if (error) throw error;
      setChatInput("");
      await loadMessages(activeThreadId);
    } catch (err: unknown) {
      setStatusMsg("ส่งข้อความไม่สำเร็จ: " + formatErr(err));
    } finally {
      setSaving(false);
    }
  }

  const unreadCount = notifications.filter(
    (n) => !n.is_read && n.recipient_role === role
  ).length;

  const q = searchQuery.trim().toLowerCase();
  const filteredJobs = jobs.filter((j) => {
    const matchCat =
      selectedCategory === "ทั้งหมด" ||
      (j.category || "").toLowerCase().includes(selectedCategory.toLowerCase());
    const matchQ =
      !q ||
      [j.title, j.category, j.location, j.hirer_name, j.pay_rate]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  const filteredCrew = crew.filter((c) => {
    const matchCat =
      selectedCategory === "ทั้งหมด" ||
      (c.role_specialty || "").toLowerCase().includes(selectedCategory.toLowerCase());
    const matchQ =
      !q ||
      [c.name, c.role_specialty, c.area, c.day_rate, c.gear_or_notes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  return (
    <div className="min-h-screen bg-[#090414] text-white pb-24">
      <div className="max-w-md mx-auto min-h-screen bg-gradient-to-b from-[#1a093b] via-[#100626] to-[#090414] border-x border-purple-900/40 shadow-2xl">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[#12062b]/90 border-b border-purple-800/40 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 flex items-center justify-center font-black text-sm shadow-lg shadow-fuchsia-600/30">
              OC
            </div>
            <div>
              <div className="font-extrabold text-base tracking-tight leading-none">
                OnCue
              </div>
              <div className="text-[11px] text-purple-300/80 mt-0.5">
                {loading ? "กำลังซิงค์..." : "DB LIVE • AV & Event Crew"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRole(role === "hirer" ? "crew" : "hirer")}
              className="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-purple-900/70 border border-fuchsia-400/40 text-purple-100"
            >
              {role === "hirer" ? "ผู้จ้าง" : "ทีมงาน"}
            </button>
            <button
              type="button"
              onClick={() => setTab("profile")}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white shadow"
            >
              + ลงประกาศ
            </button>
          </div>
        </header>

        {statusMsg && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-purple-950/90 border border-fuchsia-400/40 text-xs text-purple-100">
            {statusMsg}
          </div>
        )}

        {/* HOME TAB */}
        {tab === "home" && (
          <div className="px-4 py-4 space-y-5">
            {/* Hero Card */}
            <div className="rounded-3xl p-5 bg-gradient-to-br from-[#2c0e63] via-[#1c0942] to-[#12062b] border border-fuchsia-400/30 shadow-[0_0_30px_rgba(192,38,211,0.18)] text-center space-y-2">
              <div className="inline-block px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-[11px] font-semibold text-fuchsia-200">
                THAI AV • SOUND • LIGHTING • STAGE
              </div>
              <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-white via-fuchsia-200 to-purple-200 bg-clip-text text-transparent">
                มือดีหน้างาน ไม่มีกล่องสุ่ม
              </h1>
              <p className="text-xs text-purple-200/80 leading-relaxed">
                เลือกทีมงานจากโปรไฟล์ เรทราคา พื้นที่ และทักแชทต่อรองคิวงานจริงได้ทันที
              </p>
            </div>

            {/* Selected Crew Horizontal Strip */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-purple-100">
                  ★ ทีมงานพร้อมรับงาน ({crew.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("crew")}
                  className="text-xs text-fuchsia-300 font-semibold"
                >
                  ดูทั้งหมด &gt;
                </button>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2">
                {crew.map((member) => (
                  <div
                    key={member.id}
                    className="min-w-[190px] rounded-2xl p-3.5 bg-gradient-to-b from-[#250c54] to-[#14072e] border border-purple-600/40 space-y-2 shrink-0"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/20 text-fuchsia-200 font-semibold">
                        พร้อมรับงาน
                      </span>
                      <span className="text-xs font-bold text-amber-300">
                        {member.day_rate}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white truncate">
                      {member.name}
                    </div>
                    <div className="text-xs text-purple-300 truncate">
                      {member.role_specialty} • {member.area}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openThreadWithNotification(
                          `ทักชวนร่วมงาน: ${member.name}`,
                          member.name,
                          "crew",
                          `มีผู้จ้างทักชวนคุณ: ${member.name}`,
                          `สวัสดีครับ สนใจชวน ${member.name} ร่วมงานอีเวนต์ครับ`
                        )
                      }
                      className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-fuchsia-500/30 border border-fuchsia-400/30 text-xs font-semibold text-white"
                    >
                      ทักชวนร่วมงาน
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Category Big Cards */}
            <div className="space-y-3">
              <div
                onClick={() => {
                  setSelectedCategory("Sound");
                  setTab("search");
                }}
                className="cursor-pointer rounded-2xl p-4 bg-gradient-to-r from-[#341175] to-[#1a083d] border border-purple-500/40 flex items-center justify-between"
              >
                <div>
                  <div className="font-extrabold text-base text-white">
                    Sound & System Engineer
                  </div>
                  <div className="text-xs text-purple-200/80 mt-0.5">
                    FOH • Monitor • System • คอนเสิร์ตและอีเวนต์
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-fuchsia-500/25 border border-fuchsia-400/40 text-xs font-bold text-fuchsia-200">
                  หางาน
                </span>
              </div>

              <div
                onClick={() => {
                  setSelectedCategory("Lighting");
                  setTab("search");
                }}
                className="cursor-pointer rounded-2xl p-4 bg-gradient-to-r from-[#3b1282] to-[#1c0942] border border-purple-500/40 flex items-center justify-between"
              >
                <div>
                  <div className="font-extrabold text-base text-white">
                    Lighting & Visual / LED
                  </div>
                  <div className="text-xs text-purple-200/80 mt-0.5">
                    MA2/MA3 • Resolume • Stage • เปิดตัวสินค้าและโชว์
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-fuchsia-500/25 border border-fuchsia-400/40 text-xs font-bold text-fuchsia-200">
                  หาคิว
                </span>
              </div>
            </div>

            {/* Latest Job Posts */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-purple-100">
                  ประกาศหาทีมงานล่าสุด ({jobs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("ทั้งหมด");
                    setTab("search");
                  }}
                  className="text-xs text-fuchsia-300 font-semibold"
                >
                  ค้นหาทั้งหมด &gt;
                </button>
              </div>

              <div className="space-y-2.5">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-2xl p-4 bg-[#170933] border border-purple-700/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-sm text-white leading-snug">
                        {job.title}
                      </div>
                      <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/30">
                        {job.pay_rate}
                      </span>
                    </div>
                    <div className="text-xs text-purple-300/90">
                      {job.category} • {job.location} • {job.event_date}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-purple-400">
                        ผู้จ้าง: {job.hirer_name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          openThreadWithNotification(
                            job.title,
                            job.hirer_name,
                            "hirer",
                            `มีทีมงานสนใจงาน: ${job.title}`,
                            `สนใจรับงาน ${job.title} วันที่ ${job.event_date} ครับ`
                          )
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 text-xs font-bold text-white shadow"
                      >
                        สนใจรับงาน / ทักแชท
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SEARCH TAB */}
        {tab === "search" && (
          <div className="px-4 py-4 space-y-4">
            <h2 className="text-lg font-extrabold">ค้นหางาน & ทีมงาน</h2>

            <input
              type="text"
              placeholder="พิมพ์ตำแหน่ง จังหวัด ชื่องาน หรือเรต..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#180936] border border-purple-600/50 text-sm text-white placeholder:text-purple-300/50"
            />

            <div className="flex gap-2 overflow-x-auto pb-1">
              {["ทั้งหมด", "Sound", "Lighting", "Visual", "Stage"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border ${
                    selectedCategory === cat
                      ? "bg-fuchsia-500 text-white border-fuchsia-300"
                      : "bg-[#180936] text-purple-200 border-purple-700/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-purple-300">
                งานที่ตรงเงื่อนไข ({filteredJobs.length})
              </div>
              {filteredJobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-2xl p-3.5 bg-[#170933] border border-purple-700/40 space-y-1.5"
                >
                  <div className="font-bold text-sm">{job.title}</div>
                  <div className="text-xs text-purple-300">
                    {job.category} • {job.location} • {job.event_date} • {job.pay_rate}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openThreadWithNotification(
                        job.title,
                        job.hirer_name,
                        "hirer",
                        `มีทีมงานสนใจงาน: ${job.title}`,
                        `สนใจรับงาน ${job.title} วันที่ ${job.event_date} ครับ`
                      )
                    }
                    className="mt-1 px-3 py-1.5 rounded-xl bg-fuchsia-600 text-xs font-bold text-white"
                  >
                    สนใจรับงาน / ทักแชท
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CREW TAB */}
        {tab === "crew" && (
          <div className="px-4 py-4 space-y-3">
            <h2 className="text-lg font-extrabold">
              รายชื่อทีมงานพร้อมรับงาน ({filteredCrew.length})
            </h2>
            {filteredCrew.map((member) => (
              <div
                key={member.id}
                className="rounded-2xl p-4 bg-[#170933] border border-purple-700/40 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-base text-white">{member.name}</div>
                  <span className="text-xs font-bold text-fuchsia-300">
                    {member.day_rate}
                  </span>
                </div>
                <div className="text-xs text-purple-200">
                  {member.role_specialty} • {member.area}
                </div>
                {member.gear_or_notes && (
                  <div className="text-xs text-purple-400">{member.gear_or_notes}</div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openThreadWithNotification(
                      `ทักชวนร่วมงาน: ${member.name}`,
                      member.name,
                      "crew",
                      `มีผู้จ้างทักชวนคุณ: ${member.name}`,
                      `สวัสดีครับ สนใจชวน ${member.name} ร่วมงานอีเวนต์ครับ`
                    )
                  }
                  className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 text-xs font-bold text-white"
                >
                  ทักชวนร่วมงาน
                </button>
              </div>
            ))}
          </div>
        )}

        {/* CHAT & NOTIFICATIONS TAB */}
        {tab === "chat" && (
          <div className="px-4 py-4 space-y-4">
            <div className="space-y-2">
              <h2 className="text-sm font-extrabold text-purple-200">
                การแจ้งเตือน ({notifications.length})
              </h2>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-2xl border text-xs space-y-1 ${
                      n.is_read
                        ? "bg-[#110626]/60 border-purple-900/40 opacity-70"
                        : "bg-[#1d0b42] border-fuchsia-500/40"
                    }`}
                  >
                    <div className="font-bold text-white">{n.title}</div>
                    <div className="text-purple-200/80">{n.body}</div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="px-2.5 py-1 rounded-lg bg-purple-800/80 text-[11px] font-semibold text-purple-100"
                      >
                        อ่านแล้ว
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-extrabold text-purple-200">
                ห้องแชท ({threads.length})
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {threads.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`px-3.5 py-2 rounded-2xl text-left text-xs shrink-0 border ${
                      activeThreadId === t.id
                        ? "bg-fuchsia-600 border-fuchsia-300 text-white font-bold"
                        : "bg-[#170933] border-purple-700/40 text-purple-200"
                    }`}
                  >
                    <div className="truncate max-w-[160px]">{t.topic}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl p-3.5 bg-[#170933] border border-purple-700/40 space-y-3">
              <div className="font-bold text-xs text-purple-200">ข้อความในห้อง</div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-[#0e0521] border border-purple-800/40 text-xs space-y-0.5"
                  >
                    <div className="text-[11px] text-fuchsia-300 font-semibold">
                      {m.sender_name}
                    </div>
                    <div className="text-white">{m.message_text}</div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-purple-800/40">
                <input
                  type="text"
                  placeholder="พิมพ์ข้อความ..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={saving || !activeThreadId}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 text-xs font-bold text-white disabled:opacity-50"
                >
                  ส่ง
                </button>
              </form>
            </div>
          </div>
        )}

        {/* PROFILE & POST FORMS TAB */}
        {tab === "profile" && (
          <div className="px-4 py-4 space-y-5">
            <form
              onSubmit={handleCreateJob}
              className="rounded-2xl p-4 bg-[#170933] border border-purple-700/40 space-y-2.5"
            >
              <h2 className="text-base font-extrabold text-white">
                โพสต์ประกาศหาทีมงาน
              </h2>
              <input
                type="text"
                placeholder="ชื่องาน เช่น Sound Engineer คอนเสิร์ต"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="สายงาน"
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="สถานที่"
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="วันที่จัดงาน"
                  value={jobDate}
                  onChange={(e) => setJobDate(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="เรตค่าจ้าง"
                  value={jobRate}
                  onChange={(e) => setJobRate(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
              </div>
              <input
                type="text"
                placeholder="ชื่อผู้จ้าง"
                value={hirerName}
                onChange={(e) => setHirerName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 text-sm font-extrabold text-white disabled:opacity-50"
              >
                โพสต์งานลงฐานข้อมูล
              </button>
            </form>

            <form
              onSubmit={handleCreateCrew}
              className="rounded-2xl p-4 bg-[#170933] border border-purple-700/40 space-y-2.5"
            >
              <h2 className="text-base font-extrabold text-white">
                ฝากโปรไฟล์ทีมงานพร้อมรับงาน
              </h2>
              <input
                type="text"
                placeholder="ชื่อทีมงานหรือชื่อเล่น"
                value={crewName}
                onChange={(e) => setCrewName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="ตำแหน่งหลัก"
                  value={crewRole}
                  onChange={(e) => setCrewRole(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="พื้นที่ทำงาน"
                  value={crewArea}
                  onChange={(e) => setCrewArea(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="เรตต่อวัน"
                  value={crewRate}
                  onChange={(e) => setCrewRate(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="อุปกรณ์ / โน้ตเพิ่มเติม"
                  value={crewNotes}
                  onChange={(e) => setCrewNotes(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[#0e0521] border border-purple-700/50 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-white text-[#14062e] text-sm font-extrabold disabled:opacity-50"
              >
                ฝากโปรไฟล์ลงฐานข้อมูล
              </button>
            </form>
          </div>
        )}

        {/* Bottom Navigation Bar */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-[#12062b]/95 backdrop-blur-md border-t border-purple-800/50 px-2 py-1.5 grid grid-cols-5 text-center">
          <button
            type="button"
            onClick={() => setTab("home")}
            className={`py-1.5 rounded-xl text-[11px] font-bold ${
              tab === "home" ? "text-fuchsia-300 bg-fuchsia-500/15" : "text-purple-300/70"
            }`}
          >
            หน้าแรก
          </button>
          <button
            type="button"
            onClick={() => setTab("search")}
            className={`py-1.5 rounded-xl text-[11px] font-bold ${
              tab === "search" ? "text-fuchsia-300 bg-fuchsia-500/15" : "text-purple-300/70"
            }`}
          >
            ค้นหา
          </button>
          <button
            type="button"
            onClick={() => setTab("crew")}
            className={`py-1.5 rounded-xl text-[11px] font-bold ${
              tab === "crew" ? "text-fuchsia-300 bg-fuchsia-500/15" : "text-purple-300/70"
            }`}
          >
            ทีมงาน
          </button>
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`py-1.5 rounded-xl text-[11px] font-bold relative ${
              tab === "chat" ? "text-fuchsia-300 bg-fuchsia-500/15" : "text-purple-300/70"
            }`}
          >
            แชท{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`py-1.5 rounded-xl text-[11px] font-bold ${
              tab === "profile" ? "text-fuchsia-300 bg-fuchsia-500/15" : "text-purple-300/70"
            }`}
          >
            โพสต์/ฉัน
          </button>
        </nav>
      </div>
    </div>
  );
}