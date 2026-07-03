# ▶ 커스텀 명령어 템플릿

이 파일을 복사해서 새 명령어를 만드세요.
파일명이 곧 슬래시 명령어 이름입니다. (예: `deploy.md` → `/deploy`)

---

## 명령어 작성 방법

```markdown
# 명령어 설명

여기에 Claude에게 줄 지시사항을 적습니다.
$ARGUMENTS 로 사용자 입력값을 받을 수 있습니다.

## 예시
- 입력: /deploy production
- $ARGUMENTS = "production"
```

---

## 실제 예시들

### `/review` — 코드 리뷰
```markdown
현재 git diff를 확인하고 코드 리뷰를 해줘.
$ARGUMENTS 가 있으면 해당 파일만 리뷰해.
```

### `/daily` — 오늘 할 일
```markdown
tasks/todo.md 를 열고 오늘 날짜 기준으로 할 일을 정리해줘.
```

### `/deploy` — 배포
```markdown
$ARGUMENTS 환경에 배포를 진행해. (예: staging, production)
배포 전에 반드시 확인을 받아.
```

---

## 파일 위치

| 위치 | 적용 범위 |
|------|-----------|
| `~/.claude/commands/*.md` | 모든 프로젝트에서 사용 가능 (전역) |
| `.claude/commands/*.md` | 현재 프로젝트에서만 사용 가능 |
