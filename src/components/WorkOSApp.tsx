'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Inbox,
  Users,
  CheckSquare,
  BarChart3,
  Settings,
  Leaf,
  Sparkles,
  RefreshCw,
  Send,
  Smartphone,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { AGENT_PROFILES, DEFAULT_SETTINGS, SPECIALIST_LIST } from '@/lib/agents';
import {
  appendRunRecord,
  deleteTaskFromDB,
  loadInitialWorkspace,
  resetWorkspaceToSeed,
  saveBriefing,
  saveSettings,
  saveTask,
  saveWeeklyReport,
} from '@/lib/storage';
import {
  AgentId,
  AgentRunRecord,
  MorningBriefing,
  WeeklyReportData,
  WorkOSSettings,
  WorkTask,
} from '@/lib/types';
import {
  buildClientFallbackMorning,
  buildClientFallbackOrchestration,
  buildClientFallbackWeekly,
} from '@/lib/client-fallback';
import { TaskCard } from './TaskCard';

type NavTab = 'today' | 'inbox' | 'agents' | 'approvals' | 'reports' | 'settings';

const QUICK_PROMPTS = [
  '클라이언트 박 이사님께 금요일 오전 미팅 자료 전달 메일 초안 정중하게 써줘',
  '오늘 오후에 무리하지 않고 끝낼 핵심 일 2개랑 휴식 포함 시간표 짜줘',
  '신규 프로젝트 킥오프 회의 메모 핵심 3줄과 다음 액션 아이템으로 정리해줘',
  '이번 주 내 에너지 소모가 큰 반복 업무 줄이는 점검 리포트 요약해줘',
];

