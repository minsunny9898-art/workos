'use server';

import { generateText, Output } from 'ai';
import { z } from 'zod';
import { resolveLanguageModel } from '@/lib/ai-provider';
import { AIProvider, WorkTask } from '@/lib/types';

const OrchestrationSchema = z.object({
  title: z.string().describe('단정하고 명확한 업무 제목 (25자 이내 한국어)'),
  summary: z.string().describe('비서가 이 일을 어떻게 처리했는지 차분한 한 줄 요약'),
  assignedAgent: z
    .enum(['schedule', 'docs', 'comms', 'insights'])
    .describe('전문 비서 ID: 일정/우선순위(schedule), 문서/메모(docs), 이메일/메시지(comms), 리포트/회고(insights)'),
  supervisorRationale: z
    .string()
    .describe('총괄 비서 서연이 왜 이 전문 비서에게 배정했는지 설명'),
  priority: z
    .enum(['calm-focus', 'steady', 'gentle'])
    .describe('긴급도 대신 차분한 우선순위: 오늘 집중(calm-focus), 차분히 진행(steady), 여유 있게(gentle)'),
  estimatedMinutes: z.number().min(5).max(180),
  dueLabel: z.string().describe('예: 오늘 오후, 내일 오전, 이번 주 금요일 등 부드러운 기한 표현'),
  calmTip: z.string().describe('사용자의 부담을 덜어주는 다정하고 실용적인 조언 한 문장'),
  subtasks: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe('실행 가능한 작은 단계 2~4개'),
  deliverable: z.object({
    kind: z.enum(['schedule_plan', 'document_note', 'message_draft', 'insight_summary']),
    title: z.string(),
    recipientOrContext: z.string().optional(),
    subjectLine: z.string().optional(),
    content: z.string().describe('전문 비서가 실제로 완성한 고품질 초안 본문 (이메일 전문, 정리된 문서, 시간표 등)'),
    keyPoints: z.array(z.string()).min(2).max(4),
    requiresApproval: z
      .boolean()
      .describe('외부 발송 메시지나 주요 문서는 true로 설정해 사람의 승인을 거치도록 함'),
  }),
});

const BriefingSchema = z.object({
  greeting: z.string().describe('차분하고 다정한 아침/하루 인사 한 문장'),
  weatherOfMind: z.string().describe('오늘 업무 밀도를 날씨나 자연의 결로 표현'),
  focusIntent: z.string().describe('오늘 하루 어떤 리듬으로 임하면 좋을지 안내하는 문장'),
  topThreeIds: z.array(z.string()).max(3).describe('가장 먼저 살피면 좋을 최대 3개의 업무 ID'),
  gentleReminder: z.string().describe('조급함을 내려놓게 해주는 짧은 격려 문장'),
});

const WeeklySchema = z.object({
  calmScore: z.number().min(60).max(100).describe('이번 주 차분함 및 균형 지수 (60~100)'),
  summary: z.string().describe('이번 주 전체 흐름에 대한 따뜻한 총평 (2~3문장)'),
  wins: z.array(z.string()).min(2).max(4).describe('사용자와 비서 팀이 함께 해낸 의미 있는 성취들'),
  nextWeekGentleGoal: z.string().describe('다음 주에 무리 없이 실천할 작은 리듬 제안 한 문장'),
});

