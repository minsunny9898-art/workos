# WorkOS — 차분한 삶을 위한 AI 비서실 (Calm Multi-Agent WorkOS)

> 할 일과 걱정을 접수함에 던져 넣으면, **총괄 수석비서(서연)**가 업무를 분석해 **4명의 전문 비서**에게 자동으로 배정하고 완성된 초안을 준비해 두는 모바일 우선 개인용 WorkOS입니다.

## 핵심 아키텍처 (GitHub 멀티에이전트 모범 사례 적용)

1. **1단계 Supervisor 위임 패턴**
   - **총괄 수석비서 서연 (`chief`)**: 업무 의도 파악, 하위 단계 분해, 하루 집중 업무 상한선(3개) 보호
   - **일정·우선순위 비서 시우 (`schedule`)**: 여백이 있는 몰입 시간 블록 설계
   - **문서·메모 비서 하린 (`docs`)**: 파편화된 생각과 회의 메모를 단정한 마크다운 문서로 정리
   - **이메일·메시지 비서 도윤 (`comms`)**: 정중하고 따뜻한 답장·안내문 초안 작성
   - **브리핑·리포트 비서 지안 (`insights`)**: 아침 브리핑 및 주간 차분함 회고 리포트 작성
2. **Human-in-the-Loop 승인 대기함**
   - 외부로 보내는 이메일/메시지나 주요 문서는 반드시 사람의 **검토 → 승인 / 한 줄 수정 요청**을 거칩니다.
3. **Vercel AI SDK + Gemini 메인 / Claude 호환**
   - `Output.object` 기반 Zod 구조화 출력으로 흔들림 없는 결과물 생성
   - API 키 미연결 상태에서도 즉시 체험 가능한 로컬 지능형 오케스트레이터 내장
4. **휴대폰 앱 설치 (PWA) + IndexedDB 영구 저장**
   - 별도 DB 설정 없이 즉시 작동하며, iPhone/Android 홈 화면에 네이티브 앱처럼 추가 가능

---

## 휴대폰에 설치해서 쓰는 배포 방법 (Vercel 무료 1분 연동)

1. [Vercel](https://vercel.com/new)에 접속해 GitHub 계정으로 로그인합니다.
2. 이 저장소(`minsunny9898-art/workos`)를 선택하고 **Import**를 누릅니다.
3. **Environment Variables** 항목에 아래 키를 추가합니다:
   - `GOOGLE_GENERATIVE_AI_API_KEY` = 발급받은 Gemini API 키 ([Google AI Studio](https://aistudio.google.com/apikey))
   - *(선택)* `ANTHROPIC_API_KEY` = Claude API 키
4. **Deploy** 버튼을 누르면 약 1분 뒤 전용 `https://...vercel.app` 주소가 생성됩니다.
5. 휴대폰 브라우저로 해당 주소에 접속한 뒤:
   - **iPhone (Safari)**: 하단 공유 버튼 → **홈 화면에 추가**
   - **Android (Chrome)**: 우측 상단 메뉴 → **앱 설치 (홈 화면에 추가)**

---

## 로컬 실행 방법

```bash
cp .env.example .env.local
# .env.local에 GOOGLE_GENERATIVE_AI_API_KEY 입력 (비워두어도 로컬 모드로 실행 가능)

npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 열어 확인합니다.