export function WorkOSApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [hydrated, setHydrated] = useState(false);

  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [runs, setRuns] = useState<AgentRunRecord[]>([]);
  const [briefing, setBriefing] = useState<MorningBriefing | null>(null);
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReportData | null>(null);
  const [settings, setSettings] = useState<WorkOSSettings>(DEFAULT_SETTINGS);

  const [inboxInput, setInboxInput] = useState('');
  const [delegating, setDelegating] = useState(false);
  const [refreshingBriefing, setRefreshingBriefing] = useState(false);
  const [generatingWeekly, setGeneratingWeekly] = useState(false);
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<Exclude<AgentId, 'chief'> | 'all'>('all');

  const [serverAIStatus, setServerAIStatus] = useState<{
    googleConfigured: boolean;
    anthropicConfigured: boolean;
  }>({ googleConfigured: false, anthropicConfigured: false });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  useEffect(() => {
    let mounted = true;
    loadInitialWorkspace()
      .then((data) => {
        if (!mounted) return;
        setTasks(data.tasks);
        setRuns(data.runs);
        setBriefing(data.briefing);
        setSettings(data.settings);
        setWeeklyReport(data.weeklyReport);
        setHydrated(true);
      })
      .catch((err) => {
        console.error('Workspace load error:', err);
        setHydrated(true);
      });

    fetch('/api/status')
      .then((r) => r.json())
      .then((st) => {
        if (mounted) setServerAIStatus(st);
      })
      .catch(() => {});

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      mounted = false;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const focusTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.isFocusToday && t.status !== 'completed')
        .slice(0, settings.dailyFocusLimit || 3),
    [tasks, settings.dailyFocusLimit]
  );

  const approvalTasks = useMemo(
    () => tasks.filter((t) => t.status === 'awaiting_approval'),
    [tasks]
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed'),
    [tasks]
  );

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed' || t.status === 'approved'),
    [tasks]
  );

  const isLiveAIConnected = useMemo(() => {
    if (settings.provider === 'google') {
      return Boolean(serverAIStatus.googleConfigured || settings.customGoogleKey?.trim());
    }
    return Boolean(serverAIStatus.anthropicConfigured || settings.customAnthropicKey?.trim());
  }, [settings, serverAIStatus]);

  async function handleDelegateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = inboxInput.trim();
    if (!raw || delegating) return;

    setDelegating(true);
    const startedAt = Date.now();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let orc: any = null;
      let meta = {
        provider: 'intelligent-local' as AgentRunRecord['provider'],
        model: 'calm-local-orchestrator',
        durationMs: 180,
      };

      try {
        const res = await fetch('/api/orchestrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawInput: raw,
            userName: settings.userName,
            currentFocusCount: focusTasks.length,
            dailyFocusLimit: settings.dailyFocusLimit,
            provider: settings.provider,
            googleModel: settings.googleModel,
            anthropicModel: settings.anthropicModel,
            clientGoogleKey: settings.customGoogleKey,
            clientAnthropicKey: settings.customAnthropicKey,
          }),
        });
        const text = await res.text();
        const data = JSON.parse(text);
        if (res.ok && data?.result) {
          orc = data.result;
          meta = data.meta || meta;
        }
      } catch {
        // Gracefully use built-in calm local orchestrator when network/proxy intercepts POST
      }

      if (!orc) {
        orc = buildClientFallbackOrchestration(raw);
        meta.durationMs = Date.now() - startedAt;
      }

      const now = new Date().toISOString();
      const taskId = `task-${Date.now()}`;
      const canFocus =
        orc.priority === 'calm-focus' && focusTasks.length < (settings.dailyFocusLimit || 3);

      const newTask: WorkTask = {
        id: taskId,
        rawInput: raw,
        title: orc.title,
        summary: orc.summary,
        assignedAgent: orc.assignedAgent,
        supervisorRationale: orc.supervisorRationale,
        priority: orc.priority,
        status: orc.deliverable.requiresApproval ? 'awaiting_approval' : 'working',
        isFocusToday: canFocus,
        estimatedMinutes: orc.estimatedMinutes,
        dueLabel: orc.dueLabel,
        calmTip: orc.calmTip,
        subtasks: orc.subtasks.map((title: string, idx: number) => ({
          id: `st-${Date.now()}-${idx}`,
          title,
          done: false,
        })),
        deliverable: orc.deliverable,
        createdAt: now,
        updatedAt: now,
      };

      const chiefRun: AgentRunRecord = {
        id: `run-chief-${Date.now()}`,
        taskId,
        agentId: 'chief',
        provider: meta.provider,
        model: meta.model,
        action: '업무 분석 및 전문 비서 자동 배정',
        summary: orc.supervisorRationale,
        timestamp: now,
        durationMs: meta.durationMs,
      };

      const specialistRun: AgentRunRecord = {
        id: `run-spec-${Date.now() + 1}`,
        taskId,
        agentId: orc.assignedAgent,
        provider: meta.provider,
        model: meta.model,
        action: orc.deliverable.requiresApproval ? '초안 작성 및 승인 요청' : '실행 계획 수립 완료',
        summary: `${orc.deliverable.title} 작성을 마쳤습니다.`,
        timestamp: now,
      };

      await saveTask(newTask);
      await appendRunRecord(chiefRun);
      await appendRunRecord(specialistRun);

      setTasks((prev) => [newTask, ...prev]);
      setRuns((prev) => [specialistRun, chiefRun, ...prev]);
      setInboxInput('');

      const specialistName = AGENT_PROFILES[newTask.assignedAgent].koreanTitle;
      showToast(
        newTask.status === 'awaiting_approval'
          ? `${specialistName}가 초안을 작성해 승인 대기함에 올렸습니다`
          : `${specialistName}가 업무 정리와 실행 계획을 마쳤습니다`
      );
    } catch (err) {
      console.error(err);
      showToast('요청을 처리하는 중 잠시 문제가 생겼습니다. 다시 시도해 주세요.');
    } finally {
      setDelegating(false);
    }
  }

  async function handleToggleSubtask(taskId: string, subtaskId: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const updatedSubtasks = target.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, done: !st.done } : st
    );
    const updated: WorkTask = {
      ...target,
      subtasks: updatedSubtasks,
      updatedAt: new Date().toISOString(),
    };
    await saveTask(updated);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  }

  async function handleToggleFocus(taskId: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    if (!target.isFocusToday && focusTasks.length >= (settings.dailyFocusLimit || 3)) {
      showToast(`차분한 하루를 위해 오늘의 집중 업무는 최대 ${settings.dailyFocusLimit}개까지만 권해드려요.`);
      return;
    }
    const updated: WorkTask = {
      ...target,
      isFocusToday: !target.isFocusToday,
      updatedAt: new Date().toISOString(),
    };
    await saveTask(updated);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  }

  async function handleApproveTask(taskId: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const now = new Date().toISOString();
    const updated: WorkTask = {
      ...target,
      status: 'approved',
      deliverable: target.deliverable
        ? { ...target.deliverable, approvedAt: now }
        : undefined,
      updatedAt: now,
    };
    const approvalRun: AgentRunRecord = {
      id: `run-approve-${Date.now()}`,
      taskId,
      agentId: target.assignedAgent,
      provider: settings.provider,
      model: 'human-in-the-loop',
      action: '사용자 최종 승인 확정',
      summary: `"${target.title}" 초안이 승인되어 즉시 활용 가능한 상태가 되었습니다.`,
      timestamp: now,
    };
    await saveTask(updated);
    await appendRunRecord(approvalRun);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    setRuns((prev) => [approvalRun, ...prev]);
    showToast('초안이 승인되었습니다. 복사해서 바로 활용하세요.');
  }

  async function handleCompleteTask(taskId: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const updated: WorkTask = {
      ...target,
      status: 'completed',
      isFocusToday: false,
      updatedAt: new Date().toISOString(),
    };
    await saveTask(updated);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    showToast('업무 하나를 차분하게 마무리했습니다.');
  }

  async function handleRequestRevision(taskId: string, note: string) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let orc: any = null;
    let meta = {
      provider: 'intelligent-local' as AgentRunRecord['provider'],
      model: 'calm-local-orchestrator',
    };

    try {
      const res = await fetch('/api/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawInput: target.rawInput,
          revisionNote: note,
          existingDeliverable: target.deliverable?.content,
          userName: settings.userName,
          provider: settings.provider,
          googleModel: settings.googleModel,
          anthropicModel: settings.anthropicModel,
          clientGoogleKey: settings.customGoogleKey,
          clientAnthropicKey: settings.customAnthropicKey,
        }),
      });
      const text = await res.text();
      const data = JSON.parse(text);
      if (res.ok && data?.result) {
        orc = data.result;
        meta = data.meta || meta;
      }
    } catch {
      // Fallback cleanly
    }

    if (!orc) {
      orc = buildClientFallbackOrchestration(target.rawInput, note);
    }

    const now = new Date().toISOString();
    const updated: WorkTask = {
      ...target,
      summary: orc.summary,
      deliverable: {
        ...orc.deliverable,
        revisionNote: note,
      },
      status: 'awaiting_approval',
      updatedAt: now,
    };

    const revRun: AgentRunRecord = {
      id: `run-rev-${Date.now()}`,
      taskId,
      agentId: target.assignedAgent,
      provider: meta.provider,
      model: meta.model,
      action: '피드백 반영 재작성 완료',
      summary: `수정 요청("${note}")을 반영해 초안을 업데이트했습니다.`,
      timestamp: now,
    };

    await saveTask(updated);
    await appendRunRecord(revRun);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    setRuns((prev) => [revRun, ...prev]);
    showToast('비서가 피드백을 반영해 초안을 새로 다듬었습니다.');
  }

  async function handleDeleteTask(taskId: string) {
    await deleteTaskFromDB(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    showToast('목록에서 조용히 비웠습니다.');
  }

  async function handleRefreshMorningBriefing() {
    setRefreshingBriefing(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let briefingPayload: any = null;
      try {
        const res = await fetch('/api/briefing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'morning',
            tasks,
            userName: settings.userName,
            provider: settings.provider,
            googleModel: settings.googleModel,
            anthropicModel: settings.anthropicModel,
            clientGoogleKey: settings.customGoogleKey,
            clientAnthropicKey: settings.customAnthropicKey,
          }),
        });
        const text = await res.text();
        const data = JSON.parse(text);
        if (res.ok && data?.briefing) {
          briefingPayload = data.briefing;
        }
      } catch {
        // Clean local fallback
      }

      if (!briefingPayload) {
        briefingPayload = buildClientFallbackMorning(tasks, settings.userName);
      }

      const nextBriefing: MorningBriefing = {
        dateKey: new Date().toISOString().slice(0, 10),
        ...briefingPayload,
        updatedAt: new Date().toISOString(),
      };
      await saveBriefing(nextBriefing);
      setBriefing(nextBriefing);
      showToast('오늘의 아침 브리핑을 새로 정돈했습니다.');
    } finally {
      setRefreshingBriefing(false);
    }
  }

  async function handleGenerateWeeklyReport() {
    setGeneratingWeekly(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let weeklyPayload: any = null;
      try {
        const res = await fetch('/api/briefing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'weekly',
            tasks,
            userName: settings.userName,
            provider: settings.provider,
            googleModel: settings.googleModel,
            anthropicModel: settings.anthropicModel,
            clientGoogleKey: settings.customGoogleKey,
            clientAnthropicKey: settings.customAnthropicKey,
          }),
        });
        const text = await res.text();
        const data = JSON.parse(text);
        if (res.ok && data?.weekly) {
          weeklyPayload = data.weekly;
        }
      } catch {
        // Clean local fallback
      }

      if (!weeklyPayload) {
        weeklyPayload = buildClientFallbackWeekly(tasks);
      }

      const agentHighlights = SPECIALIST_LIST.map((ag) => {
        const agentId = ag.id as Exclude<AgentId, 'chief'>;
        const count = tasks.filter((t) => t.assignedAgent === agentId).length;
        return {
          agentId,
          count,
          note: `${ag.koreanTitle} ${count}건 분담`,
        };
      });

      const report: WeeklyReportData = {
        weekLabel: `${new Date().getMonth() + 1}월 주간 차분함 리포트`,
        calmScore: weeklyPayload.calmScore,
        summary: weeklyPayload.summary,
        wins: weeklyPayload.wins,
        agentHighlights,
        nextWeekGentleGoal: weeklyPayload.nextWeekGentleGoal,
        generatedAt: new Date().toISOString(),
      };
      await saveWeeklyReport(report);
      setWeeklyReport(report);
      showToast('리포트 비서 지안이 주간 회고 리포트를 작성했습니다.');
    } finally {
      setGeneratingWeekly(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await saveSettings(settings);
    showToast('비서실 환경설정이 저장되었습니다.');
  }

  async function handleCopyText(text: string, label = '복사되었습니다') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast('클립보드 복사를 지원하지 않는 환경입니다.');
    }
  }

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'today', label: '오늘의 고요', shortLabel: '오늘', icon: <Sun size={18} />, badge: focusTasks.length },
    { id: 'inbox', label: '업무 접수함', shortLabel: '접수함', icon: <Inbox size={18} />, badge: activeTasks.length },
    { id: 'agents', label: '비서 팀 현황', shortLabel: '비서팀', icon: <Users size={18} /> },
    {
      id: 'approvals',
      label: '승인 대기함',
      shortLabel: '승인함',
      icon: <CheckSquare size={18} />,
      badge: approvalTasks.length || undefined,
    },
    { id: 'reports', label: '주간 리포트', shortLabel: '리포트', icon: <BarChart3 size={18} /> },
    { id: 'settings', label: 'AI 및 앱 설정', shortLabel: '설정', icon: <Settings size={18} /> },
  ];

  if (!hydrated) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--ink-secondary)',
          fontSize: '0.95rem',
        }}
      >
        비서실의 창문을 조용히 여는 중입니다…
      </div>
    );
  }

  return (
    <div className="workos-shell">
      {/* Desktop Sidebar */}
      <aside className="desktop-sidebar" aria-label="주 메뉴">
        <div>
          <div className="brand-lockup">
            <div className="brand-mark">
              <Leaf size={20} />
            </div>
            <div>
              <div className="brand-title">WorkOS</div>
              <div className="brand-subtitle">차분한 AI 비서실</div>
            </div>
          </div>

          <nav className="nav-stack">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                id={`desktop-nav-${item.id}`}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="nav-item-left">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="ai-engine-chip">
            <div>
              <span className={`status-dot ${isLiveAIConnected ? 'live' : 'local'}`} />
              <strong>{settings.provider === 'google' ? 'Gemini 메인' : 'Claude 보조'}</strong>
            </div>
            <span style={{ color: 'var(--ink-muted)', fontSize: '0.74rem' }}>
              {isLiveAIConnected ? '실시간 연결' : '스마트 로컬 모드'}
            </span>
          </div>
          <p className="section-meta" style={{ fontSize: '0.75rem', lineHeight: 1.45 }}>
            총괄 비서 서연 외 4명의 전문 비서가 대기 중입니다.
          </p>
        </div>
      </aside>

      {/* Mobile Sticky Top Header */}
      <header className="mobile-top-bar">
        <div className="brand-lockup">
          <div className="brand-mark" style={{ width: 32, height: 32, borderRadius: 10 }}>
            <Leaf size={17} />
          </div>
          <div>
            <div className="brand-title" style={{ fontSize: '1.05rem' }}>
              WorkOS
            </div>
            <div className="brand-subtitle">
              {settings.provider === 'google' ? 'Gemini 비서실' : 'Claude 비서실'}
            </div>
          </div>
        </div>

        <button
          type="button"
          id="mobile-quick-approval-pill"
          className="btn-secondary"
          style={{ padding: '6px 12px', fontSize: '0.78rem' }}
          onClick={() => setActiveTab(approvalTasks.length > 0 ? 'approvals' : 'inbox')}
        >
          {approvalTasks.length > 0 ? `승인 대기 ${approvalTasks.length}건` : '+ 새 업무 위임'}
        </button>
      </header>

      {/* Main Content Stage */}
      <main className="main-stage">
        <div className="stage-inner">
          {/* 1. TODAY VIEW */}
          {activeTab === 'today' && (
            <section aria-labelledby="heading-today">
              <div className="page-header">
                <div className="eyebrow">Calm Sanctuary · 오늘의 중심</div>
                <h1 id="heading-today" className="editorial-h1">
                  {settings.userName}님, 오늘도 가장 중요한 세 가지만 남겼어요
                </h1>
                <p className="editorial-lead">
                  쏟아지는 할 일은 총괄 비서 서연에게 던져두고, 비서들이 준비해 둔 초안을 가볍게 살펴보세요.
                </p>
              </div>

              {briefing && (
                <div className="briefing-sanctuary">
                  <div className="briefing-top">
                    <span className="mind-weather-tag">
                      <Sparkles size={14} /> {briefing.weatherOfMind}
                    </span>
                    <button
                      type="button"
                      id="btn-refresh-briefing"
                      className="btn-ghost"
                      onClick={handleRefreshMorningBriefing}
                      disabled={refreshingBriefing}
                    >
                      <RefreshCw size={14} className={refreshingBriefing ? 'working-pulse' : ''} />
                      {refreshingBriefing ? '브리핑 정돈 중…' : '아침 브리핑 새로고침'}
                    </button>
                  </div>

                  <p className="briefing-quote">“{briefing.greeting}”</p>
                  <p className="briefing-sub">{briefing.focusIntent}</p>
                  <p
                    className="section-meta"
                    style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line-hairline)' }}
                  >
                    {briefing.gentleReminder} — <em>{briefing.generatedBy}</em>
                  </p>
                </div>
              )}

              {/* Quick Delegation Composer right on Today */}
              <form className="composer-box" onSubmit={handleDelegateSubmit}>
                <textarea
                  id="today-delegate-input"
                  className="composer-textarea"
                  placeholder="머릿속을 어지럽히는 일을 말하듯 적어주세요. 총괄 비서 서연이 알맞은 전문 비서에게 나누어 초안까지 준비해 둡니다…"
                  value={inboxInput}
                  onChange={(e) => setInboxInput(e.target.value)}
                  disabled={delegating}
                />
                <div className="composer-footer">
                  <div className="prompt-chips">
                    {QUICK_PROMPTS.slice(0, 2).map((qp, idx) => (
                      <button
                        key={idx}
                        type="button"
                        id={`quick-chip-today-${idx}`}
                        className="prompt-chip"
                        onClick={() => setInboxInput(qp)}
                      >
                        + {qp.slice(0, 22)}…
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    id="btn-delegate-today"
                    className="btn-primary"
                    disabled={delegating || !inboxInput.trim()}
                  >
                    <Send size={15} />
                    {delegating ? '비서 팀이 분담 중…' : '비서에게 맡기기'}
                  </button>
                </div>
              </form>

              <div className="section-bar">
                <h2 className="section-title">
                  오늘의 집중 업무 ({focusTasks.length}/{settings.dailyFocusLimit})
                </h2>
                <span className="section-meta">하루 최대 {settings.dailyFocusLimit}개 원칙</span>
              </div>

              {focusTasks.length === 0 ? (
                <div className="calm-card" style={{ textAlign: 'center', padding: '36px 20px' }}>
                  <p style={{ fontWeight: 600, marginBottom: 6 }}>
                    오늘 집중할 업무가 비어 있습니다.
                  </p>
                  <p className="section-meta">
                    위 입력창에 할 일을 맡기거나 접수함에서 별표(집중 지정)를 눌러 최대 3개만 골라보세요.
                  </p>
                </div>
              ) : (
                <div className="task-list">
                  {focusTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggleSubtask={handleToggleSubtask}
                      onToggleFocus={handleToggleFocus}
                      onApprove={handleApproveTask}
                      onComplete={handleCompleteTask}
                      onRequestRevision={handleRequestRevision}
                      onDelete={handleDeleteTask}
                      onCopyText={handleCopyText}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 2. INBOX & AUTO-DISPATCH VIEW */}
          {activeTab === 'inbox' && (
            <section aria-labelledby="heading-inbox">
              <div className="page-header">
                <div className="eyebrow">Supervisor Triage · 업무 접수함</div>
                <h1 id="heading-inbox" className="editorial-h1">
                  생각나는 대로 적으면 비서 팀이 알아서 나눕니다
                </h1>
                <p className="editorial-lead">
                  총괄 비서 서연이 업무 성격을 파악해 일정(시우)·문서(하린)·메시지(도윤)·리포트(지안) 비서에게 즉시 배정합니다.
                </p>
              </div>

              <form className="composer-box" onSubmit={handleDelegateSubmit}>
                <textarea
                  id="inbox-delegate-input"
                  className="composer-textarea"
                  placeholder="예: 내일 오전 팀 회의 아젠다 3가지 정리해주고 참석자 안내 메시지 초안도 써줘"
                  value={inboxInput}
                  onChange={(e) => setInboxInput(e.target.value)}
                  disabled={delegating}
                />
                <div className="composer-footer">
                  <div className="prompt-chips">
                    {QUICK_PROMPTS.map((qp, idx) => (
                      <button
                        key={idx}
                        type="button"
                        id={`quick-chip-inbox-${idx}`}
                        className="prompt-chip"
                        onClick={() => setInboxInput(qp)}
                      >
                        예시 {idx + 1} 넣기
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    id="btn-delegate-inbox"
                    className="btn-primary"
                    disabled={delegating || !inboxInput.trim()}
                  >
                    <Sparkles size={15} />
                    {delegating ? '총괄 비서가 분석·배정 중…' : '자동 분배 및 초안 생성'}
                  </button>
                </div>
              </form>

              <div className="section-bar">
                <h2 className="section-title">전체 진행 및 대기 업무 ({activeTasks.length})</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`prompt-chip ${selectedAgentFilter === 'all' ? 'active' : ''}`}
                    style={
                      selectedAgentFilter === 'all'
                        ? { background: 'var(--sage-deep)', color: '#fff' }
                        : undefined
                    }
                    onClick={() => setSelectedAgentFilter('all')}
                  >
                    전체
                  </button>
                  {SPECIALIST_LIST.map((ag) => (
                    <button
                      key={ag.id}
                      type="button"
                      className="prompt-chip"
                      style={
                        selectedAgentFilter === ag.id
                          ? { background: 'var(--sage-deep)', color: '#fff' }
                          : undefined
                      }
                      onClick={() =>
                        setSelectedAgentFilter(ag.id as Exclude<AgentId, 'chief'>)
                      }
                    >
                      {ag.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="task-list">
                {tasks
                  .filter((t) =>
                    selectedAgentFilter === 'all' ? true : t.assignedAgent === selectedAgentFilter
                  )
                  .map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggleSubtask={handleToggleSubtask}
                      onToggleFocus={handleToggleFocus}
                      onApprove={handleApproveTask}
                      onComplete={handleCompleteTask}
                      onRequestRevision={handleRequestRevision}
                      onDelete={handleDeleteTask}
                      onCopyText={handleCopyText}
                    />
                  ))}
              </div>
            </section>
          )}

          {/* 3. AGENT TEAM ROSTER & RUN LOGS */}
          {activeTab === 'agents' && (
            <section aria-labelledby="heading-agents">
              <div className="page-header">
                <div className="eyebrow">Supervisor & Specialist Crew · 비서 팀</div>
                <h1 id="heading-agents" className="editorial-h1">
                  나를 대신해 움직이는 5명의 전담 비서실
                </h1>
                <p className="editorial-lead">
                  GitHub 프로덕션 멀티에이전트 아키텍처의 표준인 1단계 Supervisor 패턴으로 설계되어 비서끼리 혼선 없이 명료하게 일합니다.
                </p>
              </div>

              {/* Chief Supervisor Highlight */}
              <div className="calm-card" style={{ marginBottom: 18, background: 'var(--bg-warm-card)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span
                    className="agent-pill"
                    style={{ background: 'var(--sage-mist)', color: 'var(--sage-deep)' }}
                  >
                    Supervisor · {AGENT_PROFILES.chief.koreanTitle}
                  </span>
                  <span className="section-meta">{AGENT_PROFILES.chief.englishRole}</span>
                </div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: 4 }}>
                  {AGENT_PROFILES.chief.name}
                </h2>
                <p className="task-summary" style={{ marginBottom: 10 }}>
                  {AGENT_PROFILES.chief.motto}
                </p>
                <div className="prompt-chips">
                  {AGENT_PROFILES.chief.capabilities.map((c) => (
                    <span key={c} className="prompt-chip">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="two-col-grid" style={{ marginBottom: 28 }}>
                {SPECIALIST_LIST.map((agent) => {
                  const agentTasks = tasks.filter((t) => t.assignedAgent === agent.id);
                  const pendingCount = agentTasks.filter((t) => t.status !== 'completed').length;
                  return (
                    <div key={agent.id} className="calm-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                        <span
                          className="agent-pill"
                          style={{ background: agent.softBgVar, color: agent.accentVar }}
                        >
                          {agent.koreanTitle}
                        </span>
                        <span className="status-tag">담당 {pendingCount}건</span>
                      </div>
                      <h3 style={{ fontSize: '1.06rem', fontWeight: 600, marginBottom: 4 }}>
                        {agent.name}
                      </h3>
                      <p className="task-summary">{agent.motto}</p>
                      <div className="prompt-chips" style={{ marginBottom: 12 }}>
                        {agent.capabilities.map((cap) => (
                          <span key={cap} className="prompt-chip">
                            {cap}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        id={`btn-view-agent-tasks-${agent.id}`}
                        className="btn-secondary"
                        onClick={() => {
                          setSelectedAgentFilter(agent.id as Exclude<AgentId, 'chief'>);
                          setActiveTab('inbox');
                        }}
                      >
                        이 비서의 업무 보기 ({agentTasks.length})
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="section-bar">
                <h2 className="section-title">투명한 비서 실행 기록 (Audit Trail)</h2>
                <span className="section-meta">최근 {runs.length}건의 활동</span>
              </div>

              <div className="run-timeline">
                {runs.slice(0, 12).map((run) => {
                  const ag = AGENT_PROFILES[run.agentId];
                  return (
                    <div key={run.id} className="run-entry">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <strong style={{ color: ag.accentVar }}>{ag.name.split(' ')[0]}</strong>
                          <span>· {run.action}</span>
                        </div>
                        <p style={{ color: 'var(--ink-secondary)' }}>{run.summary}</p>
                      </div>
                      <span className="section-meta" style={{ whiteSpace: 'nowrap', fontSize: '0.74rem' }}>
                        {run.model.slice(0, 18)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4. HUMAN-IN-THE-LOOP APPROVALS */}
          {activeTab === 'approvals' && (
            <section aria-labelledby="heading-approvals">
              <div className="page-header">
                <div className="eyebrow">Human-in-the-Loop Gate · 승인 대기함</div>
                <h1 id="heading-approvals" className="editorial-h1">
                  비서가 초안을 썼어요. 가볍게 읽고 결정만 해주세요
                </h1>
                <p className="editorial-lead">
                  이메일·메시지나 중요한 문서는 절대 비서가 마음대로 외부로 내보내지 않습니다. 검토 후 승인하거나 수정 방향만 한 줄로 일러주세요.
                </p>
              </div>

              {approvalTasks.length === 0 ? (
                <div className="calm-card" style={{ textAlign: 'center', padding: '44px 22px' }}>
                  <ShieldCheck
                    size={32}
                    style={{ color: 'var(--sage-deep)', margin: '0 auto 10px' }}
                  />
                  <h2 style={{ fontSize: '1.08rem', fontWeight: 600, marginBottom: 6 }}>
                    승인을 기다리는 초안이 모두 정리되었습니다
                  </h2>
                  <p className="section-meta">
                    마음 편히 쉬시거나 접수함에 새로운 메시지·문서 작성을 맡겨보세요.
                  </p>
                </div>
              ) : (
                <div className="task-list">
                  {approvalTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      defaultExpanded
                      onToggleSubtask={handleToggleSubtask}
                      onToggleFocus={handleToggleFocus}
                      onApprove={handleApproveTask}
                      onComplete={handleCompleteTask}
                      onRequestRevision={handleRequestRevision}
                      onDelete={handleDeleteTask}
                      onCopyText={handleCopyText}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 5. PROGRESS & WEEKLY REPORT */}
          {activeTab === 'reports' && (
            <section aria-labelledby="heading-reports">
              <div className="page-header">
                <div className="eyebrow">Calm Reflection · 주간 리포트</div>
                <h1 id="heading-reports" className="editorial-h1">
                  숫자에 쫓기지 않고 돌아보는 나의 한 주
                </h1>
                <p className="editorial-lead">
                  얼마나 바빴는지가 아니라, 비서 팀과 함께 얼마나 평온하게 중요한 일을 지켰는지 점검합니다.
                </p>
              </div>

              <div className="metric-strip">
                <div className="metric-tile">
                  <div className="metric-value">{completedTasks.length}건</div>
                  <div className="metric-label">승인 및 완료한 일</div>
                </div>
                <div className="metric-tile">
                  <div className="metric-value">{approvalTasks.length}건</div>
                  <div className="metric-label">검토 대기 초안</div>
                </div>
                <div className="metric-tile">
                  <div className="metric-value">{weeklyReport?.calmScore ?? 88}점</div>
                  <div className="metric-label">주간 차분함 균형 지수</div>
                </div>
              </div>

              <div className="calm-card" style={{ marginBottom: 22 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                      {weeklyReport?.weekLabel || '이번 주 비서실 종합 회고'}
                    </h2>
                    <p className="section-meta">리포트 비서 지안 작성</p>
                  </div>
                  <button
                    type="button"
                    id="btn-generate-weekly-report"
                    className="btn-primary"
                    onClick={handleGenerateWeeklyReport}
                    disabled={generatingWeekly}
                  >
                    <Sparkles size={15} />
                    {generatingWeekly ? '주간 흐름 분석 중…' : 'AI 주간 리포트 생성'}
                  </button>
                </div>

                {weeklyReport ? (
                  <div>
                    <p style={{ fontSize: '0.96rem', marginBottom: 16, lineHeight: 1.7 }}>
                      {weeklyReport.summary}
                    </p>
                    <div className="deliverable-sheet" style={{ marginBottom: 14 }}>
                      <div className="deliverable-title" style={{ marginBottom: 8 }}>
                        이번 주 의미 있는 진전
                      </div>
                      <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {weeklyReport.wins.map((w, i) => (
                          <li key={i} style={{ fontSize: '0.89rem' }}>
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="calm-tip-bar">
                      <strong style={{ color: 'var(--sage-deep)', marginRight: 6 }}>
                        다음 주 가벼운 제안
                      </strong>
                      {weeklyReport.nextWeekGentleGoal}
                    </div>
                  </div>
                ) : (
                  <p className="section-meta">
                    오른쪽 위 ‘AI 주간 리포트 생성’ 버튼을 누르면 현재 업무 기록을 바탕으로 지안이 맞춤형 주간 회고를 작성해 드립니다.
                  </p>
                )}
              </div>

              <div className="section-bar">
                <h2 className="section-title">비서별 분담 현황</h2>
              </div>
              <div className="two-col-grid">
                {SPECIALIST_LIST.map((ag) => {
                  const totalForAgent = tasks.filter((t) => t.assignedAgent === ag.id).length;
                  const doneForAgent = tasks.filter(
                    (t) =>
                      t.assignedAgent === ag.id &&
                      (t.status === 'completed' || t.status === 'approved')
                  ).length;
                  return (
                    <div key={ag.id} className="calm-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong>{ag.koreanTitle} ({ag.name.split(' ')[0]})</strong>
                        <span className="section-meta">
                          완료 {doneForAgent} / 총 {totalForAgent}건
                        </span>
                      </div>
                      <div
                        style={{
                          height: 8,
                          borderRadius: 99,
                          background: 'var(--bg-subtle)',
                          overflow: 'hidden',
                          marginTop: 8,
                        }}
                      >
                        <div
                          style={{
                            width: `${
                              totalForAgent === 0
                                ? 20
                                : Math.round((doneForAgent / totalForAgent) * 100)
                            }%`,
                            height: '100%',
                            background: ag.accentVar,
                            borderRadius: 99,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 6. SETTINGS & MOBILE PWA GUIDE */}
          {activeTab === 'settings' && (
            <section aria-labelledby="heading-settings">
              <div className="page-header">
                <div className="eyebrow">AI Engine & Mobile PWA · 설정</div>
                <h1 id="heading-settings" className="editorial-h1">
                  Gemini 중심 AI 연결 및 휴대폰 앱 설치
                </h1>
                <p className="editorial-lead">
                  메인 AI로 선택한 Google Gemini를 기본으로 사용하며, 언제든 Claude로 전환할 수 있습니다.
                </p>
              </div>

              <form className="calm-card" onSubmit={handleSaveSettings} style={{ marginBottom: 20 }}>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 16 }}>
                  AI 두뇌 및 차분함 기준 설정
                </h2>

                <div className="two-col-grid">
                  <div className="field-group">
                    <label htmlFor="input-user-name" className="field-label">
                      비서들이 부를 호칭
                    </label>
                    <input
                      id="input-user-name"
                      type="text"
                      className="text-input"
                      value={settings.userName}
                      onChange={(e) => setSettings({ ...settings, userName: e.target.value })}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="select-focus-limit" className="field-label">
                      하루 집중 업무 상한선
                    </label>
                    <select
                      id="select-focus-limit"
                      className="select-input"
                      value={settings.dailyFocusLimit}
                      onChange={(e) =>
                        setSettings({ ...settings, dailyFocusLimit: Number(e.target.value) })
                      }
                    >
                      <option value={2}>하루 2개 (아주 여유로운 호흡)</option>
                      <option value={3}>하루 3개 (권장 · 차분한 집중)</option>
                      <option value={4}>하루 4개</option>
                    </select>
                  </div>
                </div>

                <div className="two-col-grid">
                  <div className="field-group">
                    <label htmlFor="select-ai-provider" className="field-label">
                      메인 AI 엔진 선택
                    </label>
                    <select
                      id="select-ai-provider"
                      className="select-input"
                      value={settings.provider}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          provider: e.target.value as WorkOSSettings['provider'],
                        })
                      }
                    >
                      <option value="google">Google Gemini (메인 추천)</option>
                      <option value="anthropic">Anthropic Claude</option>
                    </select>
                    <span className="field-hint">
                      서버 환경변수 상태: Gemini {serverAIStatus.googleConfigured ? '연결됨' : '미설정'} ·
                      Claude {serverAIStatus.anthropicConfigured ? '연결됨' : '미설정'}
                    </span>
                  </div>

                  <div className="field-group">
                    <label htmlFor="select-gemini-model" className="field-label">
                      Gemini 세부 모델
                    </label>
                    <select
                      id="select-gemini-model"
                      className="select-input"
                      value={settings.googleModel}
                      onChange={(e) => setSettings({ ...settings, googleModel: e.target.value })}
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash (빠르고 정교함)</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro (깊은 추론 및 문서)</option>
                    </select>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="input-gemini-key" className="field-label">
                    (선택) 개인 기기용 Gemini API 키 직접 입력
                  </label>
                  <input
                    id="input-gemini-key"
                    type="password"
                    className="text-input"
                    placeholder="Vercel 서버 환경변수(GOOGLE_GENERATIVE_AI_API_KEY) 설정 시 비워두셔도 됩니다"
                    value={settings.customGoogleKey || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, customGoogleKey: e.target.value })
                    }
                  />
                  <span className="field-hint">
                    입력 시 이 휴대폰/브라우저의 로컬 저장소(IndexedDB)에만 보관되며 비서 호출 시에만 사용됩니다.
                  </span>
                </div>

                <div className="action-row">
                  <button type="submit" id="btn-save-settings" className="btn-primary">
                    설정 저장하기
                  </button>
                  <button
                    type="button"
                    id="btn-reset-demo"
                    className="btn-ghost"
                    onClick={async () => {
                      const fresh = await resetWorkspaceToSeed();
                      setTasks(fresh.tasks);
                      setRuns(fresh.runs);
                      setBriefing(fresh.briefing);
                      setWeeklyReport(null);
                      showToast('초기 예시 데이터로 깔끔하게 되돌렸습니다.');
                    }}
                  >
                    <RotateCcw size={14} /> 예시 데이터 초기화
                  </button>
                </div>
              </form>

              {/* Mobile PWA Install Card */}
              <div className="calm-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <Smartphone size={20} style={{ color: 'var(--sage-deep)' }} />
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
                    휴대폰 홈 화면에 앱처럼 설치하는 법
                  </h2>
                </div>
                <p className="task-summary">
                  WorkOS는 별도 앱스토어 심사 없이 아이폰과 갤럭시에서 전체 화면 네이티브 앱(PWA)으로 작동합니다.
                </p>

                {deferredInstallPrompt && (
                  <button
                    type="button"
                    id="btn-install-pwa"
                    className="btn-primary"
                    style={{ marginBottom: 14 }}
                    onClick={async () => {
                      deferredInstallPrompt.prompt();
                      await deferredInstallPrompt.userChoice;
                      setDeferredInstallPrompt(null);
                    }}
                  >
                    이 기기에 WorkOS 앱 바로 설치하기
                  </button>
                )}

                <div className="deliverable-sheet">
                  <p style={{ fontSize: '0.87rem', marginBottom: 8 }}>
                    <strong>iPhone (Safari)</strong>: 하단 <strong>공유 버튼(□↑)</strong> 탭 →{' '}
                    <strong>‘홈 화면에 추가’</strong> 선택
                  </p>
                  <p style={{ fontSize: '0.87rem' }}>
                    <strong>Android (Chrome)</strong>: 우측 상단 <strong>메뉴(⋮)</strong> 탭 →{' '}
                    <strong>‘앱 설치’</strong> 또는 <strong>‘홈 화면에 추가’</strong> 선택
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="모바일 하단 메뉴">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            id={`mobile-nav-${item.id}`}
            className={`mobile-tab ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.shortLabel}</span>
            {item.id === 'approvals' && approvalTasks.length > 0 && (
              <span className="mobile-tab-dot">{approvalTasks.length}</span>
            )}
          </button>
        ))}
      </nav>

      {toastMessage && (
        <div className="calm-toast" role="status" aria-live="polite">
          <Sparkles size={15} />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