export function buildLocalOrchestration(rawInput: string, revisionNote?: string) {
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  const isComms = /메일|이메일|답장|연락|메시지|카톡|문자|거절|회신|안내|전달|팀장|이사|대표|고객/.test(lower);
  const isSchedule = /일정|시간|캘린더|약속|미팅|오늘|내일|우선순위|계획|루틴|스케줄|마감/.test(lower) && !isComms;
  const isInsights = /리포트|주간|분석|점검|통계|지출|회고|브리핑|현황|요약본/.test(lower);

  let assignedAgent: 'schedule' | 'docs' | 'comms' | 'insights' = 'docs';
  if (isComms) assignedAgent = 'comms';
  else if (isSchedule) assignedAgent = 'schedule';
  else if (isInsights) assignedAgent = 'insights';

  const shortTitle =
    text.length > 26 ? `${text.slice(0, 25).trim()}… 정리` : `${text} 처리`;

  const revisionPrefix = revisionNote
    ? `[반영된 수정 요청: ${revisionNote}]\n\n`
    : '';

  if (assignedAgent === 'comms') {
    return {
      title: shortTitle,
      summary: '상대방을 배려하면서도 핵심 용건을 분명하게 전하는 메시지 초안을 작성했습니다.',
      assignedAgent,
      supervisorRationale:
        '대외 소통 및 메시지 작성 업무이므로 이메일·메시지 비서(도윤)에게 배정하고, 발송 전 승인 대기함으로 연결했습니다.',
      priority: 'calm-focus' as const,
      estimatedMinutes: 10,
      dueLabel: '오늘 여유 있을 때',
      calmTip: '빈 화면에서 고민하지 마시고 아래 초안에서 어색한 단어만 손봐서 바로 복사해 쓰세요.',
      subtasks: [
        '도윤이 작성한 메시지 초안 톤앤매너 확인',
        '필요 시 수정 요청 또는 승인 완료',
        '복사 후 메일/메신저로 가볍게 전송',
      ],
      deliverable: {
        kind: 'message_draft' as const,
        title: '정중한 메시지 초안',
        recipientOrContext: '관련 담당자님',
        subjectLine: `[안내] ${text.slice(0, 22)} 관련 말씀드립니다`,
        content: `${revisionPrefix}안녕하세요.\n평온한 하루 보내고 계신지요.\n\n말씀해 주신 "${text}" 건과 관련하여 내용을 차분히 검토한 뒤 연락드립니다.\n\n제안해 주신 방향을 바탕으로 무리 없는 일정 안에서 순조롭게 진행하고자 합니다. 혹시 추가로 조율이 필요한 부분이나 선호하시는 일정이 있으시면 편하게 알려주세요.\n\n확인해 주셔서 감사드리며, 좋은 하루 보내시길 바랍니다.\n감사합니다.`,
        keyPoints: [
          '부드러운 첫인사와 용건 명시',
          '핵심 요청 사항 정중하게 전달',
          '상대방의 회신 부담을 낮추는 마무리',
        ],
        requiresApproval: true,
      },
    };
  }

  if (assignedAgent === 'schedule') {
    return {
      title: shortTitle,
      summary: '과부하 없이 집중력을 지킬 수 있도록 여백을 포함한 실행 시간표를 설계했습니다.',
      assignedAgent,
      supervisorRationale:
        '시간 배분과 우선순위 정돈이 핵심이므로 일정·우선순위 비서(시우)가 몰입 블록을 구성했습니다.',
      priority: 'calm-focus' as const,
      estimatedMinutes: 25,
      dueLabel: '오늘 집중 블록',
      calmTip: '한 번에 하나씩만 처리해도 충분합니다. 블록 사이 10분 휴식을 꼭 지켜주세요.',
      subtasks: [
        '가장 중요한 핵심 행동 1가지 먼저 시작 (45분)',
        '잠시 자리에서 일어나 물 한 잔 마시기 (10분)',
        '남은 세부 항목 가볍게 마무리 점검 (20분)',
      ],
      deliverable: {
        kind: 'schedule_plan' as const,
        title: '차분한 몰입 시간 블록 제안',
        content: `${revisionPrefix}• 1단계 (준비, 5분): "${text}" 관련 필요한 창 하나만 남기고 알림 끄기\n• 2단계 (핵심 몰입, 40분): 완벽함보다 70% 초안 완성을 목표로 진행\n• 3단계 (호흡 고르기, 10분): 화면 닫고 눈 휴식\n• 4단계 (마무리, 15분): 결과 확인 및 내일로 넘길 잔무 분리`,
        keyPoints: ['단일 작업 집중 환경 세팅', '40분 몰입 + 10분 회복 리듬', '완벽주의 내려놓기'],
        requiresApproval: false,
      },
    };
  }

  if (assignedAgent === 'insights') {
    return {
      title: shortTitle,
      summary: '핵심 흐름과 점검 포인트를 한눈에 볼 수 있도록 리포트 요약본으로 갈무리했습니다.',
      assignedAgent,
      supervisorRationale:
        '현황 점검 및 인사이트 도출 성격의 요청이므로 브리핑·리포트 비서(지안)가 분석을 맡았습니다.',
      priority: 'gentle' as const,
      estimatedMinutes: 15,
      dueLabel: '이번 주 회고 시간',
      calmTip: '숫자나 결과에 조급해하지 마시고 전체적인 방향성만 가볍게 확인해 보세요.',
      subtasks: [
        '핵심 현황 요약 포인트 3가지 확인',
        '유지할 것과 줄일 것 1가지씩 선택',
      ],
      deliverable: {
        kind: 'insight_summary' as const,
        title: '핵심 점검 요약 리포트',
        content: `${revisionPrefix}[점검 주제] ${text}\n\n1. 현재 상태 요약\n전반적인 흐름을 정돈할 시점입니다. 불필요하게 에너지를 뺏는 항목을 덜어내면 훨씬 가벼워집니다.\n\n2. 추천 액션\n• 가장 효과가 큰 핵심 항목 1~2개만 유지\n• 관성적으로 반복하던 일은 과감히 주 1회로 축소`,
        keyPoints: ['에너지 누수 항목 파악', '핵심 1~2개 집중 유지 권장'],
        requiresApproval: false,
      },
    };
  }

  return {
    title: shortTitle,
    summary: '흩어진 요청 내용을 읽기 편한 구조의 문서 초안과 체크리스트로 정리했습니다.',
    assignedAgent: 'docs',
    supervisorRationale:
      '생각과 정보를 체계적인 문서로 구조화하는 작업이므로 문서·메모 비서(하린)가 초안을 작성했습니다.',
    priority: 'steady' as const,
    estimatedMinutes: 20,
    dueLabel: '오늘 중 가볍게 검토',
    calmTip: '하린이 잡아둔 뼈대를 보시고 마음에 드는 문장만 남기셔도 훌륭한 문서가 됩니다.',
    subtasks: [
      '정리된 문서 핵심 구조 훑어보기',
      '보완할 키워드가 있다면 수정 요청 남기기',
      '승인 후 내 노트 자산으로 확정',
    ],
    deliverable: {
      kind: 'document_note' as const,
      title: '구조화된 정리 노트 초안',
      content: `${revisionPrefix}# ${shortTitle}\n\n## 1. 핵심 배경 및 목적\n- 요청 원문: "${text}"\n- 복잡한 내용을 단순하고 명확한 실행 기준으로 정돈합니다.\n\n## 2. 주요 정리 내용\n- **핵심 초점**: 가장 본질적인 목표 한 가지에 에너지를 모읍니다.\n- **실행 방식**: 비서 팀이 초안을 만들고, 사용자는 최종 방향만 결정합니다.\n\n## 3. 다음 한 걸음\n- 이 노트를 승인해 기준 문서로 보관하고 필요할 때만 가볍게 업데이트합니다.`,
      keyPoints: ['목적과 본질 명확화', '실행 기준 2가지 압축', '바로 활용 가능한 마크다운 구조'],
      requiresApproval: true,
    },
  };
}

