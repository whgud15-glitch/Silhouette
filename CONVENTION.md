# 📏 Silhouette 협업 컨벤션

팀원 모두가 같은 규칙으로 작업하기 위한 문서입니다.  
규칙을 바꾸고 싶으면 팀원과 합의 후 이 문서를 먼저 수정합니다.

> 💡 규칙이 왜 이렇게 정해졌는지, 실제로 겪은 문제와 해결 과정은 [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)에 정리되어 있습니다.

## 목차
1. [기본 원칙](#1-기본-원칙)
2. [브랜치 전략](#2-브랜치-전략)
3. [커밋 컨벤션](#3-커밋-컨벤션)
4. [PR 규칙](#4-pr-규칙)
5. [작업 흐름](#5-작업-흐름)
6. [네이밍 규칙](#6-네이밍-규칙)
7. [보안 규칙](#7-보안-규칙)
8. [자주 하는 실수 대처법](#8-자주-하는-실수-대처법)

---

## 1. 기본 원칙

- 팀원은 원본 저장소(`dongjin0503/Silhouette`)를 **Fork**해서 작업한다. 원본에 직접 push하지 않는다.
- 원본의 `main` 브랜치에는 **반드시 PR을 통해서만** 합친다.
- **내 fork의 `main`에서는 직접 작업하지 않는다.** `main`은 원본과 동기화용으로만 쓰고, 작업은 항상 작업 브랜치에서 한다.
- 작업 시작 전에 **항상 내 fork를 `Sync fork`로 최신화**하고 로컬로 pull 받는다.
- 모르겠으면 혼자 끙끙대지 말고 바로 팀원에게 물어본다.
- 서로의 코드를 비판하지 않고 **코드에 대해서만** 이야기한다.

---

## 2. 브랜치 전략

### 브랜치 구조

`develop` 브랜치는 만들지 않고, **`main` + 작업 브랜치** 두 종류로만 운영한다.

| 브랜치 | 위치 | 역할 |
|---|---|---|
| `main` | 원본 저장소 | 항상 실행 가능한 상태. 완성된 기능이 PR로 모이는 곳 |
| `feat/*` 등 | **각자의 fork** | 개인 작업 브랜치. `main`에서 따서 작업 |

```text
원본 main  ──●─────●─────●─────●──
              \    ↑     ↑
               \   PR    PR
내 fork          ●──●    ●──●
               feat/C1   fix/C2
```

### 브랜치 이름 규칙

형식: `type/요구사항ID-기능명` (영어, 단어 구분은 `-`)

- 앞의 ID는 **기능정의서의 요구사항ID**를 **정의서 표기 그대로** 쓴다. (예: `C1`, `C2`) 이 부분만 **대문자를 허용**하고, 나머지(type, 기능명)는 소문자로 쓴다.
- 기능정의서에 없는 작업(설정, 문서, 리팩터링 등)은 ID 자리에 `etc`를 쓴다. 예: `chore/etc-project-setup`

| type | 용도 | 예시 |
|---|---|---|
| `feat` | 새 기능 개발 | `feat/C1-blind-matching` |
| `fix` | 버그 수정 | `fix/C2-login-error` |
| `hotfix` | 급하게 고쳐야 하는 오류 | `hotfix/C4-db-connection` |
| `update` | 기존 파일의 내용, 설정 또는 기능 변경 및 개선 | `update/etc-profile-update` |
| `refactor` | 코드 구조 개선 | `refactor/C3-member-service` |
| `style` | 코드 포맷, CSS, UI 디자인 수정 | `style/etc-profile-design` |
| `docs` | 문서 작업 | `docs/etc-readme` |
| `test` | 테스트 코드 추가 및 수정 | `test/C5-matching-test` |
| `chore` | 설정, 빌드, 패키지 | `chore/etc-project-setup` |
| `rename` | 파일 및 폴더 이름 변경 | `rename/etc-file-name` |
| `remove` | 파일 및 폴더 삭제 | `remove/etc-unused-file` |

> ❌ `feat/내가만든기능`, `Feat/Matching`, `test`, `jin-work`  
> ⭕ `feat/C1-blind-matching`

### 브랜치 관리

- 작업 브랜치는 **기능 하나당 하나**. 여러 기능을 한 브랜치에 섞지 않는다.
- 작업 브랜치는 항상 **최신 `main`에서** 새로 딴다.
- PR이 머지되면 내 fork의 작업 브랜치는 **삭제**한다. (PR이 열려 있는 동안에는 삭제하지 않는다)
- 브랜치 수명은 길어도 **3일**. 오래 끌수록 충돌이 커진다.

---

## 3. 커밋 컨벤션

### 형식

```text
type: 제목

본문 (선택)
```

- 제목은 **50자 이내**, 마침표 없이, 무엇을 했는지 간결하게.
- 본문은 **왜 바꿨는지**가 필요할 때만 작성한다.
- 한국어로 작성한다.

### type 목록

| type | 용도 | 예시 |
|---|---|---|
| `feat` | 새 기능 추가 | `feat: 블라인드 랜덤 매칭 구현` |
| `fix` | 버그 수정 | `fix: 로그인 시 세션 만료 오류 수정` |
| `hotfix` | 급한 오류 긴급 수정 | `hotfix: DB 접속 오류 긴급 수정` |
| `update` | 기존 파일의 내용, 설정 또는 기능 변경 및 개선 | `update: 프로필 정보 표시 항목 수정` |
| `refactor` | 동작 변화 없는 코드 개선 | `refactor: 매칭 서비스 중복 코드 제거` |
| `style` | 포맷, 들여쓰기, CSS, UI 디자인 수정 (로직 변경 X) | `style: 프로필 카드 레이아웃 수정` |
| `docs` | 문서 수정 | `docs: README 실행 방법 추가` |
| `test` | 테스트 코드 추가/수정 | `test: 매칭 서비스 단위 테스트 추가` |
| `chore` | 빌드, 설정, 패키지, .gitignore 등 | `chore: Oracle JDBC 의존성 추가` |
| `rename` | 파일/폴더명 변경 | `rename: MatchDao를 MatchDAO로 변경` |
| `remove` | 파일 삭제 | `remove: 사용하지 않는 테스트 파일 삭제` |

### 커밋 규칙

- 커밋은 **되도록 한 가지 목적**으로 나눈다. 기능 작업 중 발견한 사소한 오타 수정은 같은 커밋에 포함해도 된다.
- 기능과 관계없는 큰 수정(설정 변경, 다른 기능 수정)은 따로 커밋한다.
- 작업이 끝나기 전에도 의미 단위로 자주 커밋한다.
- `수정`, `ㅇㅇ`, `fix`, `test`, `asdf` 같은 의미 없는 메시지 금지.
- 빌드/실행이 **깨지는 상태로 커밋하지 않는다.**
- **push한 커밋은 `--amend`로 고치지 않는다.** 고칠 게 있으면 새 커밋을 추가한다.
- 일반 머지(Merge commit)라서 **내 브랜치의 커밋이 모두 `main` 히스토리에 그대로 남는다.** 커밋 메시지를 규칙대로 쓴다.

> ❌ `수정`, `feat: 이것저것 추가함`  
> ⭕ `feat: 채팅방 시간제한 타이머 구현`

---

## 4. PR 규칙

### PR 만드는 법

- **base**: 원본 `dongjin0503/Silhouette`의 `main` ← **compare**: 내 fork의 작업 브랜치
- 제목은 **타입을 대괄호로 표시**한다.
  - 예: `[Feat] 블라인드 랜덤 매칭 구현`
  - 예: `[Fix] 로그인 시 세션 만료 오류 수정`
  - 예: `[Refactor] 회원 서비스 중복 코드 제거`
- PR 템플릿을 빠짐없이 채운다. 템플릿 파일은 `.github/pull_request_template.md`에 둔다.
- Reviewer와 Assignee를 지정한다.

### PR 제목 type 목록

| type | 용도 | 예시 |
|---|---|---|
| `[Feat]` | 새 기능 개발 | `[Feat] 블라인드 랜덤 매칭 구현` |
| `[Fix]` | 버그 수정 | `[Fix] 로그인 오류 수정` |
| `[Hotfix]` | 긴급 오류 수정 | `[Hotfix] DB 접속 오류 수정` |
| `[Update]` | 기존 파일의 내용, 설정 또는 기능 변경 및 개선 | `[Update] 프로필 정보 표시 항목 수정` |
| `[Refactor]` | 코드 구조 개선 | `[Refactor] 회원 서비스 구조 개선` |
| `[Style]` | 포맷, CSS, UI 디자인 수정 | `[Style] 프로필 카드 레이아웃 수정` |
| `[Docs]` | 문서 수정 | `[Docs] README 실행 방법 추가` |
| `[Test]` | 테스트 코드 추가/수정 | `[Test] 매칭 서비스 테스트 추가` |
| `[Chore]` | 설정, 빌드, 패키지 등 | `[Chore] 프로젝트 설정 변경` |
| `[Rename]` | 파일 및 폴더 이름 변경 | `[Rename] MatchDao를 MatchDAO로 변경` |
| `[Remove]` | 파일 및 폴더 삭제 | `[Remove] 사용하지 않는 테스트 파일 삭제` |

### 리뷰 규칙

- **최소 1명 이상**의 승인(Approve)을 받아야 머지할 수 있다.
- 리뷰 요청을 받으면 **되도록 하루 안에** 확인한다.
- 리뷰는 코드에 대해 정중하게 남긴다.
  - ⭕ `이 부분 null 체크를 추가하면 어떨까요?`
  - ❌ `이거 왜 이렇게 짰어요?`
- 수정 요청이 있으면 같은 브랜치에 추가 커밋으로 반영한다.

### 머지 규칙

- 머지는 **GIT 담당자 서현수**가 진행한다. (승인 1명 이상 확인 후)
- GIT 담당자 본인의 PR은 **다른 팀원 1명 이상의 승인**을 받은 뒤 본인이 머지한다.
- 충돌(Conflict)이 있으면 PR 작성자가 **머지 전에 해결**한다.
- 머지 방식은 **Create a merge commit(일반 머지)**으로 통일한다. (아래 설명 참고)
- 머지 후 내 fork의 작업 브랜치를 삭제하고, **내 fork의 `main`을 원본과 동기화**한다.

#### 💡 일반 머지(Create a merge commit)란?

PR 안의 커밋을 **그대로 `main`에 붙이고**, 합친 지점에 머지 커밋을 하나 더 만드는 방식이다.

```text
내 브랜치 커밋: feat: 매칭 구현 / fix: 점수 계산 오류 수정   (2개)
       ↓ Create a merge commit
원본 main:     feat: 매칭 구현
               fix: 점수 계산 오류 수정
               Merge pull request #00 from .../feat/C1-blind-matching
```

- 작업한 커밋이 하나하나 `main`에 남아서, 나중에 **어떤 커밋에서 무엇이 바뀌었는지** 추적하기 쉽다.
- 대신 커밋이 그대로 남으므로 `수정`, `ㅇㅇ` 같은 메시지를 쓰지 않는다. (3장 커밋 규칙)
- PR 전에 `git merge main`으로 생긴 머지 커밋도 함께 남는다. (작업 흐름상 정상)
- 머지한 브랜치를 계속 재사용하면 충돌이 생기기 쉬우므로, **머지 후에는 브랜치를 삭제**한다.
- 선택 위치: PR 하단 초록 머지 버튼 옆 **▼** → **Create a merge commit**
### PR 크기

- 한 PR은 **기능 하나**만 담는다.
- 변경 파일이 너무 많으면 (대략 20개 이상) 쪼개서 올린다.

---

## 5. 작업 흐름

### 처음 한 번만 (초기 세팅)

```bash
# 1. GitHub에서 원본 저장소(dongjin0503/Silhouette)를 Fork

# 2. 내 fork를 clone
git clone https://github.com/내아이디/Silhouette.git
cd Silhouette
```

### 전체 흐름

```text
Sync fork → 브랜치 생성 → 작업/커밋 → 최신 main pull 후 내 브랜치에 merge → 내 fork로 push → 원본에 PR → 리뷰 → 머지 → Sync fork → 브랜치 삭제
```

### 🔄 Sync fork (원본 최신 내용 받아오기)

fork는 만든 시점의 복사본이라, 원본이 바뀌어도 **자동으로 따라오지 않는다.** 그래서 작업 전에 직접 동기화한다.

1. GitHub에서 **내 fork 저장소** 페이지로 이동
2. 파일 목록 위쪽의 **`Sync fork`** 버튼 클릭
3. **`Update branch`** 클릭
4. 내 컴퓨터(로컬)에도 반영한다.

```bash
git checkout main
git pull origin main
```

> ⚠️ `Sync fork`는 **GitHub에 있는 내 fork만** 최신으로 만든다. 로컬에는 `git pull origin main`을 꼭 해줘야 한다.  
> ⚠️ 버튼에 "This branch is up to date"라고 나오면 이미 최신이라 할 일이 없다.  
> ⚠️ fork의 `main`에 직접 커밋하면 Sync가 꼬인다. 그래서 `main`에서는 작업하지 않는다.

### 작업할 때마다

```bash
# 1. (위의 Sync fork 먼저 하고) 로컬 main 최신화
git checkout main
git pull origin main

# 2. 작업 브랜치 만들기 (요구사항ID 포함)
git checkout -b feat/C1-blind-matching

# 3. 작업 후 커밋
git add .
git commit -m "feat: 블라인드 랜덤 매칭 구현"

# 4. PR 올리기 전에 최신 main을 받아 내 브랜치에 합치기 (아래 '작업 중에 원본이 바뀌었다면'과 같음)
git checkout main
git pull origin main
git checkout feat/C1-blind-matching
git merge main

# 5. 내 fork로 push
git push origin feat/C1-blind-matching

# 6. GitHub에서 PR 생성
#    내 fork의 feat/C1-blind-matching → 원본의 main
```

### 작업 중에 원본이 바뀌었다면 (PR 올리기 전에는 항상)

다른 팀원의 PR이 머지되어 원본 `main`이 바뀌면, 내 브랜치에도 그 내용을 합쳐서 **PR 올리기 전에 충돌을 미리 해결**한다. 바뀌었는지 모르겠으면 PR 올리기 전에 항상 한 번 한다.

```bash
# 1. GitHub에서 Sync fork → Update branch
# 2. 로컬 main 최신화
git checkout main
git pull origin main

# 3. 내 작업 브랜치로 돌아와서 main 내용 합치기
git checkout feat/C1-blind-matching
git merge main
```

> 💡 `rebase`는 push 시 force가 필요해서 사용하지 않는다. `merge main`을 쓴다.

### PR이 머지된 후

1. GitHub에서 **Sync fork → Update branch** (내 fork의 `main`이 원본과 같아짐)
2. 로컬 정리

```bash
git checkout main
git pull origin main

# 다 쓴 작업 브랜치 삭제
git branch -D feat/C1-blind-matching
git push origin --delete feat/C1-blind-matching
```

> 💡 PR 머지 직후 PR 페이지에 뜨는 **`Delete branch`** 버튼으로 fork의 브랜치를 지워도 된다. 이 경우 로컬 브랜치(`git branch -D`)만 지우면 된다.  
> ⚠️ `git branch -d`는 로컬 `main`을 pull 받기 전이면 "머지 안 됨"으로 거부될 수 있다. PR이 머지된 걸 확인했다면 `-D`로 삭제한다.

### 하루 작업 루틴

- **작업 시작 전**: Sync fork → `git pull origin main` → 작업 브랜치로 이동
- **작업 종료 전**: 커밋 & 내 fork로 push (로컬에만 두지 않는다)

### 충돌(Conflict) 발생 시

1. 당황하지 않는다.
2. 충돌 난 파일을 열어 `<<<<<<<`, `=======`, `>>>>>>>` 부분을 확인한다.
3. 상대방 코드를 지우지 말고, **작성한 팀원과 상의**해서 합친다.
4. 해결 후 `git add` → `git commit` 한다.

---

## 6. 네이밍 규칙

### 6-1. 클래스 이름

계층별 접미사는 아래 표대로 쓰고, `DAO`·`DTO`는 **전부 대문자**로 쓴다. (`Dao`, `Dto` ❌ → `DAO`, `DTO` ⭕)

| 계층 | 접미사 | 예시 |
|---|---|---|
| Controller | `Controller` | `MatchingController` |
| Service | `Service` | `MatchingService` |
| DAO | `DAO` | `MatchingDAO` |
| DTO | `DTO` | `ProfileDTO` |
| Entity / VO | 도메인 이름 | `Member`, `Matching` |

### 6-2. DB 네이밍

- 테이블, 컬럼: **snake_case, 소문자**
- 테이블명은 **단수형** 통일 → `member`, `post_file`
- PK는 `테이블명_seq`, FK는 `대상테이블_seq` (예: `post_file` 테이블의 PK `post_file_seq`, FK `post_seq`)
- 시퀀스 이름은 `seq_테이블명`으로 통일 (예: `seq_member`, `seq_match_history`) → 배경: [트러블슈팅 1번](./TROUBLESHOOTING.md#1-시퀀스-이름-접두사접미사-혼용으로-인한-충돌)
- 시퀀스를 새로 만들거나 이름을 바꿀 때 테이블에 데이터가 있으면 `START WITH (PK 최댓값 + 1)`로 만든다. (1부터 시작하면 기존 PK와 겹쳐 `ORA-00001`)
- DB는 팀이 함께 쓰므로, 테이블·시퀀스를 바꾸는 작업은 미리 공지하고 PR 본문에 SQL 스크립트(`ALTER TABLE` 등)를 함께 적는다.
- 생성/수정 시간 컬럼: `created_at`, `updated_at`
- **DB 예약어는 테이블/컬럼명으로 쓰지 않는다.** (`user`, `match`, `order`, `group`, `comment` 등 → `member`, `matching`, `orders` 등으로 대체)

예: `member`, `match_history`, `chat_room`

### 6-3. 자바 코드 기본 규칙

- 클래스: `PascalCase` / 변수, 메서드: `camelCase`
- **단, DTO의 멤버 필드만 예외로 `snake_case`를 쓴다.** getter/setter 등 메서드는 DTO 안에서도 `camelCase`다. (6-4 참고)
- 패키지: 소문자만 (예: `com.silhouette.match`)
- 들여쓰기는 팀 IDE 설정에 맞추고, 임의로 포맷터를 바꾸지 않는다. (포맷만 바뀐 큰 변경은 `style:` 커밋으로 따로 올린다)

### 6-4. DTO 필드 네이밍과 MyBatis 매핑

**DTO의 멤버 필드는 DB 컬럼과 같은 `snake_case`(소문자)로, getter/setter는 `camelCase`로 쓴다.**

```java
public class LiveRoomDTO {
    private Long live_room_seq;   // ⭕ 필드: 컬럼과 같은 snake_case
    private Long liveRoomSeq;     // ❌ 필드에 camelCase 금지

    public Long getLiveRoomSeq() { return live_room_seq; }              // ⭕ 메서드: camelCase
    public void setLiveRoomSeq(Long live_room_seq) { this.live_room_seq = live_room_seq; }
    public Long getLive_room_seq() { return live_room_seq; }            // ❌ IDE 자동 생성 이름 그대로 쓰지 않는다
}
```

- 이 프로젝트는 `map-underscore-to-camel-case`를 **쓰지 않는다.** 필드명이 컬럼명과 같아야 조회 결과가 자동으로 들어간다.
- SELECT에서 camelCase 별칭(`AS memberSeq`)을 쓰지 않는다. 컬럼명을 그대로 쓴다.
  - ⭕ `SELECT member_seq, created_at FROM member`
  - ❌ `SELECT member_seq AS memberSeq FROM member`
- 조인 등으로 컬럼명이 겹치거나 계산 컬럼을 쓸 때는 **snake_case 별칭**을 쓴다.
  - 예: `SELECT COUNT(*) AS viewer_count`, `m.nickname AS host_nickname`
- getter/setter는 **camelCase**로 쓴다. (예: `getLiveRoomSeq()`, IDE가 만든 `getLive_room_seq()`는 이름을 바꾼다)
- `#{}` 파라미터(INSERT/UPDATE 값, WHERE 조건 등)는 getter 이름을 따라 camelCase로 쓴다. → `#{memberSeq}`
- API JSON 키는 getter 이름을 따라 **camelCase**가 되므로, 프론트에서도 같은 이름을 쓴다. → `room.liveRoomSeq`
- DTO 필드명이나 getter/setter 이름을 바꿀 때는 **매퍼 XML(컬럼·별칭·`#{}`)과 프론트 코드를 같은 커밋에서 함께** 바꾼다.
- 새 DTO·매퍼를 만들거나 필드명을 바꾸면, 조회 결과와 요청 값이 **null로 들어오지 않는지 꼭 확인**한다.
  - 이름이 안 맞으면 에러 없이 조용히 null이 되거나, `There is no getter for property ...` 예외가 난다.
- 이 규칙을 정하게 된 배경은 [트러블슈팅 2번](./TROUBLESHOOTING.md#2-dto-필드-네이밍camelcase--snake_case-혼용으로-인한-충돌)을 참고한다.

### 6-5. API·서버 주소

- 새 REST API 경로는 `/api/기능명`으로 시작한다. (예: `/api/live`, `/api/chat`)
- 서버 주소(IP, 포트)를 코드에 직접 쓰지 않는다. REST는 `api/client.js`의 `Client`를 쓰고, WebSocket 주소도 공통 설정 한 곳에서 가져온다.
  - ❌ `'ws://10.5.4.15/chat'`, `'http://10.5.4.15/members/signup'`

---

## 7. 보안 규칙

- **비밀번호, API 키, DB 접속 정보는 절대 커밋하지 않는다.**
  - 한 번 올라가면 히스토리에 영원히 남는다. 지워도 소용없다.
- `application.properties`(또는 `.yml`)는 `.gitignore`에 추가하고,  
  대신 `application.properties.example` 파일을 올려 **항목 이름만** 공유한다.
- 실수로 올렸다면 **즉시 팀에 알리고**, 해당 키/비밀번호를 **폐기 후 재발급**한다.
- 개인정보(실제 이름, 전화번호, 사진)는 테스트 데이터에 쓰지 않는다. (소개팅 서비스이므로 특히 주의)
- **로그인한 회원은 서버에서 JWT로만 판단한다.** 컨트롤러는 `@RequestAttribute("id") String loginId`를 쓰고, 클라이언트가 보낸 `memberSeq`·`loginId`를 믿지 않는다. (남의 데이터를 조회·수정·삭제할 수 있게 됨)
  - WebSocket(STOMP)은 연결할 때 세션에 저장한 `userId`를 쓴다.
- 로그인 검사(`LoginValidator`) 제외 경로는 그 대신 다른 검증(예: LiveKit webhook 서명)이 있을 때만 추가한다.
- 업로드 파일은 서버에서 크기와 형식을 다시 검사한다.
- 비밀값(DB 비밀번호, API secret, JWT secret)은 채팅·메신저에도 붙여넣지 않는다. 노출됐다면 재발급한다.

---

## 8. 자주 하는 실수 대처법

| 상황 | 해결 |
|---|---|
| 커밋 메시지를 잘못 썼다 (아직 push 전) | `git commit --amend -m "새 메시지"` |
| push한 커밋을 고치고 싶다 | amend 금지. 새 커밋을 추가한다 |
| 마지막 커밋을 취소하고 싶다 (변경 내용 유지) | `git reset --soft HEAD~1` |
| 엉뚱한 브랜치에서 작업했다 | `git stash` → 올바른 브랜치로 이동 → `git stash pop` |
| 작업하던 걸 잠깐 치워두고 싶다 | `git stash` / 복구는 `git stash pop` |
| 파일 하나의 변경을 되돌리고 싶다 | `git restore 파일명` |
| 내 fork가 원본보다 뒤처졌다 | GitHub에서 `Sync fork` → `Update branch` 후, 로컬에서 `git pull origin main` |
| fork의 `main`에 실수로 커밋했다 | 혼자 해결하지 말고 팀(GIT 담당자)에게 먼저 공유 |
| 이미 push한 커밋을 되돌려야 한다 | 혼자 판단하지 말고 **팀에 먼저 공유** 후 `git revert` |

> ⚠️ **`git push --force`는 사용 금지.** 팀원의 작업이 날아갈 수 있다.  
> ⚠️ **`git reset --hard`**는 변경 내용이 완전히 사라지니 신중하게.

> 💡 개발 중 겪은 문제와 해결 과정은 [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)에 기록한다. 비슷한 문제가 생기면 먼저 찾아보고, 새로 해결한 문제는 목차와 본문 맨 위에 추가한다.

---

## 📝 변경 이력

| 날짜 | 내용 | 작성자 |
|---|---|---|
| 2026.11.11 | 최초 작성 | 서현수 |
| 2026.11.11 | 라벨 삭제, 커밋/머지 규칙 수정, 네이밍 규칙(7번)만 남기고 코드 컨벤션 정리 | 서현수 |
| 2026.11.12 | DB 네이밍 수정(FK `_seq`, 시퀀스명 규칙), fork main 작업 금지, 요구사항ID 규칙, 본인 PR 머지 규칙, push 후 amend 금지, 템플릿 경로, 자바 코드 기본 규칙, DB 예약어 규칙 추가 | 서현수 |
| 2026.11.13 | 요구사항ID(C1 등) 대문자 허용, 브랜치 예시를 요구사항ID 형식으로 변경 | 서현수 |
| 2026.11.16 | PR 제목 형식 변경, 작업 흐름 수정 | 서현수 |
| 2026.11.16 | 커밋 및 PR 타입 통일, `update` 타입 추가, `style`과 `design` 통합 | 서현수 |
| 2026.11.20 | 시퀀스 생성 시 시작 번호·DB 변경 스크립트 규칙, MyBatis 매핑(6-4), API·서버 주소(6-5), JWT 회원 판단·업로드 검사(보안), PR 범위·빌드 확인 규칙 추가 | 서현수 |
| 2026.11.24 | DTO 멤버 필드 snake_case 통일, getter/setter·`#{}`·JSON 키는 camelCase(6-3, 6-4 개정), camelCase 별칭 금지, 이름 변경 시 매퍼·프론트 동시 수정 규칙 추가 | 서현수 |
| 2026.11.24 | 6-4 코드 블록 닫힘 누락 수정, PK 규칙(`테이블명_seq`)·테이블명 예시·접미사 표기·커밋 예시(Oracle) 정정, `#{}` 규칙 범위 명확화 | 서현수 |
| 2026.11.24 | TROUBLESHOOTING.md 참조 안내 추가(문서 상단, 6-2, 6-4, 8), PR 전 최신 main merge 단계를 작업 흐름에 명시 | 서현수 |
