import { NextRequest, NextResponse } from 'next/server';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import { resolveLanguageModel } from '@/lib/ai-provider';
import { AIProvider, WorkTask } from '@/lib/types';

const BriefingSchema = z.object({
  greeting: z.string().describe('차분하고 다정한 아침/하루 인사 한 문장'),
  weatherOfMind: z.string().describe('오늘 업무 밀도를 날씨나 자연의 결로 표현 (예: 고요한 안개 뒤 맑음 · 집중 2건)'),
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      mode = 'morning',
      tasks = [],
      userName = '사용자',
      provider = 'google',
      googleModel,
      anthropicModel,
      clientGoogleKey,
      clientAnthropicKey,
    } = body as {
      mode: 'morning' | 'weekly';
      tasks: WorkTask[];
      userName?: string;
      provider?: AIProvider;
      googleModel?: string;
      anthropicModel?: string;
      clientGoogleKey?: string;
      clientAnthropicKey?: string;
    };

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
                `- ID: ${t.id} | 제목: ${t.title} | 담당: ${t.assignedAgent} | 상태: ${t.status} | 우선순위: ${t.priority}`
            )
            .join('\n');

          const { output } = await generateText({
            model: resolution.languageModel,
            output: Output.object({ schema: BriefingSchema }),
            system: `당신은 '차분한 삶'을 돕는 WorkOS의 총괄 수석비서 서연과 브리핑 비서 지안입니다. 과장된 생산성 압박 대신 평온하고 정돈된 한국어로 하루의 중심 3가지를 짚어줍니다.`,
            prompt: `사용자 이름: ${userName}
현재 진행/대기 중인 업무 목록:
${taskDigest || '(진행 중인 업무 없음)'}
승인 대기 건수: ${pendingApprovals.length}건, 완료된 건수: ${completedTasks.length}건.

위 목록의 실제 ID 중에서 오늘 가장 가볍고 중요하게 집중할 최대 3개 ID(topThreeIds)를 고르고 아침 브리핑을 작성해 주세요.`,
          });

          return NextResponse.json({
            briefing: {
              ...output,
              topThreeIds: output.topThreeIds.length > 0 ? output.topThreeIds : candidateTop,
              generatedBy: `총괄 비서 서연 · ${resolution.provider === 'google' ? 'Gemini' : 'Claude'}`,
            },
            liveAI: true,
          });
        } catch (e) {
          console.error('Morning briefing AI fallback:', e);
        }
      }

      return NextResponse.json({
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
      });
    }

    // Weekly report mode
    if (resolution.available && resolution.languageModel && tasks.length > 0) {
      try {
        const allDigest = tasks
          .slice(0, 15)
          .map(
            (t) =>
              `- [${t.status}] (${t.assignedAgent}) ${t.title}`
          )
          .join('\n');

        const { output } = await generateText({
          model: resolution.languageModel,
          output: Output.object({ schema: WeeklySchema }),
          system: `당신은 WorkOS의 리포트 비서 '지안'입니다. 주간 업무 기록을 바탕으로 자책이나 압박 없는 따뜻하고 통찰력 있는 주간 회고 리포트를 작성합니다.`,
          prompt: `사용자: ${userName}\n전체 업무 현황:\n${allDigest}\n\n완료/승인: ${completedTasks.length}건, 대기/진행: ${activeTasks.length}건.\n차분한 주간 리포트를 작성해 주세요.`,
        });

        return NextResponse.json({
          weekly: output,
          liveAI: true,
        });
      } catch (e) {
        console.error('Weekly report AI fallback:', e);
      }
    }

    const total = Math.max(tasks.length, 1);
    const calmScore = Math.min(96, Math.max(74, Math.round(72 + (completedTasks.length / total) * 24)));

    return NextResponse.json({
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
    });
  } catch (err) {
    console.error('Briefing API error:', err);
    return NextResponse.json({ error: '브리핑을 생성하지 못했습니다.' }, { status: 500 });
  }
}
