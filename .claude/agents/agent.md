# 👤 Agents (전문가)

이 폴더에는 특정 역할을 맡는 커스텀 에이전트를 정의합니다.

## 사용법
- 각 `.md` 파일이 하나의 전문가 에이전트입니다.
- Agent 도구에서 `subagent_type`으로 호출됩니다.

## 예시 구조
```
agents/
├── agent.md          ← 이 파일 (안내)
├── reviewer.md       ← 코드 리뷰 전문가
└── planner.md        ← 작업 계획 전문가
```
