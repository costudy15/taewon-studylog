import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip,
  LineChart, Line, CartesianGrid,
} from "recharts";
import {
  BookOpen, Clock, Plus, Pencil, Trash2, Settings, BarChart3,
  Flame, Target, Star, Save, X, ChevronLeft, ChevronRight, MessageSquare, RefreshCw,
} from "lucide-react";
import { supabase } from "./supabaseClient";

/* ------------------------------------------------------------------ */
/*  설정 / 상수                                                         */
/* ------------------------------------------------------------------ */
const ROW_ID = "taewon";          // 학생 식별자 (학생 추가 시 분리)
const STUDENT_NAME = "오태원";

const DEFAULT_SUBJECTS = [
  { name: "국어", color: "#D9534F" },
  { name: "영어", color: "#3B7DD8" },
  { name: "수학", color: "#2E9E6B" },
  { name: "과학", color: "#8A5CD8" },
  { name: "사회", color: "#E0992E" },
];
const PALETTE = ["#C75D8A", "#5BA8A0", "#B0843B", "#6C7BD8", "#D86C4A", "#4A9D7E", "#A85C8A", "#5C8AA8"];
const DEFAULT_WEEKLY_GOAL = 300; // 분 (5시간)

/* ------------------------------------------------------------------ */
/*  날짜 / 시간 유틸                                                    */
/* ------------------------------------------------------------------ */
const pad = (n) => String(n).padStart(2, "0");
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => toStr(new Date());
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };

function weekDays(refStr) {
  const ref = parse(refStr);
  const day = ref.getDay();
  const monOffset = day === 0 ? -6 : 1 - day;
  const mon = new Date(ref);
  mon.setDate(ref.getDate() + monOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return toStr(d);
  });
}

function fmtMin(min) {
  if (!min) return "0분";
  const h = Math.floor(min / 60), m = min % 60;
  if (h && m) return `${h}시간 ${m}분`;
  if (h) return `${h}시간`;
  return `${m}분`;
}