export async function orchestrateTaskAction(params: {
  rawInput: string;
  revisionNote?: string;
  existingDeliverable?: string;
  userName?: string;
  currentFocusCount?: number;
  dailyFocusLimit?: number;
  provider?: AIProvider;
  googleModel?: string;
  anthropicModel?: string;
  clientGoogleKey?: string;
  clientAnthropicKey?: string;
}) {
  const startedAt = Date.now();
  const {
    rawInput,
    revisionNote,
    existingDeliverable,
    userName = '사용자',
    currentFocusCount = 0,
    dailyFocusLimit = 3,
    provider = 'google',
    googleModel,
    anthropicModel,
    clientGoogleKey,
    clientAnthropicKey,
  } = params;

  const resolution = resolveLanguageModel({
    provider,
    googleModel,
    anthropicModel,
    clientGoogleKey,
    clientAnthropicKey,
  });

  if (resolution.available && resolution.languageModel) {
    try {
      const prompt = revisionNote
        ? `사용자(${userName})의 원래 업무 요청: "${rawInput}"
기존 비서 초안:
${existingDeliverable || '(없음)'}

사용자의 수정 요청 사항: "${revisionNote}"

수정 요청을 세심하게 반영하여 전문 비서의 결과물(deliverable.content)과 요약을 새롭게 다듬어 주세요.`
        : `사용자(${userName})가 업무 접수함에 남긴 내용:
"${rawInput}"

현재 오늘의 집중 업무 개수: ${currentFocusCount} / 최대 ${dailyFocusLimit}개.
총괄 수석비서 '서연'으로서 이 업무를 가장 적합한 전문 비서 1명(schedule: 시우, docs: 하린, comms: 도윤, insights: 지안)에게 배정하고, 그 전문 비서가 즉시 수준 높은 초안/계획(deliverable)까지 완성해 보고하세요.`;

      const { output } = await generateText({
        model: resolution.languageModel,
        output: Output.object({ schema: OrchestrationSchema }),
        system: `당신은 '차분한 삶'을 지향하는 개인용 AI 비서실 WorkOS의 총괄 수석비서 '서연'이자 4명의 전문 비서 팀입니다.
사용자가 불안을 느끼지 않도록 복잡한 일을 명료하게 쪼개고, 빈 백지 대신 곧바로 검토·승인만 하면 되는 완성도 높은 한국어 초안을 작성합니다.`,
        prompt,
      });

      return {
        result: output,
        meta: {
          provider: resolution.provider,
          model: resolution.modelName,
          durationMs: Date.now() - startedAt,
          liveAI: true,
        },
      };
    } catch (err) {
      console.error('Server Action AI fallback:', err);
    }
  }

  return {
    result: buildLocalOrchestration(rawInput, revisionNote),
    meta: {
      provider: 'intelligent-local' as const,
      model: 'calm-local-orchestrator',
      durationMs: Date.now() - startedAt,
      liveAI: false,
    },
  };
}

