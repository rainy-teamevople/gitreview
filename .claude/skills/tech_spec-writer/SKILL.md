# 📝 Skills (도구)

이 폴더에는 Claude Code에서 사용할 커스텀 도구(skill)를 정의합니다.

## 사용법
- 각 `.md` 파일이 하나의 skill입니다.
- `/skill-name` 형태로 호출합니다.

## 구조
```
---
name: tech spec-writer 
description: "기술 명세서 작성시 사용하는 스킬. 기술스펙, 기술설계, 아키텍쳐, api, 데이터베이스 설계, 구현명세, 파일구조, 컴포넌트 설계 요청시 활성화. "

PRD, 기획서, MVP 기획, 
사용자 스토리,
수용 기준 요청 시 활성화."
---
# PRD Writer
# 규칙
1. 기능  3개  이내  (MVP)
2. 수용  기준(AC) 필수
3. User Story 형식
```