const WD = ["일", "월", "화", "수", "목", "금", "토"];
function fmtDateKo(s) {
  const d = parse(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
}

/* ------------------------------------------------------------------ */
/*  Supabase 데이터 계층                                                */
/* ------------------------------------------------------------------ */
async function loadData() {
  const { data, error } = await supabase
    .from("study_log").select("data").eq("id", ROW_ID).maybeSingle();
  if (error) { console.error("불러오기 실패:", error); throw error; }
  return data ? data.data : null;
}
async function saveData(blob) {
  const { error } = await supabase
    .from("study_log")
    .upsert({ id: ROW_ID, data: blob, updated_at: new Date().toISOString() });
  if (error) { console.error("저장 실패:", error); throw error; }
}

/* ================================================================== */
/*  메인 컴포넌트                                                       */
/* ================================================================== */
export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [sync, setSync] = useState("loading"); // loading | saving | saved | error
  const [tab, setTab] = useState("log");
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [entries, setEntries] = useState([]);
  const [goals, setGoals] = useState({});
  const [memos, setMemos] = useState({});
  const [comments, setComments] = useState({});
  const [date, setDate] = useState(todayStr());

  const dirtyUntil = useRef(0);   // 이 시각 전까지는 원격 폴링 무시 (편집 중 보호)
  const latestRef = useRef("");   // 현재 로컬 데이터 직렬화본

  const applyBlob = (d) => {
    setSubjects(d.subjects || DEFAULT_SUBJECTS);
    setEntries(d.entries || []);
    setGoals(d.goals || {});
    setMemos(d.memos || {});
    setComments(d.comments || {});
  };

  /* 최초 로드 */
  useEffect(() => {
    (async () => {
      try {
        const d = await loadData();
        if (d) applyBlob(d);
        setSync("saved");
      } catch {
        setSync("error");
      }
      setLoaded(true);
    })();
  }, []);

  /* 현재 데이터 직렬화 (저장/비교용) */
  const blob = useMemo(
    () => ({ subjects, entries, goals, memos, comments }),
    [subjects, entries, goals, memos, comments]
  );
  latestRef.current = JSON.stringify(blob);

  /* 변경 시 자동 저장 (디바운스) */
  useEffect(() => {
    if (!loaded) return;
    setSync("saving");
    dirtyUntil.current = Date.now() + 5000;
    const t = setTimeout(async () => {
      try { await saveData(blob); setSync("saved"); }
      catch { setSync("error"); }
    }, 700);
    return () => clearTimeout(t);
  }, [blob, loaded]);

  /* 원격 변경 폴링 (학생↔선생님 동기화) */
  useEffect(() => {
    if (!loaded) return;
    const iv = setInterval(async () => {
      if (Date.now() < dirtyUntil.current) return; // 편집 직후엔 건너뜀
      try {
        const d = await loadData();
        if (d && JSON.stringify(d) !== latestRef.current) applyBlob(d);
      } catch { /* 무시 */ }
    }, 12000);
    return () => clearInterval(iv);
  }, [loaded]);

  const manualRefresh = async () => {
    setSync("saving");
    try {
      const d = await loadData();
      if (d) applyBlob(d);
      setSync("saved");
    } catch { setSync("error"); }
  };

  const colorOf = (name) => subjects.find((s) => s.name === name)?.color || "#888";

  if (!loaded) {
    return (
      <div style={S.loading}>
        <style>{CSS}</style>
        <div style={{ fontFamily: "'Hahmlet', serif", fontSize: 18, color: "#1F5C4D" }}>
          불러오는 중…
        </div>
      </div>
    );
  }

  return (
    <div style={S.root}>
      <style>{CSS}</style>

      {/* 헤더 */}
      <header style={S.header}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={S.logo}><BookOpen size={22} color="#fff" /></div>
          <div>
            <h1 style={S.title}>{STUDENT_NAME} 학습 일지</h1>
            <p style={S.subtitle}>코스터디 · 매일의 공부를 기록해요</p>
          </div>
        </div>
        <StreakBadge entries={entries} />
      </header>

      {/* 동기화 바 */}
      <div style={S.syncBar}>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ ...S.syncDot, background: SYNC_COLOR[sync] }} />
          <span style={{ color: "#8a7f6e" }}>{SYNC_TEXT[sync]}</span>
        </span>
        <button style={S.refreshBtn} onClick={manualRefresh} title="최신 내용 불러오기">
          <RefreshCw size={13} /> 새로고침
        </button>
      </div>

      {/* 탭 */}
      <nav style={S.tabs}>
        <TabBtn active={tab === "log"} onClick={() => setTab("log")} icon={<Clock size={16} />} label="오늘 기록" />
        <TabBtn active={tab === "stats"} onClick={() => setTab("stats")} icon={<BarChart3 size={16} />} label="통계" />
        <TabBtn active={tab === "settings"} onClick={() => setTab("settings")} icon={<Settings size={16} />} label="설정" />
      </nav>

      <main style={S.main}>
        {tab === "log" && (
          <LogTab
            date={date} setDate={setDate}
            subjects={subjects} entries={entries} setEntries={setEntries}
            colorOf={colorOf}
            memo={memos[date] || ""} setMemo={(v) => setMemos({ ...memos, [date]: v })}
            comment={comments[date] || ""} setComment={(v) => setComments({ ...comments, [date]: v })}
          />
        )}
        {tab === "stats" && (
          <StatsTab subjects={subjects} entries={entries} goals={goals} colorOf={colorOf} />
        )}
        {tab === "settings" && (
          <SettingsTab
            subjects={subjects} setSubjects={setSubjects}
            goals={goals} setGoals={setGoals}
          />
        )}
      </main>
    </div>
  );
}

const SYNC_TEXT = { loading: "불러오는 중…", saving: "저장 중…", saved: "저장됨", error: "연결 오류 — 새로고침 해보세요" };
const SYNC_COLOR = { loading: "#E0992E", saving: "#E0992E", saved: "#2E9E6B", error: "#D9534F" };

/* ================================================================== */
/*  연속 기록 배지                                                      */
/* ================================================================== */
function StreakBadge({ entries }) {
  const streak = useMemo(() => {
    const days = new Set(entries.map((e) => e.date));
    let count = 0;
    const d = new Date();
    if (!days.has(toStr(d))) d.setDate(d.getDate() - 1);
    while (days.has(toStr(d))) { count++; d.setDate(d.getDate() - 1); }
    return count;
  }, [entries]);

  return (
    <div style={S.streak} title="연속 기록 일수">
      <Flame size={18} color="#E0682E" />
      <span style={{ fontWeight: 700, fontSize: 18 }}>{streak}</span>
      <span style={{ fontSize: 12, color: "#7a6f60" }}>일 연속</span>
    </div>
  );
}

