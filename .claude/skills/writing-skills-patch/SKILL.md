---
name: writing-skills-patch
description: Use alongside superpowers:writing-skills when creating or reviewing skill directory structures. Adds the scripts/ SKILL.md requirement and 3-Question structure checklist that the upstream guide omits.
---

# Writing Skills — Local Patch

**전제:** `superpowers:writing-skills` 의 보완 규칙이다. 해당 스킬을 먼저 적용한 뒤 이 패치를 추가로 적용한다.

---

## 추가 규칙: 하위 폴더 SKILL.md 요건

upstream `writing-skills` 가이드의 File Organization 섹션이 `scripts/` 를 단순 저장소로만 표시하고 있어 실제 작업 시 SKILL.md 누락이 발생했다. 아래 규칙이 적용된다.

### 수정된 디렉토리 구조

```
skill-name/
├── SKILL.md              ← 루트 (필수, upstream 동일)
├── *-template.md         ← 루트, 폴더 불필요 (upstream 동일)
│
├── references/           ← 100줄+ 레퍼런스 시 생성 (upstream 동일)
│   └── *.md              ← .md 자체가 문서 → 폴더 내 SKILL.md 불필요
│
└── scripts/              ← 실행 파일 있을 시 생성 (upstream 동일)
    ├── SKILL.md          ← ★ 추가 규칙: 반드시 생성
    └── *.ps1 / *.sh / *.py
```

**이유:** `.ps1/.sh/.py` 파일은 열어보기 전 용도를 알 수 없다.
`references/` 의 `.md` 파일은 자기 설명이 되므로 별도 SKILL.md 불필요.

---

## 추가 규칙: 파일 작성 전 3-Question 구조 체크

upstream 가이드는 구조를 사후에 결정하도록 암묵적으로 유도한다.
**구조를 콘텐츠보다 먼저 결정해야 한다.**

스킬 디렉토리에 첫 파일을 쓰기 전 순서대로 확인:

| 질문 | YES | NO |
|------|-----|-----|
| Q1. 레퍼런스 내용이 100줄 초과? | `references/` 먼저 생성 | 인라인 유지 |
| Q2. 재사용 스크립트/유틸리티 있음? | `scripts/` + `scripts/SKILL.md` 먼저 생성 | 해당 없음 |
| Q3. 보고서/템플릿 파일 있음? | 루트에 `*-template.md` | 해당 없음 |

구조 확정 → 폴더/파일 생성 → 콘텐츠 작성 순서를 지킨다.

---

## `scripts/SKILL.md` 작성 가이드

```markdown
---
name: {skill-name}-scripts
description: Use when running or searching with {skill-name} scripts. [트리거 키워드]
---

# {Skill Name} — Scripts

## {script-name}.{ext} — 한 줄 용도 설명

### 실행
\`\`\`powershell / bash
.\scripts\{script}.ps1 [options]
\`\`\`

### 옵션 테이블
| 옵션 | 타입 | 설명 | 예시 |

### 사용 예시
\`\`\`
예시 1~3개
\`\`\`
```
