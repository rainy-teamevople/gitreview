---
name: sdd-auto
description: "자연어 입력을 분석하여 적절한 SDD 워크플로우 단계로 자동 라우팅 하는 핵심 커맨드. 자동라우팅, 자연어명령, 자동실행,스마트라우팅,워크플로우 자동화 요청시 사용."
CATEGORY : SDD
COMPEXITY : enhanced
ALLOWED-TOOLS: [READ,WRITE,EDIT,bash]
---

# SDD-AUTO — 파이프라인 자동 라우팅 & 풀 체인 실행

`$ARGUMENTS`(사용자 자연어 입력)를 분석해 프로젝트가 SDD 파이프라인의 어느 단계에 있는지 판단하고,
그 단계부터 **남은 모든 단계를 중간에 멈추지 않고 끝까지 자동 실행**한다.

## 파이프라인 순서
`sdd-init` → `sdd-plan`(@planner) → `sdd-design`(@architect) → `sdd-build`(@developer) → `sdd-review`(@reviewer)

## 실행 원칙 (반드시 준수 — 과거 PRD 작성 후 중간에 멈춘 문제 재발 방지)

1. **풀 체인 자동 실행이 기본 동작이다.** `$ARGUMENTS`가 "PRD만", "설계만", "리뷰만"처럼 특정 단계를 명시적으로 한정하지 않는 한, 판단된 시작 단계부터 `sdd-review`까지 모든 단계를 자동으로 순차 실행한다. 한 단계만 실행하고 종료하는 것이 기본값이 아니다.
2. **단계 사이에 멈추지 않는다.** 각 단계 완료 후 사용자 확인을 기다리지 않고 즉시 다음 단계로 진행한다. "다음 단계로 진행할까요?", "계속할까요?" 같은 진행 여부 확인 질문을 하지 않는다.
3. **EnterPlanMode를 사용하지 않는다.** 이 커맨드는 즉시 실행 커맨드이지 설계 승인을 구하는 커맨드가 아니다. 계획을 세우는 대신 곧바로 각 단계 에이전트를 호출해 산출물을 만든다.
4. **AskUserQuestion은 다음 두 경우로만 제한한다** (그 외에는 절대 사용하지 않는다):
   - 이미 존재하는 산출물(`PRD.md`/`TECH_SPEC.md`/`src/`)을 덮어쓸지, 이어서 진행할지가 사용자 의도와 충돌해 잘못 진행하면 기존 작업을 훼손할 위험이 있는 경우.
   - `$ARGUMENTS`가 프로젝트 도메인/범위를 전혀 특정할 수 없을 정도로 모호해서, 임의로 진행하면 완전히 다른 결과물이 나올 경우.
   - 위 두 경우가 아니라면(기술 스택 세부사항, 폴더 구조, API 설계, 컴포넌트 분리 등) 각 단계 에이전트가 PRD/TECH_SPEC/기존 관례를 근거로 스스로 합리적 기본값을 정하고 계속 진행한다. 질문 대신 결정하고, 결정 근거를 결과 보고에 남긴다.
5. **각 단계는 반드시 해당 페르소나 서브에이전트에게 위임한다.** 이 커맨드 자체가 PRD/TECH_SPEC/코드를 직접 작성하지 않는다: `sdd-plan`→`planner`(prd-writer 스킬), `sdd-design`→`archtect`(tech_spec-writer 스킬), `sdd-build`→`developer`, `sdd-review`→`reviewer`(spec-validator 스킬). Agent 툴로 해당 서브에이전트 타입을 호출한다.
6. **전제조건 미충족으로 중단해야 하는 경우가 아니면 멈추지 않는다.** 예를 들어 `sdd-design`은 `PRD.md`가 있어야 하지만, 그건 파이프라인 순서상 앞 단계에서 이미 만들어졌을 것이므로 실제로 막히는 일은 없어야 한다. 앞 단계 산출물이 없으면 건너뛰지 말고 먼저 그 단계를 자동으로 수행한 뒤 이어간다.

## 라우팅 로직 (시작 단계 판단)

프로젝트 루트를 확인해 다음 순서로 시작 단계를 결정한다.

1. `PRD.md`가 없다 → **sdd-plan**부터 시작.
2. `PRD.md`는 있지만 `TECH_SPEC.md`가 없다 → **sdd-design**부터 시작.
3. `PRD.md`, `TECH_SPEC.md`는 있지만 구현 코드(`src/` 등)가 없거나 비어 있다 → **sdd-build**부터 시작.
4. `PRD.md`, `TECH_SPEC.md`, 코드가 모두 존재한다 → **sdd-review**부터 시작.
5. `$ARGUMENTS`에 특정 단계가 명시적으로 지정된 경우(예: "PRD만 작성해줘", "TECH_SPEC만", "리뷰만 해줘")에만 해당 단계 하나만 실행하고 종료한다. 그 외에는 위 1~4에서 정해진 시작 단계부터 **sdd-review까지 전부** 실행한다.

## 단계별 실행

### 1) sdd-plan — PRD 작성 (@planner, `prd-writer` 스킬)
`$ARGUMENTS`의 요구사항을 근거로 `planner` 에이전트를 호출해 `PRD.md`를 작성한다. 기능은 3개 이내, User Story + Acceptance Criteria 형식을 따른다. 완료 즉시 2)로 진행한다.

### 2) sdd-design — TECH_SPEC 작성 (@architect, `tech_spec-writer` 스킬)
전제조건: `PRD.md`. `archtect` 에이전트를 호출해 PRD의 기능/AC/체크리스트를 구현 가능한 수준으로 설계한 `TECH_SPEC.md`를 작성한다. 완료 즉시 3)으로 진행한다.

### 3) sdd-build — 코드 구현 (@developer)
전제조건: `PRD.md` + `TECH_SPEC.md`. `developer` 에이전트를 호출해 TECH_SPEC의 구조/스펙 그대로 코드를 구현시키고, 가능하면 빌드/타입체크까지 실행해 검증한다. 완료 즉시 4)로 진행한다.

### 4) sdd-review — 스펙-코드 검증 (@reviewer, `spec-validator` 스킬)
전제조건: `PRD.md` + `TECH_SPEC.md` + `src/`. `reviewer` 에이전트를 호출해 PRD↔TECH_SPEC↔코드 3단계 일치 여부를 검증하고 결과를 보고서로 남긴다. 검증에서 발견된 이슈는 자동으로 수정하지 않고 우선순위(Critical/Major/Minor)와 함께 보고한다 — 수정은 사용자가 별도로 요청할 때 수행한다.

## 완료 보고
모든 단계를 실행한 뒤, 각 단계 산출물(PRD.md/TECH_SPEC.md/코드 변경 요약/검증 결과)을 한 번에 요약 보고한다. 단계 진행 중에는 승인을 구하지 않고, 한 줄 진행 상황 업데이트만 한다.
