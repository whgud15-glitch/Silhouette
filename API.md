# 📡 Silhouette API 명세서

Silhouette 백엔드(Spring Boot)가 제공하는 **REST API**, **WebSocket(STOMP) 실시간 통신**, 그리고 연동한 **외부 API**를 정리한 문서입니다.
모든 내용은 `backend/src/main/java/com/app/silhouette` 아래 컨트롤러 기준으로 작성했습니다.

---

## 📑 목차

1. [공통 규칙](#1-공통-규칙)
   - [1.1. 서버 주소](#11-서버-주소)
   - [1.2. 인증 (JWT)](#12-인증-jwt)
   - [1.3. JSON 키 형식](#13-json-키-형식)
   - [1.4. 응답 및 오류 형식](#14-응답-및-오류-형식)
2. [WebSocket (STOMP)](#2-websocket-stomp)
3. [REST API](#3-rest-api)
   - [3.1. 인증 · 회원가입 · 계정 찾기](#31-인증--회원가입--계정-찾기)
   - [3.2. 마이페이지](#32-마이페이지)
   - [3.3. 프로필 · 온보딩](#33-프로필--온보딩)
   - [3.4. 알고리즘 매칭 · 내 주변 추천](#34-알고리즘-매칭--내-주변-추천)
   - [3.5. 블라인드 매칭 · 블라인드 채팅](#35-블라인드-매칭--블라인드-채팅)
   - [3.6. 일반 채팅](#36-일반-채팅)
   - [3.7. 친구](#37-친구)
   - [3.8. 알림](#38-알림)
   - [3.9. 라이브 방송](#39-라이브-방송)
   - [3.10. 이용권 · 결제](#310-이용권--결제)
   - [3.11. 커뮤니티 게시판 · 댓글 · 북마크](#311-커뮤니티-게시판--댓글--북마크)
   - [3.12. 고객센터 (공지 · FAQ · Q&A)](#312-고객센터-공지--faq--qa)
   - [3.13. 신고](#313-신고)
   - [3.14. 이벤트 · 출석체크](#314-이벤트--출석체크)
   - [3.15. AI 챗봇](#315-ai-챗봇)
   - [3.16. AI 외모 테스트](#316-ai-외모-테스트)
   - [3.17. 관리자](#317-관리자)
4. [외부 연동 API](#4-외부-연동-api)

---

## 1. 공통 규칙

### 1.1. 서버 주소

| 환경 | 프론트엔드 | 백엔드 (REST · WebSocket) |
|---|---|---|
| 로컬 개발 | `http://localhost:5173` | `http://localhost` (80 포트) |
| 같은 네트워크 팀원 PC | `http://<내 IP>:5173` | `http://<내 IP>` |
| 배포 | `https://silhouette.love` (Firebase Hosting) | `https://dev1.silhouette.love` (GCP Compute Engine + Nginx, `.env.production`의 `VITE_API_BASE_URL`) |

- 프론트엔드는 서버 주소를 `frontend/src/api/client.js`(REST)와 `frontend/src/api/ws.js`(WebSocket)에서만 만듭니다.
- `VITE_API_BASE_URL`이 없으면 페이지를 연 주소의 호스트로 요청합니다. (`http` → `ws`, `https` → `wss`)
- CORS·WebSocket 허용 주소는 `app.cors.allowed-origins`로 바꿀 수 있습니다. 기본값은 `localhost`, `127.0.0.1`, `10.*`, `192.168.*`의 5173 포트와 Firebase Hosting 주소, `https://silhouette.love`입니다. 빈 값으로 두면 모든 주소가 막히므로, 기본값을 쓰려면 줄을 지웁니다.
- 요청 본문은 `application/json`, 파일 업로드는 `multipart/form-data`를 사용합니다.

### 1.2. 인증 (JWT)

1. `POST /auth/login`으로 로그인하면 JWT를 받습니다. 토큰의 `sub`에 로그인 아이디가 들어 있습니다.
2. 이후 요청마다 헤더에 토큰을 넣습니다.

   ```http
   Authorization: Bearer <token>
   ```

3. `LoginValidator` 인터셉터가 **아래 공개 경로를 뺀 모든 요청**의 토큰을 확인합니다. 토큰이 없거나 만료·위조되면 `401`을 반환합니다.

| 공개 경로 (토큰 불필요) |
|---|
| `/auth/login`, `/members/signup`, `/members/idCheck`, `/members/nicknameCheck` |
| `/members/phone/**`, `/members/find-id/**`, `/members/find-pw/**` |
| `/api/profile/image/**` (프로필 사진 파일) |
| `/api/notices/**`, `/api/faqs/**` (목록·상세는 공개, 작성·수정·삭제는 서비스에서 관리자 확인) |
| `/api/livekit/webhook` (LiveKit 서명으로 따로 검증) |
| `/chat`, `/blind`, `/live` (STOMP 핸드셰이크, `CONNECT` 프레임에서 토큰 확인) |

- 관리자 전용 API는 토큰의 회원을 DB에서 조회해 권한(`MEMBER.ROLE`)이 `ROLE_ADMIN`이 아니면 `403`을 반환합니다.
- 서버는 화면이 보낸 `loginId`를 믿지 않고 **항상 토큰에서 회원을 꺼냅니다.**

이 문서의 **인증** 열은 다음을 뜻합니다.

| 표기 | 의미 |
|---|---|
| 공개 | 토큰 없이 호출 가능 |
| 회원 | 로그인 토큰 필요 |
| 관리자 | 관리자 계정 토큰 필요 |
| 방송자 | 해당 방송을 연 회원만 가능 |

### 1.3. JSON 키 형식

DTO 필드는 `snake_case`, getter/setter는 `camelCase`로 작성하는 것이 팀 규칙입니다. ([CONVENTION.md 6-4](./CONVENTION.md))
Jackson은 **getter 이름**으로 JSON 키를 만들기 때문에, 대부분의 API는 `camelCase` 키를 주고받습니다.

```json
{ "roomSeq": 12, "mySlot": 1, "remainingSeconds": 840 }
```

다음 모듈은 getter도 `snake_case`라서 JSON 키가 `snake_case`입니다. 요청을 보낼 때 주의하세요.

| 모듈 | 예시 키 |
|---|---|
| 회원가입 (`MembersDTO`) | `login_Id`, `birth_Date`, `member_Seq` |
| 일반 채팅 (`/api/chat`) | `chat_room_seq`, `message_content`, `sender_seq` |
| 친구 (`/api/chat/friends`) | `friend_member_seq`, `member_friend_seq` |
| 알림 (`/api/notifications`) | `notification_seq`, `read_yn`, `notification_type` |

### 1.4. 응답 및 오류 형식

- 성공하면 `200 OK`와 함께 DTO, 목록, 또는 간단한 `Map`을 반환합니다. 본문 없이 `200`만 반환하는 API도 있습니다.
- 목록 API 중 페이지를 나누는 API는 다음 형식을 씁니다.

  ```json
  { "list": [ ... ], "totalCount": 42, "totalPages": 5, "page": 1 }
  ```

- 오류 본문은 컨트롤러마다 조금 다릅니다.

| 형식 | 사용하는 곳 |
|---|---|
| 문자열 (`"매칭 대기를 취소했어요."`) | 블라인드, 알고리즘 매칭, 라이브, 일반 채팅, 친구 |
| `{ "message": "..." }` | 로그인, 마이페이지, 외모 테스트, 출석체크 |
| `{ "success": false, "message": "..." }` | 휴대폰 인증, 계정 찾기, 이벤트, 관리자 |
| `{ "status": 500, "message": "..." }` | DB 연결·쿼리 오류 (`GlobalExceptionHandler`가 SQL 예외를 숨김) |

| 상태 코드 | 의미 |
|---|---|
| `400` | 필수값 누락, 형식 오류, 비즈니스 규칙 위반 |
| `401` | 토큰 없음, 만료, 위조 |
| `402` | 무료 이상형 매칭 횟수와 이용권이 모두 없음 |
| `403` | 권한 없음 (관리자 전용, 남의 글·방 접근, 정지·탈퇴 계정 로그인) |
| `404` | 대상 없음 |
| `409` | 중복 (닉네임, 이미 등록한 프로필, 이미 처리한 결제 등) |
| `429` | 요청 제한 (외모 테스트 주 1회, AI 추천 답변 등) |
| `502` | 외부 결제 서버(PortOne) 조회 실패 |
| `503` | AI 서버 미설정·미가동 |
| `504` | AI 추천 답변 응답 시간 초과 |

---

## 2. WebSocket (STOMP)

| 항목 | 값 |
|---|---|
| 핸드셰이크 주소 | `/chat` (일반 채팅·친구·알림), `/blind` (블라인드), `/live` (라이브 채팅) |
| 발행 prefix | `/pub` |
| 구독 prefix | `/sub` (Simple Broker) |
| 인증 | `CONNECT` 프레임 헤더에 `Authorization: Bearer <token>` |

세 주소는 같은 브로커를 쓰므로, 어느 주소로 연결하든 아래 목적지를 모두 사용할 수 있습니다. 기능별로 연결을 나눈 것입니다.

`JwtChannelInterceptor`가 `CONNECT`에서 토큰을 확인하고, `SUBSCRIBE`에서 구독 권한을 확인합니다. 권한이 없으면 프레임을 버립니다.

### 발행 (클라이언트 → 서버)

| 목적지 | 본문 | 설명 |
|---|---|---|
| `/pub/chat/send` | `{ "chat_room_seq": 3, "message_content": "안녕" }` | 일반 채팅 메시지 (1~500자, 방 참여자만) |
| `/pub/match/join` | 없음 | 블라인드 매칭 대기열 등록 |
| `/pub/match/cancel` | 없음 | 블라인드 매칭 대기 취소 |
| `/pub/live/chat` | `{ "liveRoomSeq": 7, "content": "안녕하세요" }` | 라이브 채팅 (1~100자, 금칙어·도배 필터) |

### 구독 (서버 → 클라이언트)

| 목적지 | 구독 권한 | 받는 메시지 |
|---|---|---|
| `/sub/chat/{chatRoomSeq}` | 그 방 참여자 | 새 메시지(`ChattingMessageDTO`), 이미지·음성·파일 메시지, `{ type: "CHAT_MESSAGE_UPDATED", message }`, `{ type: "CHAT_MESSAGE_DELETED", chat_message_seq }`, `{ type: "ROOM_MEMBERS_UPDATED" }` |
| `/sub/user/{loginId}/match` | 본인 아이디만 | 블라인드 매칭 결과 `{ status, roomSeq?, message? }` |
| `/sub/blind/chat/{roomSeq}` | 그 블라인드 방의 두 참여자 | 블라인드 메시지, 단계 변경(투표·결론) 이벤트 |
| `/sub/live/{liveRoomSeq}` | 방송 중이고, 방송자이거나 강퇴·차단되지 않은 회원 | `LiveMessageDTO` (`type`: `CHAT`, `SYSTEM`, `ROOM_UPDATE`, `KICKED`, `END`) |
| `/sub/friends/{memberSeq}` | 로그인 회원 | `"FRIEND_LIST_UPDATED"` (친구 요청 수락 시) |
| `/sub/notifications/{memberSeq}` | 로그인 회원 | `{ type: "NOTIFICATION_CREATED", notification_seq }` |

블라인드 매칭 결과의 `status` 값은 다음과 같습니다.

| status | 의미 |
|---|---|
| `MATCHED` | 매칭 성공. `roomSeq`로 블라인드 채팅방 이동 (진행 중인 방이 있으면 그 방 번호) |
| `NO_TICKET` | 오늘 무료 횟수를 다 쓰고 이용권도 없음 |
| `BUSY` | 알고리즘 매칭 대기 중이라 블라인드 매칭을 같이 돌릴 수 없음 |
| `MAINTENANCE` | 관리자가 매칭을 점검 모드로 꺼 둠 |

---

## 3. REST API

### 3.1. 인증 · 회원가입 · 계정 찾기

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `POST` | `/auth/login` | 로그인, JWT 발급 | 공개 | `{ "id", "pw" }` |
| `POST` | `/members/signup` | 회원가입 (휴대폰 인증 완료 필요) | 공개 | `{ "login_Id", "password", "name", "nickname", "phone", "email", "gender", "birth_Date", "zipcode", "address1", "address2" }` |
| `GET` | `/members/idCheck` | 아이디 사용 가능 여부 → `true`/`false` | 공개 | `?loginId=` |
| `GET` | `/members/nicknameCheck` | 닉네임 사용 가능 여부 → `true`/`false` | 공개 | `?nickname=` |
| `POST` | `/members/phone/send` | 휴대폰 인증번호 SMS 발송 (3분 유효) | 공개 | `{ "phone" }` |
| `POST` | `/members/phone/verify` | 인증번호 확인 → `{ verified, message }` | 공개 | `{ "phone", "code" }` |
| `POST` | `/members/find-id/send` | 아이디 찾기 인증번호 발송 | 공개 | `{ "name", "phone" }` |
| `POST` | `/members/find-id/verify` | 인증 후 아이디 반환 → `{ success, loginId }` | 공개 | `{ "name", "phone", "code" }` |
| `POST` | `/members/find-pw/send` | 비밀번호 찾기 인증번호 발송 | 공개 | `{ "loginId", "name", "phone" }` |
| `POST` | `/members/find-pw/verify` | 비밀번호 찾기 인증번호 확인 | 공개 | `{ "loginId", "name", "phone", "code" }` |
| `POST` | `/members/find-pw/reset` | 새 비밀번호 설정 (인증 완료 후) | 공개 | `{ "loginId", "name", "phone", "newPassword" }` |
| `GET` | `/api/members/me/role` | 관리자 여부 → `{ "admin": true }` | 회원 | - |

로그인 응답:

```json
{ "token": "eyJhbGciOi...", "id": "silhouette01", "role": "ROLE_USER" }
```

- 아이디·비밀번호가 틀리면 `401`, 탈퇴(`WITHDRAWN`)·정지(`SUSPENDED`) 계정이면 `403`을 반환합니다.
- 비밀번호는 SHA-512로 해시해 비교합니다.

### 3.2. 마이페이지

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/mypage/me` | 내 기본 정보 (`MyPageDTO`) | 회원 | - |
| `GET` | `/api/mypage/nickname-check` | 닉네임 사용 가능 여부 → `{ available }` | 회원 | `?nickname=` |
| `PUT` | `/api/mypage/me` | 닉네임·연락처·이메일·주소 수정 | 회원 | `{ "nickname", "phone", "email", "zipcode", "address1", "address2" }` |
| `POST` | `/api/mypage/withdraw` | 회원 탈퇴 (비밀번호 확인) | 회원 | `{ "password" }` |

- 닉네임은 영문·숫자·한글 2~20자이며 `admin`, `관리자`를 포함할 수 없습니다. 중복이면 `409`입니다.
- 휴대전화는 `010-XXXX-XXXX` 형식만 받습니다.

### 3.3. 프로필 · 온보딩

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/profile/status` | 온보딩 완료 여부 → `{ completed }` | 회원 | - |
| `GET` | `/api/profile/basic` | 상단 메뉴용 기본 정보 (닉네임, 성별, 나이) | 회원 | - |
| `POST` | `/api/profile/images` | 온보딩 프로필 사진 등록 (1장) | 회원 | `multipart`: `files` |
| `POST` | `/api/profile` | 온보딩 저장 (사진 먼저 등록 필요) → `{ completed: true }` | 회원 | `{ "profile": {...}, "ideal": {...} }` |
| `GET` | `/api/profile/me` | 내 프로필 + 이상형 + 사진 | 회원 | - |
| `PUT` | `/api/profile` | 프로필·이상형 수정 → `{ updated: true }` | 회원 | `{ "profile": {...}, "ideal": {...} }` |
| `GET` | `/api/profile/member/{memberSeq}` | 다른 회원 프로필 (이상형 제외, 차단 관계면 `403`) | 회원 | - |
| `GET` | `/api/profile/images` | 내 사진 목록 | 회원 | - |
| `PUT` | `/api/profile/images/{sortOrder}` | 사진 교체 (`sortOrder`는 `1`만 가능) | 회원 | `multipart`: `file` |
| `GET` | `/api/profile/image/{profileImageSeq}` | 사진 파일 (GCS에서 읽어 바이너리로 반환) | 공개 | - |

`profile` 객체 주요 필드: `mbti`, `job`, `height`, `weight`, `bodyType`, `introduction`, `loveType`, `hobby`, `favorite`, `dislike`, `drinking`, `smoking`, `religion`, `foodPreference`, `faceType`, `skinType`, `militaryStatus`(남성만)

`ideal` 객체 주요 필드 (선택): `ageMin`, `ageMax`, `minHeight`, `maxHeight`, `bodyType`, `mbtiPref`, `smokingPref`, `drinkingPref`, `militaryPref`(여성만, 쉼표 구분), `memo`

- 업로드한 사진은 Sightengine으로 AI 생성 이미지 여부를 검사하고 관리자 사진 심사 대기열에 올라갑니다.

### 3.4. 알고리즘 매칭 · 내 주변 추천

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `POST` | `/matching/ideal/start` | 이상형 매칭 신청 → `IdealMatchResultDTO` | 회원 | - |
| `GET` | `/matching/ideal/status` | 매칭 상태 확인 (대기 중 주기적으로 호출) | 회원 | - |
| `POST` | `/matching/ideal/cancel` | 매칭 대기 취소 | 회원 | - |
| `GET` | `/matching/ideal/ticket` | 남은 매칭 횟수 → `{ dailyLimit, dailyUsed, dailyRemaining, paidTickets }` | 회원 | - |
| `GET` | `/matching/ideal/room/{chatRoomSeq}/partner` | 매칭 채팅방 상대 프로필 (매칭 방이 아니면 `404`) | 회원 | - |
| `GET` | `/matching/nearby` | 내 주변 이성 추천 (최대 10명, 호출마다 순서 랜덤) | 회원 | - |

`IdealMatchResultDTO`:

```json
{ "status": "MATCHED", "partnerSeq": 21, "idealMatchingSeq": 5, "chatRoomSeq": 33, "score": 87.5 }
```

- `status`: `WAITING`(상대 대기 중) / `MATCHED`(매칭 성공) / `IDLE`(대기열에 없음) / `NO_TICKET`(대기 중 무료 횟수·이용권이 없어져 대기 종료)
- 신청할 때와 대기 중 상태를 확인할 때(3초마다) 후보를 찾습니다. 내 이상형 조건과 상대 이상형 조건을 서로 비교한 상호 점수가 기준점 이상이면 매칭됩니다.
- `IdealMatchingScheduler`는 10초마다 실행되며, 90초 넘게 상태 확인이 없는 대기자를 대기열에서 뺍니다.
- `/matching/nearby` 응답은 `{ myRegion, members: [...] }`이며, 각 회원의 `nearRank`는 `1`(같은 시·군·구), `2`(같은 시·도), `3`(다른 지역)입니다.

### 3.5. 블라인드 매칭 · 블라인드 채팅

매칭 대기열은 STOMP(`/pub/match/join`)로, 채팅방은 REST로 다룹니다. 실시간 수신은 `/sub/blind/chat/{roomSeq}`입니다.

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/blind/match/status` | 오늘 무료 매칭 남은 횟수·이용권 잔여 (`MatchLimitStatusDTO`) | 회원 | - |
| `GET` | `/api/blind/room/{roomSeq}` | 방 상태 (`BlindRoomStateDTO`) | 회원 | - |
| `GET` | `/api/blind/room/{roomSeq}/messages` | 이전 메시지 (새로고침 복원) | 회원 | - |
| `POST` | `/api/blind/room/{roomSeq}/messages` | 메시지 전송 | 회원 | `{ "content", "aiReplySuggestionSeq"? }` |
| `POST` | `/api/blind/room/{roomSeq}/vote` | GO / STOP 선택 | 회원 | `{ "vote": "GO" \| "STOP" }` |
| `POST` | `/api/blind/room/{roomSeq}/leave` | 대화 중 나가기 (STOP으로 처리) | 회원 | - |
| `GET` | `/api/blind/ai/status` | AI 추천 답변 사용 가능 여부 → `{ available }` | 회원 | - |
| `POST` | `/api/blind/room/{roomSeq}/suggestions` | 상대 마지막 메시지에 대한 답장 추천 3개 | 회원 | - |

`BlindRoomStateDTO` 주요 필드:

| 필드 | 설명 |
|---|---|
| `phase` | `CHAT`(대화 중) / `VOTE`(GO·STOP 선택 중) / `DONE`(결론) |
| `mySlot` | `1` 또는 `2`. 메시지의 `senderSlot`과 같으면 내 메시지 |
| `remainingSeconds`, `voteRemainingSeconds` | 대화·투표 남은 시간 |
| `myVote` | `GO` / `STOP` / `LEFT` / `null` |
| `result` | `CONTINUED`(둘 다 GO) / `ENDED` |
| `endReason` | `MINE` / `PARTNER_STOP` / `PARTNER_LEFT` / `TIMEOUT` |
| `linkedChatRoomSeq` | `CONTINUED`일 때 이동할 일반 채팅방 |
| `partnerNickname`, `partnerAge`, `partnerMbti` … | 상대 프로필 (결론 후 공개) |

- 대화 시간(기본 15분)과 투표 시간(기본 30초)은 `blind.time-limit-min`, `blind.vote-seconds` 또는 관리자 설정으로 바꿉니다.
- 추천 답변 응답: `[{ "aiReplySuggestionSeq", "tone": "EMPATHY" | "QUESTION" | "HUMOR", "text", "triggerMessageSeq" }]`

### 3.6. 일반 채팅

1:1 채팅과 그룹 채팅을 함께 다룹니다. 메시지 전송은 STOMP `/pub/chat/send`, 수신은 `/sub/chat/{chatRoomSeq}`입니다.

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/chat/member-seq` | 내 회원 번호 | 회원 | - |
| `GET` | `/api/chat/rooms` | 내 채팅방 목록 | 회원 | - |
| `POST` | `/api/chat/room` | 채팅방 생성 (초대 대상이 2명 이상이면 그룹) | 회원 | `{ "room_name", "invitee_seqs": [12, 15], "matching_seq"? }` |
| `GET` | `/api/chat/room/{chatRoomSeq}/members` | 참여자 목록 (참여자만) | 회원 | - |
| `GET` | `/api/chat/room/{chatRoomSeq}/owner` | 내가 방장인지 → `true`/`false` | 회원 | - |
| `GET` | `/api/chat/messages/{chatRoomSeq}` | 메시지 목록 | 회원 | - |
| `GET` | `/api/chat/messages/{chatRoomSeq}/attachments` | 첨부파일 목록 | 회원 | - |
| `POST` | `/api/chat/room/{chatRoomSeq}/image` | 사진 전송 | 회원 | `multipart`: `file` |
| `POST` | `/api/chat/room/{chatRoomSeq}/voice` | 음성 메시지 전송 | 회원 | `multipart`: `file`, `duration`? |
| `POST` | `/api/chat/room/{chatRoomSeq}/file` | 파일 전송 | 회원 | `multipart`: `file` |
| `PUT` | `/api/chat/room/{chatRoomSeq}/messages/{chatMessageSeq}` | 내 메시지 수정 | 회원 | `{ "message_content" }` |
| `DELETE` | `/api/chat/room/{chatRoomSeq}/messages/{chatMessageSeq}` | 내 메시지 삭제 | 회원 | - |
| `POST` | `/api/chat/invite` | 채팅방에 회원 초대 | 회원 | `{ "chat_room_seq", "invitee_seq" }` |
| `GET` | `/api/chat/invitations` | 받은 초대 목록 | 회원 | - |
| `POST` | `/api/chat/invite/{invitationSeq}/accept` | 초대 수락 | 회원 | - |
| `POST` | `/api/chat/invite/{invitationSeq}/reject` | 초대 거절 | 회원 | - |
| `POST` | `/api/chat/room/{chatRoomSeq}/leave` | 채팅방 나가기 | 회원 | - |
| `POST` | `/api/chat/room/{chatRoomSeq}/delete` | 채팅방 삭제 (방장만) | 회원 | - |

- 업로드·수정·삭제 결과는 REST 응답과 함께 `/sub/chat/{chatRoomSeq}`로도 방송됩니다.
- 방 참여자가 아니면 `403`을 반환합니다.

### 3.7. 친구

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/chat/friends` | 내 친구 목록 | 회원 | - |
| `GET` | `/api/chat/friends/search` | 친구가 아닌 회원을 아이디로 검색 | 회원 | `?keyword=` |
| `GET` | `/api/chat/members` | 친구를 닉네임으로 검색 (채팅 초대용) | 회원 | `?keyword=` |
| `POST` | `/api/chat/friends/request` | 친구 요청 보내기 | 회원 | `{ "friend_member_seq" }` |
| `GET` | `/api/chat/friends/requests` | 받은 친구 요청 (대기 중) | 회원 | - |
| `POST` | `/api/chat/friends/requests/{requestSeq}/accept` | 친구 요청 수락 | 회원 | - |
| `POST` | `/api/chat/friends/requests/{requestSeq}/reject` | 친구 요청 거절 | 회원 | - |
| `DELETE` | `/api/chat/friends/{friendMemberSeq}` | 친구 삭제 | 회원 | - |

### 3.8. 알림

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/notifications` | 내 알림 목록 | 회원 | - |
| `GET` | `/api/notifications/unread-count` | 읽지 않은 알림 수 | 회원 | - |
| `POST` | `/api/notifications/{notificationSeq}/read` | 읽음 처리 (본인 알림만) | 회원 | - |

- 새 알림이 생기면 `/sub/notifications/{memberSeq}`로 `{ type: "NOTIFICATION_CREATED", notification_seq }`를 보냅니다.
- `notification_type`: `FRIEND_REQUEST`, `FRIEND_ACCEPTED`, `FRIEND_REJECTED`, `CHAT_INVITE` 등

### 3.9. 라이브 방송

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `POST` | `/api/upload/thumbnail` | 방송 썸네일 업로드 (jpg·png·webp) → `{ thumbnailUrl }` | 회원 | `multipart`: `file` |
| `POST` | `/api/live` | 방송 시작 → `{ liveRoomSeq, token, url, myMemberSeq }` | 회원 | `{ "title", "description", "category", "hashtags": [], "thumbnailUrl" }` |
| `GET` | `/api/live` | 방송 중 목록 (시청자 수 순, 페이지당 20개) | 회원 | `?keyword=&category=&page=1` |
| `GET` | `/api/live/{liveRoomSeq}` | 방송 상세 (`LiveRoomDTO`) | 회원 | - |
| `GET` | `/api/live/member/{memberSeq}` | 방송자·채팅 작성자 프로필 모달 | 회원 | - |
| `POST` | `/api/live/{liveRoomSeq}/join` | 시청 입장 → `{ token, url, room, myMemberSeq }` | 회원 | - |
| `POST` | `/api/live/{liveRoomSeq}/resume` | 방송자 재입장 (다른 화면에서 돌아올 때) | 방송자 | - |
| `PUT` | `/api/live/{liveRoomSeq}` | 방송 정보 수정 (시청자에게 `ROOM_UPDATE` 전송) | 방송자 | `{ "title", "description", "category", "hashtags", "thumbnailUrl" }` |
| `POST` | `/api/live/{liveRoomSeq}/end` | 방송 종료 | 방송자 | - |
| `GET` | `/api/live/{liveRoomSeq}/viewers` | 현재 시청자 목록 | 방송자 | - |
| `POST` | `/api/live/{liveRoomSeq}/kick/{memberSeq}` | 이번 방송에서 강퇴 | 방송자 | - |
| `GET` | `/api/live/{liveRoomSeq}/kick` | 이번 방송 강퇴 목록 | 방송자 | - |
| `DELETE` | `/api/live/{liveRoomSeq}/kick/{memberSeq}` | 강퇴 취소 | 방송자 | - |
| `GET` | `/api/live/ban` | 내 차단 목록 | 회원 | - |
| `POST` | `/api/live/ban/{memberSeq}` | 차단 (내 모든 방송, 시청 중이면 강퇴) | 회원 | - |
| `DELETE` | `/api/live/ban/{memberSeq}` | 차단 해제 | 회원 | - |
| `POST` | `/api/live/{liveRoomSeq}/report` | 방송·채팅 신고 | 회원 | `{ "liveChatSeq"?, "reason": "ADULT" \| "ABUSE" \| "SPAM" \| "ETC", "detail" }` |
| `POST` | `/api/livekit/webhook` | LiveKit Cloud 웹훅 수신 | LiveKit 서명 | LiveKit Webhook 본문 |

- `category`: `TALK`, `MUKBANG`, `MUSIC`, `TRAVEL`, `STUDY`, `ETC`
- `token`, `url`로 프론트가 LiveKit Cloud에 직접 연결합니다. 방송자는 송출 권한, 시청자는 시청 권한만 받습니다.
- 동시 시청자는 `live.max-viewers`(기본 50명)로 제한합니다.
- 웹훅은 `participant_joined`, `participant_left` 이벤트로 시청 기록을 갱신하고 입장·퇴장 안내를 보냅니다. 시청자 수는 방송 화면이 15초마다 방송 상세 API로 조회합니다. `LiveScheduler`가 10초마다 연결이 끊긴 방송을 정리합니다.
- 방송이 끝나면 `/sub/live/{liveRoomSeq}`로 `type: "END"` 메시지를 보냅니다. 종료 주체는 `content`에 담습니다. (`HOST` / `TIMEOUT` / `ADMIN`)

### 3.10. 이용권 · 결제

PortOne(V2) 결제창으로 결제하고, 서버가 PortOne API로 결제 금액을 다시 확인한 뒤 이용권을 지급합니다.

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/ticket/products` | 판매 중인 이용권 상품 | 회원 | - |
| `GET` | `/api/ticket/wallet` | 내 이용권·마일리지 잔액 → `{ ticketBalance, mileageBalance }` | 회원 | - |
| `GET` | `/api/ticket/payments` | 내 결제 내역 | 회원 | - |
| `POST` | `/api/ticket/prepare` | 주문 생성 (마일리지 차감 금액 계산) → `PaymentDTO` | 회원 | `{ "ticketProductSeq", "mileageUsed" }` |
| `POST` | `/api/ticket/complete` | 결제 검증 후 이용권 지급 → `MemberWalletDTO` | 회원 | `{ "pgTransactionId" }` |
| `POST` | `/api/ticket/cancel` | 환불 (7일 이내, 지급분 미사용 시) → `MemberWalletDTO` | 회원 | `{ "pgTransactionId" }` |

결제 흐름:

```text
1. POST /api/ticket/prepare        → 서버가 주문(결제 대기) 생성, 결제 금액 확정
2. PortOne.requestPayment(...)     → 프론트에서 PortOne 결제창 호출
3. POST /api/ticket/complete       → 서버가 GET https://api.portone.io/payments/{id}로
                                     상태(PAID)·금액을 확인한 뒤 이용권 지급
```

- 실제 결제 금액은 1원 이상이어야 하며, 마일리지는 상품 가격과 보유 마일리지를 넘을 수 없습니다.
- 이미 처리한 결제, 사용한 이용권, 이미 쓴 적립 마일리지가 있으면 `409`를 반환합니다.

### 3.11. 커뮤니티 게시판 · 댓글 · 북마크

게시판은 `boardType`으로 구분합니다. `FREE`(자유게시판, 카테고리: 자유·연애고민·데이트후기), `ANON`(익명게시판)

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/posts` | 게시글 목록 (페이지) | 회원 | `?boardType=FREE&category=&searchType=&keyword=&page=1&size=10` |
| `POST` | `/api/posts` | 게시글 작성 (첨부파일 가능) → 글 번호 | 회원 | `multipart`: `boardType`, `category`, `title`, `content`, `files`? |
| `GET` | `/api/posts/{postSeq}` | 게시글 상세 (조회수 +1, `mine` 계산) | 회원 | - |
| `GET` | `/api/posts/{postSeq}/edit` | 수정 화면용 원본 (작성자만) | 회원 | - |
| `PUT` | `/api/posts/{postSeq}` | 게시글 수정 (작성자만) | 회원 | `{ "category", "title", "content" }` |
| `DELETE` | `/api/posts/{postSeq}` | 게시글 삭제 (작성자만) | 회원 | - |
| `GET` | `/api/posts/{postSeq}/files` | 첨부파일 목록 | 회원 | - |
| `GET` | `/api/posts/files/{postFileSeq}/download` | 첨부파일 다운로드 (GCS) | 회원 | - |
| `GET` | `/api/posts/{postSeq}/recommend` | 추천 여부·추천 수 → `{ liked, recommendCount }` | 회원 | - |
| `POST` | `/api/posts/{postSeq}/recommend` | 추천 토글 → `{ liked, recommendCount }` | 회원 | - |
| `GET` | `/api/posts/{postSeq}/comments` | 댓글 목록 (대댓글은 `replies` 안에) | 회원 | - |
| `POST` | `/api/posts/{postSeq}/comments` | 댓글·대댓글 작성 → 댓글 번호 | 회원 | `{ "content", "parentPostCommentSeq"? }` |
| `PUT` | `/api/posts/{postSeq}/comments/{postCommentSeq}` | 댓글 수정 | 회원 | `{ "content" }` |
| `DELETE` | `/api/posts/{postSeq}/comments/{postCommentSeq}` | 댓글 삭제 | 회원 | - |
| `GET` | `/api/bookmarks/posts/{postSeq}` | 북마크 여부 → `{ bookmarked }` | 회원 | - |
| `POST` | `/api/bookmarks/posts/{postSeq}` | 북마크 토글 → `{ bookmarked }` | 회원 | - |
| `GET` | `/api/bookmarks/me` | 내 북마크 목록 → `{ list, totalCount, page, totalPages, size }` | 회원 | `?page=1` |

- 익명게시판 글은 작성자 아이디·사진을 응답에서 뺍니다 (`writerName`은 `익명`).

### 3.12. 고객센터 (공지 · FAQ · Q&A)

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/notices` | 공지 목록 (고정 공지 우선) | 공개 | `?searchType=&keyword=&page=1&size=10` |
| `GET` | `/api/notices/{noticeSeq}` | 공지 상세 (조회수 +1) | 공개 | - |
| `GET` | `/api/notices/{noticeSeq}/edit` | 수정 화면용 원본 | 관리자 | - |
| `POST` | `/api/notices` | 공지 작성 → `{ noticeSeq }` | 관리자 | `{ "title", "content", "isPinned": "Y" \| "N" }` |
| `PUT` | `/api/notices/{noticeSeq}` | 공지 수정 | 관리자 | `{ "title", "content", "isPinned" }` |
| `DELETE` | `/api/notices/{noticeSeq}` | 공지 삭제 (소프트 삭제) | 관리자 | - |
| `GET` | `/api/faqs/categories` | FAQ 카테고리 목록 | 공개 | - |
| `GET` | `/api/faqs` | FAQ 목록 (관리자는 숨김 항목 포함) | 공개 | `?category=` |
| `GET` | `/api/faqs/{faqSeq}/edit` | 수정 화면용 원본 | 관리자 | - |
| `POST` | `/api/faqs` | FAQ 등록 → `{ faqSeq }` | 관리자 | `{ "category", "question", "answer", "sortOrder", "isActive" }` |
| `PUT` | `/api/faqs/{faqSeq}` | FAQ 수정 | 관리자 | `FaqDTO` |
| `DELETE` | `/api/faqs/{faqSeq}` | FAQ 삭제 | 관리자 | - |
| `GET` | `/api/qnas` | Q&A 목록 (`mine=true`면 내 글만) | 회원 | `?page=1&size=10&mine=false` |
| `POST` | `/api/qnas` | 문의 작성 → `{ qnaSeq }` | 회원 | `{ "title", "content", "isSecret": "Y" \| "N", "secretPassword"? }` |
| `GET` | `/api/qnas/{qnaSeq}` | 문의 상세 (비밀글이면 `locked: true`로 내용 숨김) | 회원 | - |
| `POST` | `/api/qnas/{qnaSeq}/verify` | 비밀글 비밀번호 확인 → 문의 상세 | 회원 | `{ "password" }` |
| `GET` | `/api/qnas/{qnaSeq}/edit` | 수정 화면용 원본 (작성자만) | 회원 | - |
| `PUT` | `/api/qnas/{qnaSeq}` | 문의 수정 (답변 전, 작성자만) | 회원 | `QnaDTO` |
| `DELETE` | `/api/qnas/{qnaSeq}` | 문의 삭제 | 회원 | - |
| `POST` | `/api/qnas/{qnaSeq}/answer` | 답변 등록 (`answerStatus` → `DONE`) | 관리자 | `{ "content" }` |
| `PUT` | `/api/qnas/{qnaSeq}/answer` | 답변 수정 | 관리자 | `{ "content" }` |
| `DELETE` | `/api/qnas/{qnaSeq}/answer` | 답변 삭제 | 관리자 | - |

- 비밀글 비밀번호는 BCrypt로 암호화해 저장하며 응답에 포함하지 않습니다.

### 3.13. 신고

게시글·댓글 신고입니다. 라이브 신고는 [3.9](#39-라이브-방송)를 참고하세요.

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `POST` | `/api/reports` | 신고 접수 → `{ reportSeq }` | 회원 | `{ "targetType": "POST" \| "COMMENT", "targetSeq", "reasonType", "reasonDetail" }` |
| `GET` | `/api/reports/check` | 이미 신고했는지 → `{ reported }` | 회원 | `?targetType=POST&targetSeq=39` |
| `GET` | `/api/reports/me` | 내 신고 내역 (페이지) | 회원 | `?page=1&size=10` |

- `reasonType`: `SPAM`, `ABUSE`, `OBSCENE`, `FRAUD`, `PRIVACY`, `ETC`
- 신고 당시 내용을 사본(`targetContent`)으로 저장하므로 원글이 바뀌어도 관리자가 확인할 수 있습니다.

### 3.14. 이벤트 · 출석체크

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/attendance/weekly` | 이번 주 출석 현황 (월~일, 연속 출석, 보유 마일리지·이용권) | 회원 | - |
| `POST` | `/api/attendance/check` | 오늘 출석 (마일리지·이용권 지급) | 회원 | - |
| `POST` | `/api/event/roulette` | 하루 1회 룰렛 → `{ rewardMileage, currentMileage, fortune }` | 회원 | - |
| `GET` | `/api/event/quest-status` | 퀘스트(테스트 3종, 첫 블라인드 채팅) 달성 상태 | 회원 | - |
| `POST` | `/api/event/all-tests-reward` | 테스트 3종 완료 보상 (이용권 1장) | 회원 | - |
| `POST` | `/api/event/first-chat-reward` | 첫 블라인드 채팅 완주 보상 (마일리지 50) | 회원 | - |
| `POST` | `/api/event/food-test` | 음식 취향 테스트 결과 저장 | 회원 | `{ "resultType", "resultTitle", "resultEmoji", "tags", "recommendMenu", "answers" }` |
| `GET` | `/api/event/food-test/latest` | 최근 음식 취향 테스트 결과 | 회원 | - |
| `POST` | `/api/event/love-value-test` | 연애 가치관 테스트 결과 저장 | 회원 | `{ "resultType", "resultTitle", "resultEmoji", "tags", "idealMatchDesc", "answers" }` |
| `GET` | `/api/event/love-value-test/latest` | 최근 연애 가치관 테스트 결과 | 회원 | - |
| `POST` | `/api/event/mbti-test` | MBTI 연애 스타일 결과 저장 | 회원 | `{ "mbtiType", "resultTitle", "resultEmoji", "tags", "bestMatchMbti", "matchDesc", "answers" }` |
| `GET` | `/api/event/mbti-test/latest` | 최근 MBTI 연애 스타일 결과 | 회원 | - |

### 3.15. AI 챗봇

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `POST` | `/api/chatbot/chat` | 사이트 이용 안내, 지역별 맛집·데이트 장소 추천 | 회원 | `{ "question", "conversation"? }` |

```json
// 요청
{ "question": "강남역 근처 분위기 좋은 파스타집 추천해줘", "conversation": "이전 대화 요약(선택)" }

// 응답
{ "answer": "강남역 근처에서 데이트하기 좋은 파스타집을 추천해 드릴게요! ..." }
```

- 시스템 프롬프트로 역할을 **사이트 안내와 맛집·데이트 장소 추천**으로 제한합니다. 다른 질문은 정해진 안내 문구로 거절합니다.
- `ai.models` 목록의 모델을 순서대로 쓰고, 첫 모델이 `ai.hedge-ms`(기본 8초) 안에 답하지 않으면 다음 모델도 함께 호출합니다.

### 3.16. AI 외모 테스트

| Method | Endpoint | 설명 | 인증 | 요청 |
|---|---|---|:---:|---|
| `GET` | `/api/beauty-test/me/status` | 테스트 가능 여부 (주 1회) → `{ canTest, nextAvailableAt, nextAvailableText }` | 회원 | - |
| `POST` | `/api/beauty-test` | 사진 1~4장 분석 (동일 인물 확인 후 평균 점수) | 회원 | `multipart`: `files` |
| `GET` | `/api/beauty-test/me/latest` | 내 최신 결과 (없으면 `{ "result": null }`) | 회원 | - |
| `GET` | `/api/beauty-test/me` | 내 테스트 기록 전체 (최신순) | 회원 | - |

결과(`BeautyTestDTO`): `score`(1.00~5.00), `score100`, `grade`(`S`/`A`/`B`/`C`/`D`), `photoCount`, `photoScores`

- `ai.server.url`이 비어 있거나 AI 서버가 응답하지 않으면 `503`을 반환합니다.

### 3.17. 관리자

모든 API는 **관리자 토큰**이 필요합니다.

#### 회원 · 블랙리스트

| Method | Endpoint | 설명 | 요청 |
|---|---|---|---|
| `GET` | `/api/admin/members` | 회원 목록 (상태, 블랙리스트 정보 포함) | - |
| `DELETE` | `/api/admin/members/{memberSeq}` | 회원 삭제 | - |
| `POST` | `/api/admin/blacklist` | 블랙리스트 등록 (계정 `SUSPENDED`) | `{ "memberSeq", "blacklistReason" }` |
| `POST` | `/api/admin/blacklist/release/{memberSeq}` | 회원 번호로 블랙리스트 해제 | - |
| `GET` | `/api/admin/blacklist` | 블랙리스트 목록 (페이지) | `?activeOnly=true&page=1&size=10` |
| `PUT` | `/api/admin/blacklist/{blacklistSeq}/release` | 블랙리스트 번호로 해제 | - |

#### 신고 처리

| Method | Endpoint | 설명 | 요청 |
|---|---|---|---|
| `GET` | `/api/admin/reports` | 게시글·댓글 신고 목록 | `?status=WAITING\|DONE\|REJECTED&page=1&size=10` |
| `PUT` | `/api/admin/reports/{reportSeq}` | 신고 처리 (반려 / 처리, 대상 삭제, 블랙리스트 지정) | `{ "action": "REJECT" \| "DONE", "adminMemo", "deleteTarget", "blacklist", "blacklistDays": 7 \| 30 \| 0, "blacklistReason" }` |
| `GET` | `/api/admin/live/report` | 라이브 신고 목록 | `?status=WAIT\|DONE&page=1` |
| `POST` | `/api/admin/live/report/{liveReportSeq}/done` | 라이브 신고 처리 완료 | - |
| `POST` | `/api/admin/live/report/{liveReportSeq}/kick` | 신고된 채팅 작성자를 그 방송에서 강퇴 | - |
| `POST` | `/api/admin/live/{liveRoomSeq}/end` | 방송 강제 종료 | - |

#### 금칙어 · 프로필 사진 심사

금칙어(`BANNED_WORD`)는 게시글·댓글에 적용됩니다. 라이브 채팅은 `FILTER_WORD` 테이블을 따로 씁니다.

| Method | Endpoint | 설명 | 요청 |
|---|---|---|---|
| `GET` | `/api/admin/banned-words` | 금칙어 목록 | - |
| `POST` | `/api/admin/banned-words` | 금칙어 추가 | `{ "word", "category", "replacement" }` |
| `DELETE` | `/api/admin/banned-words/{seq}` | 금칙어 삭제 | - |
| `GET` | `/api/admin/photo-reviews` | 프로필 사진 심사 목록 | `?status=ALL\|WAITING\|APPROVED\|REJECTED` |
| `POST` | `/api/admin/photo-reviews/{seq}/ai-check` | Sightengine으로 AI 생성 여부 다시 검사 | - |
| `POST` | `/api/admin/photo-reviews/analyze-file` | 임의 이미지 AI 생성 여부 검사 (테스트용) | `multipart`: `file` |
| `POST` | `/api/admin/photo-reviews/decide` | 승인·반려 결정 | `{ "photoReviewSeq", "status": "APPROVED" \| "REJECTED", "rejectReason"? }` |

#### 매칭 설정 · 통계

| Method | Endpoint | 설명 | 요청 |
|---|---|---|---|
| `GET` | `/api/admin/blind-config` | 매칭 설정 조회 | - |
| `PUT` | `/api/admin/blind-config` | 매칭 설정 변경 | `{ "timeLimitMin", "voteSeconds", "dailyMatchLimit", "idealDailyLimit", "matchingEnabled" }` |
| `GET` | `/api/admin/stats/weekly` | 한 주 통계 → `{ weekStart, weekEnd, inProgress, summary, prevSummary, gender, age, region }` | `?weekStart=2026-11-23` (생략 시 이번 주) |
| `GET` | `/api/admin/stats/trend` | 주간 추이 | `?weeks=8` (4~26) |

- `matchingEnabled`를 `false`로 바꾸면 블라인드 매칭 요청에 `MAINTENANCE`를 보냅니다.

---

## 4. 외부 연동 API

| 서비스 | 용도 | 연동 방식 | 설정 키 |
|---|---|---|---|
| **Google Gemini** | AI 챗봇, 블라인드 채팅 추천 답변 | Spring AI 2.0.1 (`spring-ai-starter-model-google-genai`) | `spring.ai.google.genai.api-key`, `spring.ai.google.genai.chat.options.model`, `ai.models`, `ai.hedge-ms`, `ai.timeout-ms` |
| **LiveKit Cloud** | 라이브 영상·음성 송출/시청 (WebRTC SFU) | 서버 `io.livekit:livekit-server` (토큰 발급, 방 삭제, 웹훅 검증) / 프론트 `livekit-client`, `@livekit/components-react` | `livekit.url`, `livekit.api-key`, `livekit.api-secret`, `live.max-viewers` |
| **Google Cloud Storage** | 프로필 사진, 게시글 첨부, 채팅 첨부, 라이브 썸네일 | `google-cloud-storage` (서비스 계정 키) | `gcp.credentials.location`, `gcp.project.id`, `gcp.bucket` |
| **PortOne V2** | 이용권 결제·환불 | 프론트 `@portone/browser-sdk` 결제창 / 서버 `api.portone.io` 결제 조회·취소 | `portone.api-secret` (서버), `VITE_PORTONE_STORE_ID`, `VITE_PORTONE_CHANNEL_KEY` (프론트) |
| **Solapi** | 휴대폰 인증번호 SMS (회원가입, 아이디·비밀번호 찾기) | `net.nurigo:sdk` | `solapi.api-key`, `solapi.api-secret`, `solapi.sender` |
| **Sightengine** | 프로필 사진 AI 생성 이미지 탐지 (`genai` 모델) | `RestTemplate` 멀티파트 / URL 검사 | `sightengine.api.url`, `sightengine.api.user`, `sightengine.api.secret` |
| **AI 외모 분석 서버** | 동일 인물 확인, 외모 점수 산출 | `RestClient`로 `{ai.server.url}/predict` 호출 (GCP에서 실행하는 별도 Python 서버) | `ai.server.url` |
| **카카오(다음) 우편번호** | 회원가입·마이페이지 주소 검색 → 내 주변 추천에 사용 | 프론트에서 스크립트 로드, 키 불필요 | - |

### LiveKit 웹훅 등록

LiveKit Cloud는 `localhost`로 웹훅을 보낼 수 없습니다. 로컬에서 시청자 수·입장 안내·끊긴 방송 자동 종료를 확인하려면 터널이 필요합니다.

1. `ngrok http 80` 실행
2. LiveKit Cloud → Settings → Webhooks에 `https://<ngrok 주소>/api/livekit/webhook` 등록 (서명 키 = `livekit.api-key`)
3. 시청자로 입장했을 때 서버 콘솔에 `LiveKit webhook 수신`이 찍히면 정상

배포 서버에서는 ngrok 없이 `https://dev1.silhouette.love/api/livekit/webhook`으로 등록합니다.