/* ================================================================== */
/*  탭 1: 오늘 기록                                                     */
/* ================================================================== */
function LogTab({ date, setDate, subjects, entries, setEntries, colorOf, memo, setMemo, comment, setComment }) {
  const empty = { subject: subjects[0]?.name || "", content: "", h: "", m: "", focus: 0 };
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);

  const dayEntries = entries.filter((e) => e.date === date);
  const dayTotal = dayEntries.reduce((a, e) => a + e.minutes, 0);

  const shiftDate = (n) => { const d = parse(date); d.setDate(d.getDate() + n); setDate(toStr(d)); };

  const submit = () => {
    const minutes = (parseInt(form.h) || 0) * 60 + (parseInt(form.m) || 0);
    if (!form.subject || !form.content.trim() || minutes <= 0) return;
    if (editId) {
      setEntries(entries.map((e) => e.id === editId
        ? { ...e, subject: form.subject, content: form.content.trim(), minutes, focus: form.focus } : e));
      setEditId(null);
    } else {
      setEntries([...entries, {
        id: Date.now(), date, subject: form.subject,
        content: form.content.trim(), minutes, focus: form.focus,
      }]);
    }
    setForm({ ...empty, subject: form.subject });
  };

  const edit = (e) => {
    setEditId(e.id);
    setForm({ subject: e.subject, content: e.content, h: Math.floor(e.minutes / 60) || "", m: e.minutes % 60 || "", focus: e.focus || 0 });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cancelEdit = () => { setEditId(null); setForm(empty); };
  const del = (id) => setEntries(entries.filter((e) => e.id !== id));

  return (
    <div className="fade">
      {/* 날짜 네비 */}
      <div style={S.dateNav}>
        <button style={S.iconBtn} onClick={() => shiftDate(-1)}><ChevronLeft size={18} /></button>
        <div style={{ textAlign: "center" }}>
          <div style={S.dateBig}>{fmtDateKo(date)}</div>
          {date === todayStr() && <div style={S.todayTag}>오늘</div>}
        </div>
        <button style={S.iconBtn} onClick={() => shiftDate(1)} disabled={date >= todayStr()}>
          <ChevronRight size={18} />
        </button>
      </div>

      {/* 입력 폼 */}
      <div style={S.card}>
        <div style={S.cardLabel}>{editId ? "기록 수정" : "공부한 내용 기록하기"}</div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {subjects.map((s) => (
            <button key={s.name}
              onClick={() => setForm({ ...form, subject: s.name })}
              style={{
                ...S.subjChip,
                background: form.subject === s.name ? s.color : "#fff",
                color: form.subject === s.name ? "#fff" : "#3a3a3a",
                borderColor: s.color,
              }}>
              {s.name}
            </button>
          ))}
        </div>

        <textarea
          placeholder="무엇을 공부했나요? (예: 수학 미적분 극한 단원 25~32p 문제풀이)"
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          style={S.textarea}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Clock size={16} color="#7a6f60" />
            <input type="number" min="0" placeholder="0" value={form.h}
              onChange={(e) => setForm({ ...form, h: e.target.value })} style={S.timeInput} />
            <span style={S.timeUnit}>시간</span>
            <input type="number" min="0" max="59" placeholder="0" value={form.m}
              onChange={(e) => setForm({ ...form, m: e.target.value })} style={S.timeInput} />
            <span style={S.timeUnit}>분</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: "auto" }}>
            <span style={{ fontSize: 12, color: "#7a6f60", marginRight: 4 }}>집중도</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={20} style={{ cursor: "pointer" }}
                fill={n <= form.focus ? "#E0992E" : "none"}
                color={n <= form.focus ? "#E0992E" : "#cbbfa9"}
                onClick={() => setForm({ ...form, focus: n === form.focus ? 0 : n })} />
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button style={S.primaryBtn} onClick={submit}>
            {editId ? <><Save size={16} /> 수정 저장</> : <><Plus size={16} /> 기록 추가</>}
          </button>
          {editId && <button style={S.ghostBtn} onClick={cancelEdit}><X size={16} /> 취소</button>}
        </div>
      </div>

      {/* 하루 총합 */}
      <div style={S.totalBar}>
        <span>오늘 공부한 시간</span>
        <strong style={{ fontSize: 20, color: "#1F5C4D" }}>{fmtMin(dayTotal)}</strong>
      </div>

      {/* 기록 목록 */}
      {dayEntries.length === 0 ? (
        <div style={S.emptyState}>아직 기록이 없어요. 오늘 공부한 내용을 추가해 보세요!</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {dayEntries.map((e) => (
            <div key={e.id} style={S.entry}>
              <div style={{ ...S.entryTag, background: colorOf(e.subject) }}>{e.subject}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={S.entryContent}>{e.content}</div>
                <div style={S.entryMeta}>
                  <Clock size={13} /> {fmtMin(e.minutes)}
                  {e.focus > 0 && (
                    <span style={{ marginLeft: 8, color: "#E0992E" }}>
                      {"★".repeat(e.focus)}<span style={{ color: "#d8cbb4" }}>{"★".repeat(5 - e.focus)}</span>
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button style={S.miniBtn} onClick={() => edit(e)}><Pencil size={15} /></button>
                <button style={S.miniBtn} onClick={() => del(e.id)}><Trash2 size={15} color="#D9534F" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 하루 한 줄 소감 */}
      <div style={{ ...S.card, marginTop: 16 }}>
        <div style={S.cardLabel}>오늘 한 줄 소감</div>
        <input
          placeholder="오늘 공부는 어땠나요? (예: 수학이 어려웠지만 끝까지 풀었다)"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          style={S.memoInput}
        />
      </div>

      {/* 선생님 논평 */}
      <div style={S.teacherCard}>
        <div style={S.teacherHead}>
          <MessageSquare size={16} color="#1F5C4D" />
          <span>선생님 논평</span>
        </div>
        <textarea
          placeholder="원장님이 오늘 학습 일지를 보고 남기는 피드백 (예: 수학 집중도가 좋았어요. 내일은 영어 단어도 챙겨봅시다!)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          style={{ ...S.textarea, minHeight: 72, background: "#fff" }}
        />
      </div>
    </div>
  );
}

/* ================================================================== */
/*  탭 2: 통계                                                          */
/* ================================================================== */
function StatsTab({ subjects, entries, goals, colorOf }) {
  const [period, setPeriod] = useState("week");
  const ref = todayStr();

  const range = useMemo(() => {
    if (period === "all") return null;
    if (period === "week") { const w = weekDays(ref); return { from: w[0], to: w[6] }; }
    const d = parse(ref);
    const from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { from, to: toStr(last) };
  }, [period]);

  const inRange = (e) => !range || (e.date >= range.from && e.date <= range.to);
  const periodEntries = entries.filter(inRange);

  const totals = subjects.map((s) => ({
    name: s.name,
    color: s.color,
    minutes: periodEntries.filter((e) => e.subject === s.name).reduce((a, e) => a + e.minutes, 0),
    goal: period === "week" ? (goals[s.name] ?? DEFAULT_WEEKLY_GOAL) : 0,
  }));
  const grandTotal = totals.reduce((a, t) => a + t.minutes, 0);

  const studied = totals.filter((t) => t.minutes > 0);
  const minVal = studied.length ? Math.min(...totals.map((t) => t.minutes)) : 0;
  const lacking = totals.filter((t) => t.minutes === minVal);

  const trend = useMemo(() => {
    if (period !== "week") return null;
    const w = weekDays(ref);
    return w.map((d, i) => ({
      label: WD[(i + 1) % 7],
      day: d,
      minutes: entries.filter((e) => e.date === d).reduce((a, e) => a + e.minutes, 0),
    }));
  }, [period, entries]);

  return (
    <div className="fade">
      <div style={S.segment}>
        {[["week", "이번 주"], ["month", "이번 달"], ["all", "전체"]].map(([k, l]) => (
          <button key={k} onClick={() => setPeriod(k)}
            style={{ ...S.segBtn, ...(period === k ? S.segBtnOn : {}) }}>{l}</button>
        ))}
      </div>

      <div style={S.statHero}>
        <div>
          <div style={{ fontSize: 13, color: "#7a6f60" }}>총 공부 시간</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: "#1F5C4D", fontFamily: "'Hahmlet',serif" }}>
            {fmtMin(grandTotal)}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, color: "#7a6f60" }}>기록한 횟수</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: "#3a3a3a", fontFamily: "'Hahmlet',serif" }}>
            {periodEntries.length}회
          </div>
        </div>
      </div>

      {grandTotal > 0 && (
        <div style={S.alert}>
          <Target size={18} color="#D9534F" />
          <span>
            {lacking.every((t) => t.minutes === 0)
              ? <>이번 기간에 <b>{lacking.map((t) => t.name).join(", ")}</b> 과목은 아직 공부 기록이 없어요.</>
              : <>가장 부족한 과목은 <b style={{ color: colorOf(lacking[0].name) }}>{lacking.map((t) => t.name).join(", ")}</b> ({fmtMin(minVal)}) 이에요.</>}
          </span>
        </div>
      )}

      <div style={S.card}>
        <div style={S.cardLabel}>과목별 공부 시간</div>
        {grandTotal === 0 ? (
          <div style={S.emptyState}>이 기간에 기록된 공부가 없어요.</div>
        ) : (
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={totals} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eadfce" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 13, fill: "#5a5045" }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `${Math.round(v / 60)}h`} tick={{ fontSize: 12, fill: "#9a8f80" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => fmtMin(v)} labelStyle={{ color: "#3a3a3a" }}
                  contentStyle={{ borderRadius: 10, border: "1px solid #eadfce", fontFamily: "'Noto Sans KR',sans-serif" }} />
                <Bar dataKey="minutes" radius={[6, 6, 0, 0]}>
                  {totals.map((t, i) => <Cell key={i} fill={t.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {period === "week" && grandTotal > 0 && (
        <div style={S.card}>
          <div style={S.cardLabel}>주간 목표 달성률</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 4 }}>
            {totals.map((t) => {
              const pct = t.goal > 0 ? Math.min(100, Math.round((t.minutes / t.goal) * 100)) : 0;
              const barColor = pct >= 80 ? "#2E9E6B" : pct >= 50 ? "#E0992E" : "#D9534F";
              return (
                <div key={t.name}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{t.name}</span>
                    <span style={{ color: "#7a6f60" }}>{fmtMin(t.minutes)} / {fmtMin(t.goal)} · {pct}%</span>
                  </div>
                  <div style={S.progressTrack}>
                    <div style={{ ...S.progressFill, width: `${pct}%`, background: barColor }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11, color: "#9a8f80", marginTop: 10 }}>
            * 과목별 주간 목표는 [설정] 탭에서 바꿀 수 있어요.
          </div>
        </div>
      )}

      {trend && grandTotal > 0 && (
        <div style={S.card}>
          <div style={S.cardLabel}>이번 주 일별 추이</div>
          <div style={{ width: "100%", height: 200 }}>
            <ResponsiveContainer>
              <LineChart data={trend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eadfce" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 13, fill: "#5a5045" }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `${Math.round(v / 60)}h`} tick={{ fontSize: 12, fill: "#9a8f80" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => fmtMin(v)}
                  contentStyle={{ borderRadius: 10, border: "1px solid #eadfce", fontFamily: "'Noto Sans KR',sans-serif" }} />
                <Line type="monotone" dataKey="minutes" stroke="#1F5C4D" strokeWidth={2.5}
                  dot={{ r: 4, fill: "#1F5C4D" }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  탭 3: 설정                                                          */
/* ================================================================== */
function SettingsTab({ subjects, setSubjects, goals, setGoals }) {
  const [newSubj, setNewSubj] = useState("");

  const addSubject = () => {
    const name = newSubj.trim();
    if (!name || subjects.some((s) => s.name === name)) return;
    const color = PALETTE[subjects.length % PALETTE.length];
    setSubjects([...subjects, { name, color }]);
    setNewSubj("");
  };
  const removeSubject = (name) => setSubjects(subjects.filter((s) => s.name !== name));
  const setGoal = (name, h) => setGoals({ ...goals, [name]: (parseInt(h) || 0) * 60 });

  return (
    <div className="fade">
      <div style={S.card}>
        <div style={S.cardLabel}>과목 관리</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <input placeholder="추가할 과목 이름 (예: 한국사)" value={newSubj}
            onChange={(e) => setNewSubj(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addSubject()}
            style={{ ...S.memoInput, flex: 1 }} />
          <button style={S.primaryBtn} onClick={addSubject}><Plus size={16} /> 추가</button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {subjects.map((s) => (
            <div key={s.name} style={S.subjRow}>
              <span style={{ ...S.dot, background: s.color }} />
              <span style={{ flex: 1, fontWeight: 600 }}>{s.name}</span>
              <button style={S.miniBtn} onClick={() => removeSubject(s.name)}>
                <Trash2 size={15} color="#D9534F" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.cardLabel}>과목별 주간 목표 (시간)</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
          {subjects.map((s) => (
            <div key={s.name} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ ...S.dot, background: s.color }} />
              <span style={{ flex: 1, fontWeight: 600 }}>{s.name}</span>
              <input type="number" min="0"
                value={Math.round((goals[s.name] ?? DEFAULT_WEEKLY_GOAL) / 60)}
                onChange={(e) => setGoal(s.name, e.target.value)}
                style={S.timeInput} />
              <span style={S.timeUnit}>시간/주</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: "#9a8f80", marginTop: 10 }}>
          목표를 정하면 [통계]에서 달성률과 부족한 과목이 한눈에 보여요.
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  작은 UI 요소                                                        */
/* ------------------------------------------------------------------ */
function TabBtn({ active, onClick, icon, label }) {
  return (
    <button onClick={onClick} style={{ ...S.tabBtn, ...(active ? S.tabBtnOn : {}) }}>
      {icon}<span>{label}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  스타일                                                              */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Hahmlet:wght@400;600;700&family=Noto+Sans+KR:wght@400;500;700&display=swap');
* { box-sizing: border-box; }
body { margin: 0; }
input, textarea, button { font-family: 'Noto Sans KR', sans-serif; }
input:focus, textarea:focus { outline: none; border-color: #1F5C4D !important; }
.fade { animation: fade .3s ease; }
@keyframes fade { from { opacity:0; transform: translateY(6px);} to {opacity:1; transform:none;} }
::-webkit-scrollbar { width: 8px; }
::-webkit-scrollbar-thumb { background:#d8cbb4; border-radius: 4px; }
button { transition: all .15s ease; }
button:active { transform: scale(.97); }
button:disabled { opacity: .35; cursor: not-allowed; }
`;

const S = {
  loading: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F3EC" },
  root: { fontFamily: "'Noto Sans KR', sans-serif", background: "#F7F3EC", minHeight: "100vh", color: "#3a3a3a", maxWidth: 720, margin: "0 auto", padding: "0 0 40px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 20px 16px", background: "linear-gradient(135deg,#F7F3EC 0%,#EFE8DA 100%)", borderBottom: "1px solid #e6dcc8" },
  logo: { width: 42, height: 42, borderRadius: 12, background: "#1F5C4D", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(31,92,77,.25)" },
  title: { fontFamily: "'Hahmlet', serif", fontSize: 22, fontWeight: 700, margin: 0, color: "#1F4538" },
  subtitle: { fontSize: 12, color: "#8a7f6e", margin: "2px 0 0" },
  streak: { display: "flex", alignItems: "center", gap: 5, background: "#fff", padding: "8px 12px", borderRadius: 12, border: "1px solid #f0dcc0", boxShadow: "0 2px 6px rgba(0,0,0,.04)" },

  syncBar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 20px", fontSize: 12 },
  syncDot: { width: 8, height: 8, borderRadius: "50%", display: "inline-block" },
  refreshBtn: { display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 8, border: "1px solid #e6dcc8", background: "#fff", color: "#5a5045", fontSize: 12, fontWeight: 600, cursor: "pointer" },

  tabs: { display: "flex", gap: 6, padding: "6px 20px 4px", position: "sticky", top: 0, background: "#F7F3EC", zIndex: 5 },
  tabBtn: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 8px", border: "none", background: "transparent", borderRadius: 10, fontSize: 14, fontWeight: 600, color: "#8a7f6e", cursor: "pointer" },
  tabBtnOn: { background: "#1F5C4D", color: "#fff", boxShadow: "0 3px 10px rgba(31,92,77,.25)" },

  main: { padding: "12px 20px 0" },

  dateNav: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  dateBig: { fontFamily: "'Hahmlet',serif", fontSize: 19, fontWeight: 600 },
  todayTag: { display: "inline-block", fontSize: 11, color: "#1F5C4D", background: "#dcefe4", padding: "1px 8px", borderRadius: 8, marginTop: 2 },
  iconBtn: { width: 38, height: 38, borderRadius: 10, border: "1px solid #e6dcc8", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#5a5045" },

  card: { background: "#fff", borderRadius: 16, padding: 18, border: "1px solid #efe6d6", boxShadow: "0 2px 10px rgba(80,60,30,.04)", marginBottom: 14 },
  cardLabel: { fontSize: 13, fontWeight: 700, color: "#1F5C4D", marginBottom: 12, letterSpacing: ".2px" },

  subjChip: { padding: "7px 14px", borderRadius: 20, border: "1.5px solid", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  textarea: { width: "100%", minHeight: 64, padding: 12, borderRadius: 10, border: "1.5px solid #e6dcc8", fontSize: 14, resize: "vertical", lineHeight: 1.5 },
  timeInput: { width: 56, padding: "8px 10px", borderRadius: 8, border: "1.5px solid #e6dcc8", fontSize: 14, textAlign: "center" },
  timeUnit: { fontSize: 13, color: "#7a6f60" },

  primaryBtn: { display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 18px", borderRadius: 10, border: "none", background: "#1F5C4D", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", boxShadow: "0 3px 10px rgba(31,92,77,.2)" },
  ghostBtn: { display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 16px", borderRadius: 10, border: "1.5px solid #e6dcc8", background: "#fff", color: "#5a5045", fontSize: 14, fontWeight: 600, cursor: "pointer" },

  totalBar: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", background: "#dcefe4", borderRadius: 14, marginBottom: 14, fontSize: 14, fontWeight: 600, color: "#1F4538" },

  emptyState: { padding: "28px 12px", textAlign: "center", color: "#9a8f80", fontSize: 14 },

  entry: { display: "flex", alignItems: "flex-start", gap: 12, background: "#fff", borderRadius: 14, padding: 14, border: "1px solid #efe6d6" },
  entryTag: { color: "#fff", fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 8, whiteSpace: "nowrap", flexShrink: 0 },
  entryContent: { fontSize: 14, lineHeight: 1.5, wordBreak: "break-word" },
  entryMeta: { display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "#8a7f6e", marginTop: 5 },
  miniBtn: { width: 30, height: 30, borderRadius: 8, border: "1px solid #efe6d6", background: "#faf7f0", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },

  memoInput: { width: "100%", padding: 12, borderRadius: 10, border: "1.5px solid #e6dcc8", fontSize: 14 },

  segment: { display: "flex", gap: 4, background: "#ece3d2", padding: 4, borderRadius: 12, marginBottom: 16 },
  segBtn: { flex: 1, padding: "9px 0", border: "none", background: "transparent", borderRadius: 9, fontSize: 14, fontWeight: 600, color: "#8a7f6e", cursor: "pointer" },
  segBtnOn: { background: "#fff", color: "#1F5C4D", boxShadow: "0 2px 6px rgba(0,0,0,.06)" },

  statHero: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #efe6d6", marginBottom: 14 },
  alert: { display: "flex", alignItems: "center", gap: 10, background: "#fdeee9", border: "1px solid #f5d6cb", borderRadius: 12, padding: "12px 16px", fontSize: 13.5, color: "#7a4035", marginBottom: 14, lineHeight: 1.5 },

  progressTrack: { width: "100%", height: 9, background: "#ece3d2", borderRadius: 5, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 5, transition: "width .4s ease" },

  subjRow: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "#faf7f0", borderRadius: 10, border: "1px solid #efe6d6" },
  dot: { width: 14, height: 14, borderRadius: "50%", flexShrink: 0 },

  teacherCard: { background: "#eef6f1", borderRadius: 16, padding: 18, border: "1px solid #c9e2d4", borderLeft: "4px solid #1F5C4D", marginTop: 4, marginBottom: 14 },
  teacherHead: { display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 700, color: "#1F5C4D", marginBottom: 12 },
};
