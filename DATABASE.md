# Silhouette DB 스키마

Silhouette 백엔드가 사용하는 Oracle 스키마 문서입니다. 운영 DB는 AWS EC2(medium)에서 실행하며, 여기에 올린 덤프(`silhouette.dmp`)를 기준으로 정리했습니다.

- 테이블 53개, 시퀀스 47개
- DDL: [`database/schema.sql`](./database/schema.sql)
- 기초 데이터: [`database/seed.sql`](./database/seed.sql) (이용권 상품, 매칭 설정, 금칙어, 라이브 필터 단어)

## 목차

- [DB 구성 방법](#db-구성-방법)
- [작성 규칙](#작성-규칙)
- [ERD](#erd)
- [테이블 명세](#테이블-명세)

## DB 구성 방법

1. 애플리케이션용 Oracle 계정으로 접속해 `schema.sql`을 실행합니다. 시퀀스 → 테이블 → 주석 → PK/UNIQUE → 인덱스 → CHECK → FK 순서로 만들어집니다.
2. `seed.sql`을 실행해 기초 데이터를 넣습니다. 마지막에 `COMMIT`이 들어 있습니다.
3. `application.properties`의 `spring.datasource.*`에 접속 정보를 넣습니다.
4. 관리자 계정은 화면에서 만들 수 없습니다. 일반 회원으로 가입한 뒤 DB에서 권한을 바꿉니다.

   ```sql
   UPDATE MEMBER SET ROLE = 'ROLE_ADMIN' WHERE LOGIN_ID = '관리자아이디';
   COMMIT;
   ```

```bash
sqlplus 계정/비밀번호@//호스트:1521/서비스명 @database/schema.sql
```

```bash
sqlplus 계정/비밀번호@//호스트:1521/서비스명 @database/seed.sql
```

> 덤프의 회원·게시글·채팅·결제 등 실제 데이터는 개인정보가 섞여 있어 `seed.sql`에 넣지 않았습니다.

## 작성 규칙

| 항목 | 규칙 | 예 |
|---|---|---|
| 테이블·컬럼 | 대문자 스네이크 케이스 | `MEMBER_PROFILE`, `CREATED_AT` |
| PK | `<테이블>_SEQ` NUMBER, 시퀀스 `SEQ_<테이블>`로 채번 | `POST_SEQ` ← `SEQ_POST.NEXTVAL` |
| 회원 참조 | `MEMBER_SEQ`, 역할이 있으면 `<역할>_SEQ` | `REPORTER_SEQ`, `HOST_SEQ` |
| 여부 컬럼 | `CHAR(1)` 또는 `VARCHAR2(1)`, 값은 `Y` / `N` | `IS_DELETED`, `ACTIVE_YN` |
| 일시 | `DATE` 또는 `TIMESTAMP`, 기본값 `SYSDATE` / `SYSTIMESTAMP` | `CREATED_AT` |
| 제약조건 | `PK_`, `FK_`, `UK_`, `CK_` 접두어 | `FK_POST_MEMBER` |

FK 제약조건은 일부 테이블에만 걸려 있습니다. 채팅, 친구, 알림, 지갑, 출석 등의 `MEMBER_SEQ`는 FK 없이 애플리케이션에서 관리하는 논리적 참조입니다.

## ERD

![Silhouette ERD 전체 관계도](./database/erd/00-overview.png)

- 실선은 FK 제약조건이 걸린 관계, 점선은 제약조건 없이 코드에서만 참조하는 관계입니다.
- 회원(`MEMBER`)을 참조하는 테이블은 선 대신 `● 회원 FK`(FK 제약조건), `○ 회원 참조`(코드에서만 참조)로 표시했습니다.
- 컬럼까지 보려면 아래 도메인별 상세 ERD를 보세요.

| 도메인 | 상세 ERD |
|---|---|
| 회원 · 프로필 | [01-member.png](./database/erd/01-member.png) |
| 알고리즘 매칭 | [02-matching.png](./database/erd/02-matching.png) |
| 블라인드 매칭 · 채팅 | [03-blind.png](./database/erd/03-blind.png) |
| 일반 채팅 · 친구 · 알림 | [04-chat.png](./database/erd/04-chat.png) |
| 라이브 방송 | [05-live.png](./database/erd/05-live.png) |
| 이용권 · 결제 | [06-ticket.png](./database/erd/06-ticket.png) |
| 커뮤니티 | [07-community.png](./database/erd/07-community.png) |
| 고객센터 | [08-support.png](./database/erd/08-support.png) |
| 신고 · 제재 | [09-report.png](./database/erd/09-report.png) |
| 이벤트 · AI | [10-event.png](./database/erd/10-event.png) |

## 테이블 명세

도메인마다 상세 ERD를 먼저 싣고 테이블별 컬럼을 정리했습니다. 상세 ERD의 `(FK)`는 제약조건 없이 코드에서만 참조하는 컬럼, `?`는 NULL 허용 컬럼입니다.

`NULL` 열의 `N`은 NOT NULL입니다. 비고의 `A / B / C`는 CHECK 제약조건이 허용하는 값입니다. 컬럼 설명은 DB 주석(COMMENT)을 옮겼습니다.

### 회원 · 프로필

![회원 · 프로필 ERD](./database/erd/01-member.png)

#### MEMBER

회원 계정. 로그인 아이디, SHA-512 비밀번호, 연락처·주소, 권한(`ROLE`), 상태(`MEMBER_STATUS`: ACTIVE / SUSPENDED / WITHDRAWN)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_SEQ` | NUMBER | N |  | PK |
| `LOGIN_ID` | VARCHAR2(30) | N |  |  |
| `PASSWORD` | VARCHAR2(255) | N |  |  |
| `NAME` | VARCHAR2(30) | N |  |  |
| `NICKNAME` | VARCHAR2(50) | N |  |  |
| `PHONE` | VARCHAR2(20) | N |  |  |
| `EMAIL` | VARCHAR2(100) | N |  |  |
| `GENDER` | VARCHAR2(10) | N |  |  |
| `BIRTH_DATE` | DATE | N |  |  |
| `ZIPCODE` | VARCHAR2(10) | N |  |  |
| `ADDRESS1` | VARCHAR2(200) | N |  |  |
| `ADDRESS2` | VARCHAR2(200) | N |  |  |
| `ROLE` | VARCHAR2(20) | N |  |  |
| `MEMBER_STATUS` | VARCHAR2(20) | N |  |  |
| `CREATED_AT` | DATE | N |  |  |

#### MEMBER_PROFILE

온보딩에서 입력한 프로필 (회원당 1건)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_PROFILE_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  | UNIQUE, FK → `MEMBER.MEMBER_SEQ` |
| `NICKNAME` | VARCHAR2(30) | N |  |  |
| `MBTI` | VARCHAR2(10) | N |  |  |
| `JOB` | VARCHAR2(50) | N |  |  |
| `HEIGHT` | NUMBER | N |  |  |
| `WEIGHT` | NUMBER | N |  |  |
| `INTRODUCTION` | VARCHAR2(1000) | N |  |  |
| `LOVE_TYPE` | VARCHAR2(50) | N |  |  |
| `HOBBY` | VARCHAR2(300) | N |  |  |
| `FAVORITE` | VARCHAR2(300) | N |  |  |
| `DISLIKE` | VARCHAR2(300) | N |  |  |
| `DRINKING` | VARCHAR2(50) | N |  |  |
| `SMOKING` | VARCHAR2(50) | N |  |  |
| `RELIGION` | VARCHAR2(50) | N |  |  |
| `FOOD_PREFERENCE` | VARCHAR2(300) | N |  |  |
| `FACE_TYPE` | VARCHAR2(50) | N |  |  |
| `SKIN_TYPE` | VARCHAR2(50) | N |  |  |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |
| `MILITARY_STATUS` | VARCHAR2(30) | Y |  |  |
| `BODY_TYPE` | VARCHAR2(200) | Y |  |  |

#### IDEAL_TYPE

이상형 체크리스트. 회원을 `LOGIN_ID`로 연결

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `IDEAL_TYPE_SEQ` | NUMBER(19,0) | N |  | PK |
| `LOGIN_ID` | VARCHAR2(50) | N |  |  |
| `AGE_MIN` | NUMBER(3,0) | Y |  |  |
| `AGE_MAX` | NUMBER(3,0) | Y |  |  |
| `MIN_HEIGHT` | NUMBER(3,0) | Y |  |  |
| `MAX_HEIGHT` | NUMBER(3,0) | Y |  |  |
| `BODY_TYPE` | VARCHAR2(100) | Y |  |  |
| `MBTI_PREF` | VARCHAR2(100) | Y |  |  |
| `SMOKING_PREF` | VARCHAR2(20) | Y |  |  |
| `DRINKING_PREF` | VARCHAR2(20) | Y |  |  |
| `MEMO` | VARCHAR2(500) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(6) | Y | `CURRENT_TIMESTAMP` |  |
| `UPDATED_AT` | TIMESTAMP(6) | Y | `CURRENT_TIMESTAMP` |  |
| `MILITARY_PREF` | VARCHAR2(100) | Y |  |  |

#### PROFILE_IMAGE

프로필 사진 (GCS 저장, 현재 회원당 1장)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `PROFILE_IMAGE_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `ORIGINAL_NAME` | VARCHAR2(255) | N |  |  |
| `STORED_NAME` | VARCHAR2(255) | N |  |  |
| `FILE_URL` | VARCHAR2(1000) | N |  |  |
| `REVIEW_STATUS` | VARCHAR2(20) | N |  |  |
| `SORT_ORDER` | NUMBER(1,0) | N | `1` |  |

#### PHOTO_REVIEW

관리자 프로필 사진 심사 대기열과 Sightengine AI 점수

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `PHOTO_REVIEW_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `PHOTO_URL` | VARCHAR2(500) | N |  |  |
| `AI_SCORE` | NUMBER(5,2) | Y | `0` |  |
| `IS_AI_SUSPECT` | CHAR(1) | N | `'N'` |  |
| `STATUS` | VARCHAR2(20) | N | `'PENDING'` |  |
| `REJECT_REASON` | VARCHAR2(300) | Y |  |  |
| `REVIEWED_AT` | DATE | Y |  |  |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |

#### MEMBER_BLOCK

회원 간 차단 관계 (블라인드 매칭, 프로필 조회에서 제외)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_BLOCK_SEQ` | NUMBER(19,0) | N |  | PK |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `BLOCKED_MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |

- UNIQUE `UK_MEMBER_BLOCK_1` (MEMBER_SEQ, BLOCKED_MEMBER_SEQ)

### 알고리즘 매칭

![알고리즘 매칭 ERD](./database/erd/02-matching.png)

#### MATCH_QUEUE

알고리즘(이상형) 매칭 대기열 (회원당 1건)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_SEQ` | NUMBER | N |  | PK, FK → `MEMBER.MEMBER_SEQ` |
| `MATCH_TYPE` | VARCHAR2(10) | N |  | BLIND / IDEAL |
| `STATUS` | VARCHAR2(10) | N |  | WAITING / MATCHED |
| `REQUESTED_AT` | TIMESTAMP(3) | N | `SYSTIMESTAMP` |  |

#### IDEAL_MATCHING

알고리즘 매칭 결과와 상호 점수

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `IDEAL_MATCHING_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ_1` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `MEMBER_SEQ_2` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `SCORE` | NUMBER(5,2) | N |  |  |
| `SCORE_1_TO_2` | NUMBER(5,2) | N |  |  |
| `SCORE_2_TO_1` | NUMBER(5,2) | N |  |  |
| `STATUS` | VARCHAR2(15) | N |  | MATCHED / ENDED / CANCELED |
| `MATCHED_AT` | TIMESTAMP(3) | N | `SYSTIMESTAMP` |  |
| `ENDED_AT` | TIMESTAMP(3) | Y |  |  |

- INDEX `IX_IDEAL_MATCHING_M1` (MEMBER_SEQ_1, MATCHED_AT)
- INDEX `IX_IDEAL_MATCHING_M2` (MEMBER_SEQ_2, MATCHED_AT)
- INDEX `IDX_IDEAL_MATCHING_AT` (MATCHED_AT)
- CHECK `CK_IDEAL_MATCHING_SELF`: `MEMBER_SEQ_1 <> MEMBER_SEQ_2`

#### SYS_MATCHING_CONFIG

관리자 매칭 설정 (키-값)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CONFIG_KEY` | VARCHAR2(50) | N |  | PK |
| `CONFIG_VALUE` | VARCHAR2(100) | N |  |  |
| `DESCRIPTION` | VARCHAR2(200) | Y |  |  |
| `UPDATED_AT` | TIMESTAMP(3) | N |  |  |

### 블라인드 매칭 · 채팅

![블라인드 매칭 · 채팅 ERD](./database/erd/03-blind.png)

#### BLIND_MATCHING

블라인드 매칭 결과와 양쪽의 GO/STOP 선택

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BLIND_MATCHING_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ_1` | NUMBER | N |  |  |
| `MEMBER_SEQ_2` | NUMBER | N |  |  |
| `STATUS` | VARCHAR2(15) | N |  |  |
| `MATCHED_AT` | TIMESTAMP(3) | N |  |  |
| `VOTE_1` | VARCHAR2(10) | Y |  |  |
| `VOTE_2` | VARCHAR2(10) | Y |  |  |

- INDEX `IDX_BLIND_MATCHING_AT` (MATCHED_AT)

#### BLIND_CHAT_ROOM

블라인드 채팅방 (제한 시간, 결론 후 연결된 일반 채팅방)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BLIND_CHAT_ROOM_SEQ` | NUMBER | N |  | PK |
| `BLIND_MATCHING_SEQ` | NUMBER | Y |  | UNIQUE, FK → `BLIND_MATCHING.BLIND_MATCHING_SEQ` |
| `LINKED_CHAT_ROOM_SEQ` | NUMBER | Y |  | FK → `CHAT_ROOM.CHAT_ROOM_SEQ` |
| `TIME_LIMIT_MIN` | NUMBER(4,0) | N |  |  |
| `STARTED_AT` | TIMESTAMP(3) | N |  |  |
| `EXPIRE_AT` | TIMESTAMP(3) | N |  |  |
| `STATUS` | VARCHAR2(10) | N |  |  |
| `ENDED_AT` | TIMESTAMP(3) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(3) | N |  |  |

#### BLIND_CHAT_MESSAGE

블라인드 채팅 메시지

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BLIND_CHAT_MESSAGE_SEQ` | NUMBER | N |  | PK |
| `BLIND_CHAT_ROOM_SEQ` | NUMBER | N |  | FK → `BLIND_CHAT_ROOM.BLIND_CHAT_ROOM_SEQ` |
| `SENDER_SEQ` | NUMBER | Y |  | FK → `AI_REPLY_SUGGESTION.MEMBER_SEQ` |
| `MSG_TYPE` | VARCHAR2(10) | N |  |  |
| `CONTENT` | VARCHAR2(1000) | N |  |  |
| `AI_REPLY_SUGGESTION_SEQ` | NUMBER | Y |  | UNIQUE, FK → `AI_REPLY_SUGGESTION.AI_REPLY_SUGGESTION_SEQ` |
| `FILTERED_YN` | CHAR(1) | N |  |  |
| `READ_AT` | TIMESTAMP(3) | Y |  |  |
| `SENT_AT` | TIMESTAMP(3) | N |  |  |

- UNIQUE `UK_BLIND_CHAT_MESSAGE_1` (BLIND_CHAT_MESSAGE_SEQ, BLIND_CHAT_ROOM_SEQ)
- FK `FK_BLIND_CHAT_MESSAGE_03` (AI_REPLY_SUGGESTION_SEQ, BLIND_CHAT_ROOM_SEQ, SENDER_SEQ) → `AI_REPLY_SUGGESTION` (AI_REPLY_SUGGESTION_SEQ, BLIND_CHAT_ROOM_SEQ, MEMBER_SEQ)

#### AI_REPLY_SUGGESTION

Gemini가 만든 블라인드 채팅 추천 답변 (3개씩 묶음)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `AI_REPLY_SUGGESTION_SEQ` | NUMBER | N |  | PK |
| `BLIND_CHAT_ROOM_SEQ` | NUMBER | N |  | FK → `BLIND_CHAT_ROOM.BLIND_CHAT_ROOM_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `BATCH_KEY` | VARCHAR2(36) | N |  |  |
| `TRIGGER_MESSAGE_SEQ` | NUMBER | Y |  | FK → `BLIND_CHAT_MESSAGE.BLIND_CHAT_MESSAGE_SEQ` |
| `TONE_TYPE` | VARCHAR2(20) | Y |  |  |
| `SUGGESTION` | VARCHAR2(1000) | N |  |  |
| `SELECTED_YN` | CHAR(1) | N |  |  |
| `EDITED_YN` | CHAR(1) | N |  |  |
| `MODEL_NAME` | VARCHAR2(50) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(3) | N |  |  |

- UNIQUE `UK_AI_REPLY_SUGGESTION_1` (AI_REPLY_SUGGESTION_SEQ, BLIND_CHAT_ROOM_SEQ, MEMBER_SEQ)
- FK `FK_AI_REPLY_SUGGESTION_02` (TRIGGER_MESSAGE_SEQ, BLIND_CHAT_ROOM_SEQ) → `BLIND_CHAT_MESSAGE` (BLIND_CHAT_MESSAGE_SEQ, BLIND_CHAT_ROOM_SEQ)

### 일반 채팅 · 친구 · 알림

![일반 채팅 · 친구 · 알림 ERD](./database/erd/04-chat.png)

#### CHAT_ROOM

일반 채팅방 (1:1, 그룹, 매칭 후 생성된 방)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_ROOM_SEQ` | NUMBER | N |  | PK |
| `ROOM_NAME` | VARCHAR2(100) | Y |  |  |
| `ROOM_TYPE` | VARCHAR2(20) | N |  |  |
| `MATCHING_SEQ` | NUMBER | Y |  |  |
| `CREATED_BY` | NUMBER | N |  |  |
| `ROOM_STATUS` | VARCHAR2(20) | N |  |  |
| `CREATED_AT` | DATE | N |  |  |
| `CLOSED_AT` | DATE | Y |  |  |

#### CHAT_PARTICIPANT

채팅방 참여자와 방장 여부

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_PARTICIPANT_SEQ` | NUMBER | N |  | PK |
| `CHAT_ROOM_SEQ` | NUMBER | N |  | FK → `CHAT_ROOM.CHAT_ROOM_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `PARTICIPANT_ROLE` | VARCHAR2(20) | N |  |  |
| `PARTICIPANT_STATUS` | VARCHAR2(20) | N |  |  |
| `JOINED_AT` | DATE | N |  |  |
| `LEFT_AT` | DATE | Y |  |  |

- UNIQUE `UK_CHAT_PARTICIPANT_1` (CHAT_ROOM_SEQ, MEMBER_SEQ)

#### CHAT_ROOM_LIST

회원별 채팅방 목록 상태 (마지막 읽은 메시지, 나가기·삭제)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_ROOM_LIST_SEQ` | NUMBER(19,0) | N |  | PK |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `CHAT_ROOM_SEQ` | NUMBER(19,0) | N |  | FK → `CHAT_ROOM.CHAT_ROOM_SEQ` |
| `STATUS` | VARCHAR2(10) | N |  |  |
| `LAST_READ_MESSAGE_SEQ` | NUMBER(19,0) | N |  |  |
| `DELETED_MESSAGE_SEQ` | NUMBER(19,0) | Y |  |  |
| `LEFT_AT` | TIMESTAMP(6) | Y |  |  |
| `DELETED_AT` | TIMESTAMP(6) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |

- UNIQUE `UK_CHAT_ROOM_LIST_1` (MEMBER_SEQ, CHAT_ROOM_SEQ)

#### CHAT_MESSAGE

일반 채팅 메시지 (텍스트, 사진, 음성, 파일, 시스템 메시지)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_MESSAGE_SEQ` | NUMBER | N |  | PK |
| `CHAT_ROOM_SEQ` | NUMBER | N |  | FK → `CHAT_ROOM.CHAT_ROOM_SEQ` |
| `SENDER_SEQ` | NUMBER | Y |  |  |
| `MESSAGE_TYPE` | VARCHAR2(20) | N |  |  |
| `SYSTEM_EVENT_TYPE` | VARCHAR2(20) | Y |  |  |
| `MESSAGE_CONTENT` | CLOB | Y |  |  |
| `CREATED_AT` | DATE | N |  |  |
| `DELETED_YN` | CHAR(1) | N |  |  |

#### CHAT_MESSAGE_READ

메시지 읽음 기록

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_MESSAGE_READ_SEQ` | NUMBER | N |  | PK |
| `CHAT_MESSAGE_SEQ` | NUMBER | N |  | FK → `CHAT_MESSAGE.CHAT_MESSAGE_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  |  |

- UNIQUE `UK_CHAT_MESSAGE_READ_1` (CHAT_MESSAGE_SEQ, MEMBER_SEQ)

#### CHAT_ATTACHMENT

채팅 첨부파일 (GCS)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_ATTACHMENT_SEQ` | NUMBER | N |  | PK |
| `CHAT_MESSAGE_SEQ` | NUMBER | N |  | FK → `CHAT_MESSAGE.CHAT_MESSAGE_SEQ` |
| `ORIGINAL_NAME` | VARCHAR2(255) | N |  |  |
| `STORED_NAME` | VARCHAR2(255) | N |  |  |
| `FILE_URL` | VARCHAR2(1000) | N |  |  |
| `FILE_TYPE` | VARCHAR2(20) | N |  |  |
| `FILE_SIZE` | NUMBER | Y |  |  |
| `DURATION` | NUMBER | Y |  |  |
| `CREATED_AT` | DATE | N |  |  |

#### CHAT_INVITATION

채팅방 초대

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHAT_INVITATION_SEQ` | NUMBER | N |  | PK |
| `CHAT_ROOM_SEQ` | NUMBER | N |  | FK → `CHAT_ROOM.CHAT_ROOM_SEQ` |
| `INVITER_SEQ` | NUMBER | N |  |  |
| `INVITEE_SEQ` | NUMBER | N |  |  |
| `INVITATION_STATUS` | VARCHAR2(20) | N |  |  |
| `INVITED_AT` | DATE | N |  |  |
| `RESPONDED_AT` | DATE | Y |  |  |

#### MEMBER_FRIEND

친구 요청과 친구 관계 (`FRIEND_STATUS`: PENDING / ACCEPTED / REJECTED)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_FRIEND_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `FRIEND_MEMBER_SEQ` | NUMBER | N |  |  |
| `FRIEND_STATUS` | VARCHAR2(20) | N |  |  |

- UNIQUE `UK_MEMBER_FRIEND_1` (MEMBER_SEQ, FRIEND_MEMBER_SEQ)
- CHECK `CK_MEMBER_FRIEND_1`: `MEMBER_SEQ <> FRIEND_MEMBER_SEQ`

#### MEMBER_NOTIFICATION

회원 알림 (친구 요청, 채팅 초대 등)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `NOTIFICATION_SEQ` | NUMBER | N |  | PK |
| `RECEIVER_SEQ` | NUMBER | N |  |  |
| `SENDER_SEQ` | NUMBER | Y |  |  |
| `NOTIFICATION_TYPE` | VARCHAR2(30) | N |  |  |
| `REFERENCE_SEQ` | NUMBER | Y |  |  |
| `NOTIFICATION_CONTENT` | VARCHAR2(500) | N |  |  |
| `READ_YN` | CHAR(1) | N | `'N'` |  |

### 라이브 방송

![라이브 방송 ERD](./database/erd/05-live.png)

#### LIVE_ROOM

라이브 방송. 방송자당 방송 중(`LIVE`) 방은 1개만 허용 (`UX_LIVE_ROOM_ONAIR`)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_ROOM_SEQ` | NUMBER | N |  | PK |
| `HOST_SEQ` | NUMBER | N |  |  |
| `TITLE` | VARCHAR2(100) | N |  |  |
| `DESCRIPTION` | VARCHAR2(1000) | Y |  |  |
| `THUMBNAIL_URL` | VARCHAR2(500) | Y |  |  |
| `STATUS` | VARCHAR2(10) | N |  |  |
| `STARTED_AT` | TIMESTAMP(3) | Y |  |  |
| `ENDED_AT` | TIMESTAMP(3) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(3) | N |  |  |
| `CATEGORY` | VARCHAR2(20) | N | `'ETC'` | TALK / MUKBANG / MUSIC / TRAVEL / STUDY / ETC |
| `DISCONNECTED_AT` | TIMESTAMP(3) | Y |  |  |
| `ENDED_BY` | VARCHAR2(10) | Y |  | HOST / TIMEOUT / ADMIN |
| `END_REASON` | VARCHAR2(500) | Y |  |  |

- UNIQUE INDEX `UX_LIVE_ROOM_ONAIR` (CASE STATUS WHEN 'LIVE' THEN HOST_SEQ END)

#### LIVE_HASHTAG

방송 해시태그

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_HASHTAG_SEQ` | NUMBER | N |  | PK |
| `LIVE_ROOM_SEQ` | NUMBER | N |  | FK → `LIVE_ROOM.LIVE_ROOM_SEQ` |
| `TAG` | VARCHAR2(40) | N |  |  |

- UNIQUE `UQ_LIVE_HASHTAG` (LIVE_ROOM_SEQ, TAG)

#### LIVE_VIEWER

시청 기록과 강퇴 여부

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_VIEWER_SEQ` | NUMBER | N |  | PK |
| `LIVE_ROOM_SEQ` | NUMBER | N |  | FK → `LIVE_ROOM.LIVE_ROOM_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `JOINED_AT` | TIMESTAMP(3) | N |  |  |
| `LEFT_AT` | TIMESTAMP(3) | Y |  |  |
| `KICKED_YN` | CHAR(1) | N | `'N'` | Y / N |

- INDEX `IX_LIVE_VIEWER_ROOM` (LIVE_ROOM_SEQ, LEFT_AT)

#### LIVE_CHAT

방송 채팅 (방송이 끝나면 신고된 채팅만 보존)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_CHAT_SEQ` | NUMBER | N |  | PK |
| `LIVE_ROOM_SEQ` | NUMBER | N |  | FK → `LIVE_ROOM.LIVE_ROOM_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `CONTENT` | VARCHAR2(400) | N |  |  |
| `CREATED_AT` | TIMESTAMP(3) | N | `SYSTIMESTAMP` |  |

- INDEX `IX_LIVE_CHAT_ROOM` (LIVE_ROOM_SEQ)

#### LIVE_BAN

방송자가 차단한 회원 (내 모든 방송에 적용)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_BAN_SEQ` | NUMBER | N |  | PK |
| `HOST_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `CREATED_AT` | TIMESTAMP(3) | N | `SYSTIMESTAMP` |  |

- UNIQUE `UQ_LIVE_BAN` (HOST_SEQ, MEMBER_SEQ)

#### LIVE_REPORT

방송·방송 채팅 신고

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LIVE_REPORT_SEQ` | NUMBER | N |  | PK |
| `LIVE_ROOM_SEQ` | NUMBER | N |  | FK → `LIVE_ROOM.LIVE_ROOM_SEQ` |
| `LIVE_CHAT_SEQ` | NUMBER | Y |  | FK → `LIVE_CHAT.LIVE_CHAT_SEQ` |
| `REPORTER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `REASON` | VARCHAR2(20) | N |  | ADULT / ABUSE / SPAM / ETC |
| `DETAIL` | VARCHAR2(500) | Y |  |  |
| `STATUS` | VARCHAR2(10) | N | `'WAIT'` | WAIT / DONE |
| `CREATED_AT` | TIMESTAMP(3) | N | `SYSTIMESTAMP` |  |

#### FILTER_WORD

라이브 채팅 필터 단어 (서버 시작 시 메모리 캐싱)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `FILTER_WORD_SEQ` | NUMBER | N |  | PK |
| `BAD_WORD` | VARCHAR2(100) | N |  | UNIQUE |
| `ADMIN_SEQ` | NUMBER | Y |  |  |
| `CREATED_AT` | TIMESTAMP(3) | N |  |  |

### 이용권 · 결제

![이용권 · 결제 ERD](./database/erd/06-ticket.png)

#### TICKET_PRODUCT

이용권 상품

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `TICKET_PRODUCT_SEQ` | NUMBER | N |  | PK |
| `PRODUCT_NAME` | VARCHAR2(100) | N |  |  |
| `TICKET_COUNT` | NUMBER | N |  |  |
| `PRICE` | NUMBER | N |  |  |
| `ACTIVE_YN` | CHAR(1) | N |  |  |
| `CREATED_AT` | DATE | N |  |  |

#### MEMBER_WALLET

회원 이용권·마일리지 잔액 보조 테이블 (회원당 1건). 잔액 기준은 원장의 마지막 `BALANCE_AFTER`이며, 동시 차감을 막는 잠금에 사용

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MEMBER_WALLET_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  | UNIQUE |
| `TICKET_BALANCE` | NUMBER | N |  |  |
| `MILEAGE_BALANCE` | NUMBER | N |  |  |
| `UPDATED_AT` | DATE | N |  |  |

#### PAYMENT

결제 주문 (PortOne 결제 ID로 검증)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `PAYMENT_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `TICKET_PRODUCT_SEQ` | NUMBER | N |  | FK → `TICKET_PRODUCT.TICKET_PRODUCT_SEQ` |
| `PG_TRANSACTION_ID` | VARCHAR2(200) | Y |  | UNIQUE |
| `PAYMENT_METHOD` | VARCHAR2(30) | Y |  |  |
| `PRODUCT_PRICE` | NUMBER | N |  |  |
| `MILEAGE_USED` | NUMBER | N |  |  |
| `PAYMENT_AMOUNT` | NUMBER | N |  |  |
| `TICKET_COUNT` | NUMBER | N |  |  |
| `PAYMENT_STATUS` | VARCHAR2(30) | N |  |  |
| `PAID_AT` | DATE | Y |  |  |
| `CREATED_AT` | DATE | N |  |  |

#### PAYMENT_CANCEL

결제 취소(환불) 내역

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `PAYMENT_CANCEL_SEQ` | NUMBER | N |  | PK |
| `PAYMENT_SEQ` | NUMBER | N |  | FK → `PAYMENT.PAYMENT_SEQ` |
| `PG_CANCEL_ID` | VARCHAR2(200) | Y |  | UNIQUE |
| `CANCEL_AMOUNT` | NUMBER | N |  |  |
| `CANCEL_REASON` | VARCHAR2(500) | Y |  |  |
| `CANCELLED_AT` | DATE | N |  |  |

#### TICKET_LEDGER

이용권 증감 이력 (결제, 출석 보상, 매칭 사용 등)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `TICKET_LEDGER_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `PAYMENT_SEQ` | NUMBER | Y |  | FK → `PAYMENT.PAYMENT_SEQ` |
| `SOURCE_TYPE` | VARCHAR2(30) | N |  |  |
| `CHANGE_AMOUNT` | NUMBER | N |  |  |
| `BALANCE_AFTER` | NUMBER | N |  |  |
| `DESCRIPTION` | VARCHAR2(300) | Y |  |  |
| `CREATED_AT` | DATE | N |  |  |

#### MILEAGE_LEDGER

마일리지 증감 이력

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MILEAGE_LEDGER_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `PAYMENT_SEQ` | NUMBER | Y |  | FK → `PAYMENT.PAYMENT_SEQ` |
| `SOURCE_TYPE` | VARCHAR2(30) | N |  |  |
| `CHANGE_AMOUNT` | NUMBER | N |  |  |
| `BALANCE_AFTER` | NUMBER | N |  |  |
| `DESCRIPTION` | VARCHAR2(300) | Y |  |  |
| `CREATED_AT` | DATE | N |  |  |

### 커뮤니티

![커뮤니티 ERD](./database/erd/07-community.png)

#### POST

게시글 (`BOARD_TYPE`: FREE 자유 / ANON 익명)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `POST_SEQ` | NUMBER(19,0) | N |  | PK |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `TITLE` | VARCHAR2(200) | N |  |  |
| `CONTENT` | CLOB | N |  |  |
| `VIEW_COUNT` | NUMBER(10,0) | N |  |  |
| `RECOMMEND_COUNT` | NUMBER(10,0) | N |  |  |
| `COMMENT_COUNT` | NUMBER(10,0) | N |  |  |
| `IS_DELETED` | CHAR(1) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |
| `DELETED_AT` | TIMESTAMP(6) | Y |  |  |
| `CATEGORY` | VARCHAR2(50) | N | `'자유'` |  |
| `BOARD_TYPE` | VARCHAR2(20) | N | `'FREE'` | FREE / ANON |

#### POST_FILE

게시글 첨부파일 (GCS)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `POST_FILE_SEQ` | NUMBER(19,0) | N |  | PK |
| `POST_SEQ` | NUMBER(19,0) | N |  | FK → `POST.POST_SEQ` |
| `ORIGINAL_NAME` | VARCHAR2(255) | N |  |  |
| `STORED_NAME` | VARCHAR2(255) | N |  |  |
| `FILE_PATH` | VARCHAR2(500) | N |  |  |
| `FILE_SIZE` | NUMBER(19,0) | N |  |  |
| `FILE_TYPE` | VARCHAR2(10) | N |  |  |
| `SORT_ORDER` | NUMBER(3,0) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |

#### POST_COMMENT

댓글·대댓글 (`PARENT_POST_COMMENT_SEQ`로 계층)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `POST_COMMENT_SEQ` | NUMBER(19,0) | N |  | PK |
| `POST_SEQ` | NUMBER(19,0) | N |  | FK → `POST.POST_SEQ` |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `PARENT_POST_COMMENT_SEQ` | NUMBER(19,0) | Y |  | FK → `POST_COMMENT.POST_COMMENT_SEQ` |
| `CONTENT` | VARCHAR2(1000) | N |  |  |
| `IS_DELETED` | CHAR(1) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |

#### POST_RECOMMEND

게시글 추천 (회원당 1회)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `POST_RECOMMEND_SEQ` | NUMBER(19,0) | N |  | PK |
| `POST_SEQ` | NUMBER(19,0) | N |  | FK → `POST.POST_SEQ` |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |

- UNIQUE `UK_POST_RECOMMEND_1` (POST_SEQ, MEMBER_SEQ)

#### POST_BOOKMARK

게시글 북마크

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `POST_BOOKMARK_SEQ` | NUMBER | N |  | PK, 북마크 번호 (SEQ_POST_BOOKMARK) |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ`, 북마크한 회원 |
| `POST_SEQ` | NUMBER | N |  | FK → `POST.POST_SEQ`, 북마크한 게시글 |
| `CREATED_AT` | TIMESTAMP(6) | N | `systimestamp` | 북마크한 일시 |
| `UPDATED_AT` | TIMESTAMP(6) | N | `systimestamp` | 수정일시 |

- UNIQUE `UK_POST_BOOKMARK` (MEMBER_SEQ, POST_SEQ)
- INDEX `IDX_POST_BOOKMARK_MEMBER` (MEMBER_SEQ, POST_BOOKMARK_SEQ DESC)

### 고객센터

![고객센터 ERD](./database/erd/08-support.png)

#### NOTICE

공지사항

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `NOTICE_SEQ` | NUMBER(19,0) | N |  | PK |
| `ADMIN_SEQ` | NUMBER(19,0) | N |  |  |
| `UPDATED_BY` | NUMBER(19,0) | Y |  |  |
| `TITLE` | VARCHAR2(200) | N |  |  |
| `CONTENT` | CLOB | N |  |  |
| `IS_PINNED` | CHAR(1) | N |  |  |
| `VIEW_COUNT` | NUMBER(10,0) | N |  |  |
| `IS_DELETED` | CHAR(1) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |
| `DELETED_AT` | TIMESTAMP(6) | Y |  |  |

#### FAQ

자주 묻는 질문

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `FAQ_SEQ` | NUMBER(19,0) | N |  | PK |
| `ADMIN_SEQ` | NUMBER(19,0) | N |  |  |
| `CATEGORY` | VARCHAR2(20) | N |  |  |
| `QUESTION` | VARCHAR2(300) | N |  |  |
| `ANSWER` | CLOB | N |  |  |
| `SORT_ORDER` | NUMBER(10,0) | N |  |  |
| `IS_ACTIVE` | CHAR(1) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |

#### QNA

1:1 문의 (비밀글 비밀번호는 BCrypt)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `QNA_SEQ` | NUMBER(19,0) | N |  | PK |
| `MEMBER_SEQ` | NUMBER(19,0) | N |  |  |
| `TITLE` | VARCHAR2(200) | N |  |  |
| `CONTENT` | CLOB | N |  |  |
| `IS_SECRET` | CHAR(1) | N |  |  |
| `ANSWER_STATUS` | VARCHAR2(10) | N |  |  |
| `IS_DELETED` | CHAR(1) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |
| `SECRET_PASSWORD` | VARCHAR2(100) | Y |  |  |

#### QNA_ANSWER

1:1 문의 관리자 답변 (문의당 1건)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `QNA_ANSWER_SEQ` | NUMBER(19,0) | N |  | PK |
| `QNA_SEQ` | NUMBER(19,0) | N |  | UNIQUE, FK → `QNA.QNA_SEQ` |
| `ADMIN_SEQ` | NUMBER(19,0) | N |  |  |
| `UPDATED_BY` | NUMBER(19,0) | Y |  |  |
| `CONTENT` | CLOB | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N |  |  |
| `UPDATED_AT` | TIMESTAMP(6) | N |  |  |

### 신고 · 제재

![신고 · 제재 ERD](./database/erd/09-report.png)

#### REPORT

게시글·댓글 신고 (같은 대상은 1회만)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `REPORT_SEQ` | NUMBER | N |  | PK |
| `REPORTER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `REPORTED_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `TARGET_TYPE` | VARCHAR2(20) | N |  | POST / COMMENT |
| `TARGET_SEQ` | NUMBER | N |  |  |
| `REASON_TYPE` | VARCHAR2(20) | N |  | SPAM / ABUSE / OBSCENE / FRAUD / PRIVACY / ETC |
| `REASON_DETAIL` | VARCHAR2(1000) | Y |  |  |
| `TARGET_CONTENT` | VARCHAR2(2000) | Y |  |  |
| `STATUS` | VARCHAR2(20) | N | `'WAITING'` | WAITING / DONE / REJECTED |
| `ADMIN_SEQ` | NUMBER | Y |  | FK → `MEMBER.MEMBER_SEQ` |
| `ADMIN_MEMO` | VARCHAR2(1000) | Y |  |  |
| `PROCESSED_AT` | TIMESTAMP(6) | Y |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |
| `UPDATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |

- UNIQUE `UK_REPORT_ONCE` (REPORTER_SEQ, TARGET_TYPE, TARGET_SEQ)
- INDEX `IDX_REPORT_STATUS` (STATUS, CREATED_AT)
- INDEX `IDX_REPORT_REPORTED` (REPORTED_SEQ)
- CHECK `CK_REPORT_NOT_SELF`: `REPORTER_SEQ <> REPORTED_SEQ`

#### BLACKLIST

이용 정지 이력 (기간, 해제 정보)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BLACKLIST_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `ADMIN_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `REPORT_SEQ` | NUMBER | Y |  | FK → `REPORT.REPORT_SEQ` |
| `REASON` | VARCHAR2(1000) | N |  |  |
| `START_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |
| `END_AT` | TIMESTAMP(6) | Y |  |  |
| `RELEASED_AT` | TIMESTAMP(6) | Y |  |  |
| `RELEASED_BY` | NUMBER | Y |  | FK → `MEMBER.MEMBER_SEQ` |
| `CREATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |
| `UPDATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |

- INDEX `IDX_BLACKLIST_MEMBER` (MEMBER_SEQ)
- CHECK `CK_BLACKLIST_PERIOD`: `END_AT IS NULL OR END_AT > START_AT`

#### BANNED_WORD

관리자 금칙어 (게시글·댓글에 적용)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BANNED_WORD_SEQ` | NUMBER | N |  | PK |
| `WORD` | VARCHAR2(100) | N |  | UNIQUE |
| `CATEGORY` | VARCHAR2(30) | N |  |  |
| `REPLACEMENT` | VARCHAR2(100) | Y | `'***'` |  |
| `USE_YN` | CHAR(1) | N | `'Y'` |  |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |

### 이벤트 · AI

![이벤트 · AI ERD](./database/erd/10-event.png)

#### ATTENDANCE

출석 기록과 보상

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `ATTENDANCE_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  |  |
| `ATTEND_DATE` | DATE | N |  |  |
| `CONTINUOUS_DAYS` | NUMBER(4,0) | N |  |  |
| `REWARD_YN` | CHAR(1) | N |  |  |
| `REWARD_MILEAGE` | NUMBER(5,0) | N | `10` |  |
| `REWARD_TICKET` | NUMBER(2,0) | N | `0` |  |

- UNIQUE `UK_ATTENDANCE_1` (MEMBER_SEQ, ATTEND_DATE)
- INDEX `IDX_ATTENDANCE_DATE_MEMBER` (ATTEND_DATE, MEMBER_SEQ)

#### FOOD_TEST_RESULT

음식 취향 테스트 결과

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `FOOD_TEST_RESULT_SEQ` | NUMBER | N |  | PK, 음식 테스트 결과 고유번호 |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ`, 회원 고유번호 |
| `RESULT_TYPE` | VARCHAR2(50) | N |  | 결과 유형 코드 |
| `RESULT_TITLE` | VARCHAR2(100) | N |  | 결과 유형명 |
| `RESULT_EMOJI` | VARCHAR2(20) | Y |  |  |
| `TAGS` | VARCHAR2(500) | Y |  | 추출된 케미 태그 목록 |
| `RECOMMEND_MENU` | VARCHAR2(300) | Y |  |  |
| `ANSWERS` | VARCHAR2(100) | Y |  | 15개 문항별 선택지 번호 이력 |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |

#### LOVE_VALUE_TEST_RESULT

연애 가치관 테스트 결과

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `LOVE_VALUE_TEST_RESULT_SEQ` | NUMBER | N |  | PK, 연애 가치관 테스트 결과 고유번호 |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ`, 회원 고유번호 |
| `RESULT_TYPE` | VARCHAR2(50) | N |  | 결과 유형 코드 |
| `RESULT_TITLE` | VARCHAR2(100) | N |  | 결과 유형명 |
| `RESULT_EMOJI` | VARCHAR2(20) | Y |  | 대표 이모지 |
| `TAGS` | VARCHAR2(500) | Y |  | 추출된 연애 가치관 태그 목록 |
| `IDEAL_MATCH_DESC` | VARCHAR2(300) | Y |  | 추천 이상형 매칭 포인트 |
| `ANSWERS` | VARCHAR2(100) | Y |  | 15개 문항별 선택지 번호 이력 |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |

#### MBTI_TEST_RESULT

MBTI 연애 스타일 테스트 결과

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `MBTI_TEST_RESULT_SEQ` | NUMBER | N |  | PK, MBTI 테스트 결과 고유번호 |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ`, 회원 고유번호 |
| `MBTI_TYPE` | VARCHAR2(10) | N |  | 도출된 MBTI 4자리 유형 |
| `RESULT_TITLE` | VARCHAR2(100) | N |  | MBTI 연애 스타일 유형명 |
| `RESULT_EMOJI` | VARCHAR2(20) | Y |  |  |
| `TAGS` | VARCHAR2(500) | Y |  | 연애 스타일 해시태그 목록 |
| `BEST_MATCH_MBTI` | VARCHAR2(20) | Y |  | 추천 궁합 MBTI 유형 |
| `MATCH_DESC` | VARCHAR2(300) | Y |  | 궁합 및 연애 스타일 요약 |
| `ANSWERS` | VARCHAR2(100) | Y |  | 20개 문항별 선택지 번호 이력 |
| `CREATED_AT` | DATE | N | `SYSDATE` |  |

#### BEAUTY_TEST

AI 외모 테스트 결과

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `BEAUTY_TEST_SEQ` | NUMBER | N |  | PK |
| `MEMBER_SEQ` | NUMBER | N |  | FK → `MEMBER.MEMBER_SEQ` |
| `SCORE` | NUMBER(3,2) | N |  |  |
| `SCORE100` | NUMBER(3,0) | N |  |  |
| `GRADE` | VARCHAR2(2) | N |  |  |
| `CREATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |
| `UPDATED_AT` | TIMESTAMP(6) | N | `SYSTIMESTAMP` |  |
| `PHOTO_COUNT` | NUMBER(1,0) | N | `1` |  |

- INDEX `IDX_BEAUTY_TEST_MEMBER` (MEMBER_SEQ)

#### CHATBOT

AI 챗봇이 답변할 때 검색하는 참고 데이터 (질문·답변, 지역, 음식 등)

| 컬럼 | 타입 | NULL | 기본값 | 비고 |
|---|---|:---:|---|---|
| `CHATBOT_SEQ` | NUMBER | N |  | PK |
| `QUESTION` | VARCHAR2(1000) | N |  |  |
| `ANSWER` | VARCHAR2(4000) | N |  |  |
| `CATEGORY` | VARCHAR2(100) | Y |  |  |
| `ACTIVITY` | VARCHAR2(100) | Y |  |  |
| `REGION` | VARCHAR2(100) | Y |  |  |
| `FOOD` | VARCHAR2(100) | Y |  |  |
