import { AgentProfile, MorningBriefing, WorkOSSettings, WorkTask, AgentRunRecord } from './types';

export const AGENT_PROFILES: Record<AgentProfile['id'], AgentProfile> = {
  chief: {
    id: 'chief',
    name: '서연 (Seoyeon)',
    koreanTitle: '총괄 수석비서',
    englishRole: 'Supervisor & Triage Lead',
    motto: '복잡한 요청을 고요하고 명확한 순서로 정돈합니다.',
    accentVar: 'var(--sage-deep)',
    softBgVar: 'var(--sage-mist)',
    capabilities: ['업무 의도 파악 및 분해', '전문 비서 자동 배정', '하루 집중 한도(3개) 조율'],
    requiresHumanGate: false,
  },
  schedule: {
    id: 'schedule',
    name: '시우 (Siwoo)',
    koreanTitle: '일정·우선순위 비서',
    englishRole: 'Calm Cadence & Time Architect',
    motto: '서두르지 않아도 중요한 일이 제때 끝나도록 여백 있는 일정을 짭니다.',
    accentVar: 'var(--moss-ink)',
    softBgVar: 'var(--moss-tint)',
    capabilities: ['오늘의 집중 업무 3개 선정', '시간 블록 설계', '무리한 일정 완충'],
    requiresHumanGate: false,
  },
  docs: {
    id: 'docs',
    name: '하린 (Harin)',
    koreanTitle: '문서·메모 정리 비서',
    englishRole: 'Knowledge & Clarity Editor',
    motto: '흩어진 생각과 회의 메모를 단정한 구조의 문서로 엮어냅니다.',
    accentVar: 'var(--clay-warm)',
    softBgVar: 'var(--clay-tint)',
    capabilities: ['메모 핵심 요약', '기획안·회의록 구조화', '체크리스트 추출'],
    requiresHumanGate: true,
  },
  comms: {
    id: 'comms',
    name: '도윤 (Doyoon)',
    koreanTitle: '이메일·메시지 비서',
    englishRole: 'Thoughtful Correspondence',
    motto: '정중하고 따뜻한 어조로 답장과 제안서 초안을 대신 작성합니다.',
    accentVar: 'var(--slate-calm)',
    softBgVar: 'var(--slate-tint)',
    capabilities: ['이메일·메신저 답장 초안', '거절·조율 메시지 윤문', '발송 전 사람 승인 대기'],
    requiresHumanGate: true,
  },
  insights: {
    id: 'insights',
    name: '지안 (Jian)',
    koreanTitle: '브리핑·리포트 비서',
    englishRole: 'Reflection & Weekly Insights',
    motto: '숫자에 쫓기지 않고 흐름을 읽는 아침 브리핑과 주간 회고를 전합니다.',
    accentVar: 'var(--amber-earth)',
    softBgVar: 'var(--amber-tint)',
    capabilities: ['차분한 아침 브리핑', '주간 완료 흐름 분석', '에너지 균형 점검'],
    requiresHumanGate: false,
  },
};

export const SPECIALIST_LIST: AgentProfile[] = [
  AGENT_PROFILES.schedule,
  AGENT_PROFILES.docs,
  AGENT_PROFILES.comms,
  AGENT_PROFILES.insights,
];

export const DEFAULT_SETTINGS: WorkOSSettings = {
  provider: 'google',
  googleModel: 'gemini-2.5-flash',
  anthropicModel: 'claude-sonnet-4-5',
  userName: '민선',
  calmMode: true,
  dailyFocusLimit: 3,
};