export async function generateBriefingOrWeeklyAction(params: {
  mode: 'morning' | 'weekly';
  tasks: WorkTask[];
  userName?: string;
  provider?: AIProvider;
  googleModel?: string;
  anthropicModel?: string;
  clientGoogleKey?: string;
  clientAnthropicKey?: string;
}) {
  const {
    mode,
    tasks,
    userName = '사용자',
    provider = 'google',
    googleModel,
    anthropicModel,
    clientGoogleKey,
    clientAnthropicKey,
  } = params;

  const resolution = resolveLanguageModel({
    provider,
    googleModel,
    anthropicModel,
    clientGoogleKey,
    clientAnthropicKey,
  });

  const activeTasks = tasks.filter((t) => t.status !== 'completed');
  const pendingApprovals = tasks.filter((t) => t.status === 'awaiting_approval');
  const completedTasks = tasks.filter((t) => t.status === 'completed' || t.status === 'approved');

  if (mode === 'morning') {
    const candidateTop = activeTasks.slice(0, 3).map((t) => t.id);

    if (resolution.available && resolution.languageModel && tasks.length > 0) {
      try {
        const taskDigest = activeTasks
          .slice(0, 8)
          .map(
            (t) =>
              `- ID: ${t.id} | 제목: ${t.title} | 담당: ${t.assignedAgent} | 상태: ${t.status}`
          )
          .join('\n');

        const { output } = await generateText({
          model: resolution.languageModel,
          output: Output.object({ schema: BriefingSchema }),
          system: `당신은 WorkOS의 총괄 수석비서 서연과 브리핑 비서 지안입니다. 평온하고 정돈된 한국어로 하루의 중심 3가지를 짚어줍니다.`,
          prompt: `사용자 이름: ${userName}\n진행/대기 업무:\n${taskDigest}\n승인 대기: ${pendingApprovals.length}건, 완료: ${completedTasks.length}건.`,
        });

        return {
          briefing: {
            ...output,
            topThreeIds: output.topThreeIds.length > 0 ? output.topThreeIds : candidateTop,
            generatedBy: `총괄 비서 서연 · ${resolution.provider === 'google' ? 'Gemini' : 'Claude'}`,
          },
          liveAI: true,
        };
      } catch (err) {
        console.error('Morning briefing fallback:', err);
      }
    }

    return {
      briefing: {
        greeting: `${userName}님, 차 한 잔의 여유와 함께 오늘 꼭 필요한 세 가지만 천천히 살펴보세요.`,
        weatherOfMind: `잔잔한 순항 · 진행 ${activeTasks.length}건 · 승인 대기 ${pendingApprovals.length}건`,
        focusIntent:
          pendingApprovals.length > 0
            ? `비서들이 미리 작성해 둔 초안 ${pendingApprovals.length}건을 먼저 가볍게 승인하면 오전이 한결 가벼워집니다.`
            : '급한 불은 모두 정리되었습니다. 가장 마음이 가는 일 하나에만 조용히 머물러 보세요.',
        topThreeIds: candidateTop,
        gentleReminder: '속도보다 방향과 평온함이 먼저입니다. 나머지는 비서 팀이 챙기고 있을게요.',
        generatedBy: '총괄 비서 서연 · 리포트 비서 지안',
      },
      liveAI: false,
    };
  }

  if (resolution.available && resolution.languageModel && tasks.length > 0) {
    try {
      const allDigest = tasks
        .slice(0, 15)
        .map((t) => `- [${t.status}] (${t.assignedAgent}) ${t.title}`)
        .join('\n');

      const { output } = await generateText({
        model: resolution.languageModel,
        output: Output.object({ schema: WeeklySchema }),
        system: `당신은 WorkOS의 리포트 비서 '지안'입니다. 따뜻하고 통찰력 있는 주간 회고 리포트를 작성합니다.`,
        prompt: `사용자: ${userName}\n전체 업무:\n${allDigest}\n완료/승인: ${completedTasks.length}건, 대기/진행: ${activeTasks.length}건.`,
      });

      return {
        weekly: output,
        liveAI: true,
      };
    } catch (err) {
      console.error('Weekly report fallback:', err);
    }
  }

  const total = Math.max(tasks.length, 1);
  const calmScore = Math.min(96, Math.max(76, Math.round(74 + (completedTasks.length / total) * 22)));

  return {
    weekly: {
      calmScore,
      summary: `총 ${tasks.length}건의 업무를 비서 팀과 나누어 다루며 머릿속 과부하를 성공적으로 덜어낸 한 주였습니다. 직접 모든 초안을 쓰는 대신 검토와 결정에 집중해 에너지 여유를 지켰습니다.`,
      wins: [
        `완료 및 승인 확정 ${completedTasks.length}건을 차분한 호흡으로 마무리`,
        `하루 집중 업무 상한선(3개)을 유지하며 멀티태스킹 피로 감소`,
        `외부 메시지·문서 초안을 비서 팀에게 위임해 시작 장벽 완화`,
      ],
      nextWeekGentleGoal: '다음 주에도 오전 첫 15분은 메신저 대신 아침 브리핑 확인으로 조용히 열어보세요.',
    },
    liveAI: false,
  };
}
