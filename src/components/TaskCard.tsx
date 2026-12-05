'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Sparkles,
  Star,
  RefreshCw,
  Trash2,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AGENT_PROFILES } from '@/lib/agents';
import { WorkTask } from '@/lib/types';

interface TaskCardProps {
  task: WorkTask;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onToggleFocus: (taskId: string) => void;
  onApprove: (taskId: string) => void;
  onComplete: (taskId: string) => void;
  onRequestRevision: (taskId: string, note: string) => Promise<void>;
  onDelete: (taskId: string) => void;
  onCopyText: (text: string, label?: string) => void;
  defaultExpanded?: boolean;
}

export function TaskCard({
  task,
  onToggleSubtask,
  onToggleFocus,
  onApprove,
  onComplete,
  onRequestRevision,
  onDelete,
  onCopyText,
  defaultExpanded = false,
}: TaskCardProps) {
  const [expanded, setExpanded] = useState(
    defaultExpanded || task.status === 'awaiting_approval'
  );
  const [revising, setRevising] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [submittingRevision, setSubmittingRevision] = useState(false);

  const agent = AGENT_PROFILES[task.assignedAgent];

  const statusLabel: Record<WorkTask['status'], string> = {
    inbox: '접수됨',
    triaging: '총괄 비서 배정 중',
    working: '진행 중',
    awaiting_approval: '승인 대기',
    approved: '승인 완료',
    completed: '마무리됨',
  };

  async function handleRevisionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!revisionNote.trim()) return;
    setSubmittingRevision(true);
    try {
      await onRequestRevision(task.id, revisionNote.trim());
      setRevisionNote('');
      setRevising(false);
    } finally {
      setSubmittingRevision(false);
    }
  }

  return (
    <article className="task-card" id={`task-card-${task.id}`}>
      <div className="task-top-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className="agent-pill"
            style={{
              backgroundColor: agent.softBgVar,
              color: agent.accentVar,
            }}
          >
            {agent.koreanTitle} · {agent.name.split(' ')[0]}
          </span>
          <span
            className={`status-tag ${
              task.status === 'awaiting_approval'
                ? 'approval'
                : task.status === 'completed' || task.status === 'approved'
                ? 'done'
                : ''
            }`}
          >
            {statusLabel[task.status]}
          </span>
          <span className="section-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={13} /> {task.estimatedMinutes}분 · {task.dueLabel}
          </span>
        </div>

        <button
          type="button"
          id={`btn-focus-toggle-${task.id}`}
          className="btn-ghost"
          onClick={() => onToggleFocus(task.id)}
          title="오늘의 집중 업무 3개에 포함/해제"
          style={{
            color: task.isFocusToday ? 'var(--amber-earth)' : 'var(--ink-muted)',
            fontWeight: task.isFocusToday ? 600 : 400,
          }}
        >
          <Star
            size={15}
            fill={task.isFocusToday ? 'currentColor' : 'none'}
          />
          {task.isFocusToday ? '오늘 집중' : '집중 지정'}
        </button>
      </div>

      <h3 className="task-title">{task.title}</h3>
      <p className="task-summary">{task.summary}</p>

      {task.calmTip && (
        <div className="calm-tip-bar">
          <strong style={{ color: 'var(--sage-deep)', marginRight: 6 }}>차분한 팁</strong>
          {task.calmTip}
        </div>
      )}

      {task.subtasks.length > 0 && (
        <div className="subtask-list">
          {task.subtasks.map((st) => (
            <div
              key={st.id}
              id={`subtask-${task.id}-${st.id}`}
              role="button"
              tabIndex={0}
              className={`subtask-row ${st.done ? 'done' : ''}`}
              onClick={() => onToggleSubtask(task.id, st.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleSubtask(task.id, st.id);
                }
              }}
            >
              <span className={`check-circle ${st.done ? 'checked' : ''}`}>
                {st.done && <Check size={12} strokeWidth={3} />}
              </span>
              <span>{st.title}</span>
            </div>
          ))}
        </div>
      )}

      {task.deliverable && (
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            id={`btn-expand-deliverable-${task.id}`}
            className="btn-ghost"
            onClick={() => setExpanded((prev) => !prev)}
            style={{ paddingLeft: 0 }}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>
              {expanded
                ? '비서가 준비한 초안 접기'
                : `비서 결과물 보기: ${task.deliverable.title}`}
            </span>
          </button>

          {expanded && (
            <div className="deliverable-sheet">
              <div className="deliverable-header">
                <div>
                  <div className="deliverable-title">{task.deliverable.title}</div>
                  {task.deliverable.subjectLine && (
                    <div className="section-meta" style={{ marginTop: 2 }}>
                      제목: {task.deliverable.subjectLine}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  id={`btn-copy-deliverable-${task.id}`}
                  className="btn-secondary"
                  onClick={() =>
                    onCopyText(
                      task.deliverable?.subjectLine
                        ? `${task.deliverable.subjectLine}\n\n${task.deliverable.content}`
                        : task.deliverable?.content || '',
                      '초안이 클립보드에 복사되었습니다'
                    )
                  }
                >
                  <Copy size={14} /> 복사하기
                </button>
              </div>

              <div className="deliverable-body">{task.deliverable.content}</div>

              {task.supervisorRationale && (
                <p className="section-meta" style={{ marginTop: 10 }}>
                  총괄 비서 메모: {task.supervisorRationale}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {revising && (
        <form onSubmit={handleRevisionSubmit} style={{ marginTop: 14 }}>
          <input
            type="text"
            id={`input-revision-${task.id}`}
            className="text-input"
            placeholder="예: 말투를 조금 더 친근하게 바꾸고 금요일 오전도 가능하다고 덧붙여줘"
            value={revisionNote}
            onChange={(e) => setRevisionNote(e.target.value)}
            disabled={submittingRevision}
          />
          <div className="action-row" style={{ marginTop: 8 }}>
            <button
              type="submit"
              id={`btn-submit-revision-${task.id}`}
              className="btn-primary"
              disabled={submittingRevision || !revisionNote.trim()}
            >
              <Sparkles size={14} />
              {submittingRevision ? '비서가 다시 다듬는 중…' : '비서에게 수정 맡기기'}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setRevising(false)}
            >
              취소
            </button>
          </div>
        </form>
      )}

      <div className="action-row">
        {task.status === 'awaiting_approval' && (
          <>
            <button
              type="button"
              id={`btn-approve-${task.id}`}
              className="btn-primary"
              onClick={() => onApprove(task.id)}
            >
              <CheckCircle2 size={15} /> 초안 승인하기
            </button>
            <button
              type="button"
              id={`btn-revise-open-${task.id}`}
              className="btn-secondary"
              onClick={() => setRevising((v) => !v)}
            >
              <RefreshCw size={14} /> 수정 요청
            </button>
          </>
        )}

        {task.status !== 'completed' && task.status !== 'awaiting_approval' && (
          <>
            <button
              type="button"
              id={`btn-complete-${task.id}`}
              className="btn-secondary"
              onClick={() => onComplete(task.id)}
            >
              <Check size={14} /> 조용히 완료 처리
            </button>
            <button
              type="button"
              id={`btn-revise-working-${task.id}`}
              className="btn-ghost"
              onClick={() => setRevising((v) => !v)}
            >
              <RefreshCw size={13} /> 초안 다시 요청
            </button>
          </>
        )}

        <button
          type="button"
          id={`btn-delete-${task.id}`}
          className="btn-ghost"
          onClick={() => onDelete(task.id)}
          style={{ marginLeft: 'auto', color: 'var(--ink-muted)' }}
          title="목록에서 비우기"
        >
          <Trash2 size={14} /> 비우기
        </button>
      </div>
    </article>
  );
}