export function createInitialSeedData(): {
  tasks: WorkTask[];
  runs: AgentRunRecord[];
  briefing: MorningBriefing;
} {
  const now = new Date().toISOString();
  const todayKey = now.slice(0, 10);

  const tasks: WorkTask[] = [
    {
      id: 'seed-task-1',
      rawInput: '파트너십 제안 주신 김 팀장님께 이번 주 목요일 오후 2시 화상 미팅 가능하다고 정중하게 답장 초안 써줘',
      title: '김 팀장님 파트너십 화상 미팅 일정 회신',
      summary: '목요일 오후 2시 미팅 가능 여부와 사전 아젠다를 정중히 여쭙는 답장 초안을 준비했습니다.',
      assignedAgent: 'comms',
      supervisorRationale: '외부 파트너에게 보내는 회신이므로 이메일·메시지 비서(도윤)에게 배정하고 발송 전 승인 대기함으로 연결했습니다.',
      priority: 'calm-focus',
      status: 'awaiting_approval',
      isFocusToday: true,
      estimatedMinutes: 10,
      dueLabel: '오늘 오전 중',
      calmTip: '초안을 가볍게 읽어보시고 승인 후 복사해 전송하시면 2분 안에 마무리됩니다.',
      subtasks: [
        { id: 'st-1a', title: '목요일 14:00 일정 비워두기', done: true },
        { id: 'st-1b', title: '도윤이 작성한 답장 초안 검토 및 승인', done: false },
      ],
      deliverable: {
        kind: 'message_draft',
        title: '김 팀장님 회신 이메일 초안',
        recipientOrContext: '김 팀장님 (파트너십 제안 건)',
        subjectLine: '[회신] 제안 주신 파트너십 논의 미팅 일정 안내 (목요일 오후 2시)',
        content: `안녕하세요, 김 팀장님.\n보내주신 파트너십 제안서 반갑고 감사한 마음으로 잘 읽어보았습니다.\n\n제안해 주신 협업 방향에 깊이 공감하며, 이번 주 목요일 오후 2시에 화상 미팅으로 자세한 이야기를 나누면 좋겠습니다.\n\n혹시 그 시간 괜찮으시다면 미팅 링크를 보내드리겠습니다. 당일 가볍게 나눌 핵심 안건이 있다면 편히 알려주세요.\n\n평온한 하루 보내시길 바랍니다.\n감사합니다.`,
        keyPoints: ['제안서 검토 감사 인사', '목요일 14:00 화상 미팅 제안', '사전 아젠다 부드럽게 요청'],
        requiresApproval: true,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-task-2',
      rawInput: '이번 달 개인 프로젝트 우선순위 정리하고 오늘 꼭 끝낼 핵심 3가지만 추려서 오후 시간표 짜줘',
      title: '오후 집중 시간표 및 핵심 우선순위 3선 설계',
      summary: '과부하를 막기 위해 오후 90분 몰입 블록 1개와 가벼운 정리 블록 1개로 호흡을 나누었습니다.',
      assignedAgent: 'schedule',
      supervisorRationale: '일정 조율과 에너지 배분이 핵심이므로 일정·우선순위 비서(시우)가 시간 블록을 구성했습니다.',
      priority: 'calm-focus',
      status: 'working',
      isFocusToday: true,
      estimatedMinutes: 25,
      dueLabel: '오늘 14:00',
      calmTip: '오후에는 알림을 잠시 끄고 가장 중요한 한 가지에만 머물러 보세요.',
      subtasks: [
        { id: 'st-2a', title: '13:30 - 15:00 핵심 기획안 집중 블록 (90분)', done: false },
        { id: 'st-2b', title: '15:00 - 15:20 산책 및 차 한 잔 휴식', done: false },
        { id: 'st-2c', title: '16:00 - 16:30 승인함 확인 및 내일 준비', done: false },
      ],
      deliverable: {
        kind: 'schedule_plan',
        title: '여백이 있는 오후 리듬 시간표',
        content: `• 13:30 – 15:00 | 깊은 몰입: 핵심 기획안 1건에만 집중 (메신저 무음)\n• 15:00 – 15:20 | 숨 고르기: 화면에서 눈 떼기, 물 한 잔\n• 15:20 – 16:10 | 잔무 처리: 이메일 승인 1건 및 메모 정리\n• 17:00 이후 | 업무 마감 선언: 내일의 나에게 미루어도 괜찮은 일 분리`,
        keyPoints: ['하루 핵심 3건 이하 원칙 준수', '집중 직후 20분 회복 버퍼 배치'],
        requiresApproval: false,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-task-3',
      rawInput: '머릿속에 떠오른 WorkOS 아이디어 메모 깔끔한 1페이지 문서로 정리해줘: 차분한 삶, 비서 팀 분업, 폰에서 승인만 하기',
      title: 'WorkOS 철학 및 운영 원칙 1페이지 노트',
      summary: '차분한 삶을 지키는 개인용 AI 비서실의 3대 원칙을 언제든 꺼내 볼 수 있게 정리했습니다.',
      assignedAgent: 'docs',
      supervisorRationale: '아이디어 파편을 구조화된 문서로 다듬는 작업이므로 문서·메모 비서(하린)가 초안을 작성했습니다.',
      priority: 'steady',
      status: 'awaiting_approval',
      isFocusToday: true,
      estimatedMinutes: 15,
      dueLabel: '오늘 저녁 전',
      calmTip: '완벽한 문장보다 내 마음에 편안하게 와닿는 기준인지 확인해 보세요.',
      subtasks: [
        { id: 'st-3a', title: '핵심 원칙 3가지 문장 다듬기', done: true },
        { id: 'st-3b', title: '최종 노트 승인 및 보관함 저장', done: false },
      ],
      deliverable: {
        kind: 'document_note',
        title: '나의 차분한 WorkOS 운영 헌장',
        content: `# 나의 차분한 WorkOS 원칙\n\n1. **머릿속은 비우고 접수함에 맡긴다**\n떠오르는 할 일과 걱정은 즉시 접수함에 적고, 분류와 초안 작성은 비서 팀에게 위임한다.\n\n2. **하루의 중심은 단 세 가지**\n아무리 바빠도 오늘의 집중 업무는 3개를 넘기지 않는다. 나머지는 '차분히 이어갈 일'로 둔다.\n\n3. **나는 결정하고 승인만 한다**\n빈 화면 앞에서 에너지를 쓰지 않는다. 비서가 가져온 초안을 휴대폰에서 읽고 방향만 잡아준다.`,
        keyPoints: ['접수함 즉시 위임', '집중 업무 3개 상한선', '초안 기반 승인 워크플로우'],
        requiresApproval: true,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-task-4',
      rawInput: '지난주 지출 영수증이랑 구독 서비스 목록 주간 리포트 전에 한 번 점검해줘',
      title: '구독 서비스 및 고정 지출 가벼운 점검 요약',
      summary: '급하지 않은 주간 점검 항목으로 분류해 리포트 비서가 요약본을 마쳤습니다.',
      assignedAgent: 'insights',
      supervisorRationale: '주간 흐름 및 지표 점검 성격이므로 브리핑·리포트 비서(지안)가 정리를 완료했습니다.',
      priority: 'gentle',
      status: 'completed',
      isFocusToday: false,
      estimatedMinutes: 15,
      dueLabel: '이번 주 금요일',
      calmTip: '이미 정리가 끝난 항목입니다. 주말 전에 가볍게 눈으로만 훑어보세요.',
      subtasks: [
        { id: 'st-4a', title: '중복 구독 여부 확인 체크리스트 생성', done: true },
        { id: 'st-4b', title: '주간 리포트에 요약 반영', done: true },
      ],
      deliverable: {
        kind: 'insight_summary',
        title: '고정 구독 점검 리포트 메모',
        content: `현재 유지 중인 도구 중 자주 쓰지 않는 항목 1~2개만 이번 주 금요일에 해지 여부를 결정하시면 충분합니다. 급히 처리하실 필요 없습니다.`,
        keyPoints: ['금요일 주간 회고 시 5분 점검 권장'],
        requiresApproval: false,
        approvedAt: now,
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  const runs: AgentRunRecord[] = [
    {
      id: 'run-1',
      taskId: 'seed-task-1',
      agentId: 'chief',
      provider: 'google',
      model: 'gemini-2.5-flash',
      action: '업무 접수 및 전문 비서 배정',
      summary: '김 팀장님 미팅 회신 요청을 이메일·메시지 비서(도윤)에게 위임하고 승인 게이트를 활성화했습니다.',
      timestamp: now,
      durationMs: 640,
    },
    {
      id: 'run-2',
      taskId: 'seed-task-1',
      agentId: 'comms',
      provider: 'google',
      model: 'gemini-2.5-flash',
      action: '회신 이메일 초안 작성 완료',
      summary: '정중하고 차분한 톤으로 목요일 14시 화상 미팅 회신문을 작성해 승인 대기함에 올렸습니다.',
      timestamp: now,
      durationMs: 1120,
    },
    {
      id: 'run-3',
      taskId: 'seed-task-3',
      agentId: 'docs',
      provider: 'google',
      model: 'gemini-2.5-flash',
      action: '1페이지 운영 원칙 문서 구조화',
      summary: '메모 키워드 3가지를 바탕으로 마크다운 헌장 문서를 작성해 검토를 요청했습니다.',
      timestamp: now,
      durationMs: 980,
    },
  ];

  const briefing: MorningBriefing = {
    dateKey: todayKey,
    greeting: '오늘도 숨을 한 번 고르고, 가장 중요한 세 가지만 천천히 살펴봐요.',
    weatherOfMind: '잔잔한 집중 · 승인 대기 2건',
    focusIntent: '비서들이 초안을 미리 준비해 두었습니다. 빈 종이에서 시작하지 말고 가볍게 검토만 해주세요.',
    topThreeIds: ['seed-task-1', 'seed-task-2', 'seed-task-3'],
    gentleReminder: '모든 일을 오늘 다 끝내지 않아도 괜찮습니다. 오늘의 3가지만으로도 충분히 좋은 하루입니다.',
    generatedBy: '총괄 비서 서연 · 리포트 비서 지안',
    updatedAt: now,
  };

  return { tasks, runs, briefing };
}
