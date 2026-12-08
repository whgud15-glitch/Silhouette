# 시스템 아키텍처

Silhouette의 전체 구조와 주요 기능이 서버 안에서 어떻게 동작하는지 정리한 문서입니다.
API 목록은 [API.md](./API.md), 테이블 구조는 [DATABASE.md](./DATABASE.md), 코드 규칙은 [CONVENTION.md](./CONVENTION.md)를 참고하세요.

## 목차

1. [전체 구성](#1-전체-구성)
2. [백엔드 구조](#2-백엔드-구조)
3. [인증과 권한](#3-인증과-권한)
4. [실시간 통신 (WebSocket / STOMP)](#4-실시간-통신-websocket--stomp)
5. [주요 기능 흐름](#5-주요-기능-흐름)
6. [스케줄러](#6-스케줄러)
7. [프론트엔드 구조](#7-프론트엔드-구조)
8. [설계상 제약과 참고 사항](#8-설계상-제약과-참고-사항)

---

## 1. 전체 구성

```mermaid
flowchart LR
    U[사용자 브라우저<br/>React 19 + Vite] -->|정적 파일| FB[Firebase Hosting]
    U -->|REST + JWT| BE[Nginx + Spring Boot 4<br/>GCP Compute Engine]
    U <-->|WebSocket / STOMP| BE
    U <-->|영상·음성 WebRTC| LK[LiveKit Cloud]
    U -->|결제창| PO[PortOne V2]

    BE -->|MyBatis| DB[(Oracle DB<br/>AWS EC2)]
    BE -->|파일 저장| GCS[Google Cloud Storage]
    BE -->|방 관리·토큰| LK
    LK -->|Webhook| BE
    BE -->|결제 검증·취소| PO
    BE -->|SMS 인증| SOL[Solapi]
    BE -->|AI 생성 사진 판별| SE[Sightengine]
    BE -->|챗봇·대화 추천| GEM[Gemini<br/>Spring AI]
    BE -->|외모 분석| PY[Python AI 서버<br/>GCP]
```

| 구분 | 기술 |
|---|---|
| 프론트엔드 | React 19, Vite 8, Zustand, Axios, STOMP over WebSocket |
| 백엔드 | Spring Boot 4, Java 21, MyBatis, Spring AI 2.0 |
| DB | Oracle |
| 배포 | 프론트 Firebase Hosting, 백엔드 GCP Compute Engine + Nginx, Python AI 서버 GCP, DB AWS EC2 medium |
| CI/CD | GitHub Actions (`backend/` 변경이 `main`에 들어오면 자동 배포) |
| 도메인 | Namecheap에서 구매한 `silhouette.love` (프론트 `silhouette.love`, 백엔드 `dev1.silhouette.love`) |
| 외부 서비스 | LiveKit Cloud, PortOne V2, GCS, Solapi, Sightengine, Gemini, Python AI 서버 |

## 2. 백엔드 구조

### 2.1 계층

```
Controller ──> Service ──> DAO ──> MyBatis Mapper XML ──> Oracle
   │              │
   │              └── 외부 API 호출 (PortOne, LiveKit, GCS, Solapi, Sightengine, AI)
   └── REST 요청 / STOMP @MessageMapping
```

- 패키지는 기능(도메인) 단위로 나뉩니다. 한 패키지 안에 Controller, Service, DAO, DTO가 함께 있습니다.
- `config/`: 보안, 인터셉터, WebSocket, 스케줄링 설정
- `interceptors/`: REST 인증(`LoginValidator`), STOMP 인증(`JwtChannelInterceptor`)
- `commons/`: JWT 발급·검증(`JwtUtil`) 등 공용 코드
- 매퍼 XML은 `src/main/resources/mappers/`에 있습니다.

### 2.2 DTO 규칙

- DTO 멤버 필드는 `snake_case`, getter/setter는 `camelCase`로 씁니다.
- JSON 키와 MyBatis `#{}`는 getter 이름을 따르므로 `camelCase`가 됩니다.
- MyBatis의 `map-underscore-to-camel-case`는 쓰지 않습니다. 조회 컬럼은 `resultMap` 또는 별칭으로 맞춥니다.
- 예외적으로 snake_case JSON 키를 쓰는 DTO가 있습니다. [API.md](./API.md) 1.3절을 참고하세요.

## 3. 인증과 권한

### 3.1 REST 인증 흐름

```mermaid
sequenceDiagram
    participant C as 브라우저
    participant I as LoginValidator
    participant S as Controller/Service

    C->>S: POST /auth/login (아이디, 비밀번호)
    S-->>C: JWT (subject = 로그인 아이디)
    Note over C: sessionStorage에 token 저장
    C->>I: 요청 + Authorization: Bearer {token}
    I->>I: 서명·만료 검증
    I->>S: request attribute "id" = 로그인 아이디
    S-->>C: 응답
```

- Spring Security는 CORS와 401 응답 형식만 설정하고, 모든 URL을 `permitAll`로 열어 둡니다(CSRF, 폼 로그인, HTTP Basic 비활성화).
- 실제 인증은 `LoginValidator` 인터셉터가 담당합니다. 토큰이 없거나 잘못되면 401을 돌려줍니다.
- 로그인 비밀번호는 SHA-512 해시(`utils/SHA512`)로 바꾼 뒤 DB 값과 비교합니다.
- JWT는 HMAC256으로 서명하며, subject에 로그인 아이디를 담습니다. `role` 클레임은 항상 `guest`이며 권한 확인에 쓰지 않습니다. 만료 시간은 `jwt.expiration` 설정값입니다.
- 프론트의 `api/client.js`가 모든 요청에 `Authorization` 헤더를 붙이고, 401 응답은 "로그인이 필요하거나 인증이 만료되었습니다" 메시지로 바꿔 보여 줍니다.

**인증 없이 열려 있는 경로** (`InterceptorConfig`)

| 경로 | 용도 |
|---|---|
| `/members/signup`, `/auth/login` | 회원가입, 로그인 |
| `/members/idCheck`, `/members/nicknameCheck` | 중복 확인 |
| `/members/phone/**`, `/members/find-id/**`, `/members/find-pw/**` | SMS 인증, 아이디·비밀번호 찾기 |
| `/api/profile/image/**` | 프로필 사진 프록시 |
| `/api/notices/**`, `/api/faqs/**` | 공지, FAQ 조회 (작성·수정은 서비스에서 관리자 확인) |
| `/chat/**`, `/blind/**`, `/live` | WebSocket 연결 주소 (STOMP 단계에서 따로 인증) |
| `/api/livekit/webhook` | LiveKit Webhook (서명으로 검증) |
| `/error` | 오류 응답 |

### 3.2 관리자 권한

- JWT의 `role` 클레임은 쓰지 않습니다. 관리자 여부는 요청마다 DB의 `MEMBER.ROLE` 값으로 확인합니다.
- 일반 회원은 `ROLE_USER`, 관리자는 `ROLE_ADMIN`입니다.

### 3.3 STOMP 인증

`JwtChannelInterceptor`가 STOMP 프레임 단위로 검사합니다.

| 프레임 | 처리 |
|---|---|
| `CONNECT` | `Authorization` 헤더의 JWT를 검증하고 세션에 `userId`를 저장 |
| `SUBSCRIBE` | 구독 주소에 따라 본인 또는 참여자인지 확인 (아래 표) |

| 구독 주소 | 확인 내용 |
|---|---|
| `/sub/chat/{roomSeq}` | 채팅방 참여자인지 |
| `/sub/blind/chat/{roomSeq}` | 블라인드 방 참여자인지 |
| `/sub/live/{liveSeq}` | 방송 중이고, 강퇴·차단되지 않았는지 |
| `/sub/user/{loginId}/…` | 본인 아이디인지 |

## 4. 실시간 통신 (WebSocket / STOMP)

- 연결 주소: `/chat`, `/blind`, `/live`
- 클라이언트 → 서버 접두사: `/pub`, 서버 → 클라이언트 브로커: `/sub` (Spring 내장 SimpleBroker)
- 프론트는 `api/ws.js`의 `wsUrl()`로 REST 서버 주소에서 `ws://`/`wss://` 주소를 만듭니다.

| 방향 | 목적지 | 용도 |
|---|---|---|
| 클라이언트 → 서버 | `/pub/chat/send` | 채팅 메시지 전송 |
| 클라이언트 → 서버 | `/pub/live/chat` | 라이브 채팅 전송 |
| 클라이언트 → 서버 | `/pub/match/join`, `/pub/match/cancel` | 블라인드 매칭 대기·취소 |
| 클라이언트 → 서버 | REST `POST /api/blind/room/{roomSeq}/messages`, `/vote` | 블라인드 채팅 전송, 투표 (STOMP 대신 REST로 보내고, 결과는 `/sub/blind/chat/`으로 받음) |
| 서버 → 클라이언트 | `/sub/chat/{roomSeq}` | 친구 채팅 메시지 |
| 서버 → 클라이언트 | `/sub/blind/chat/{roomSeq}` | 블라인드 채팅, 투표, 종료 알림 |
| 서버 → 클라이언트 | `/sub/live/{liveSeq}` | 라이브 채팅, 입장·퇴장 안내, 방송 정보 수정, 강퇴·종료 |
| 서버 → 클라이언트 | `/sub/user/{loginId}/match` | 블라인드 매칭 성사 알림 |
| 서버 → 클라이언트 | `/sub/friends/{memberSeq}` | 친구 요청·수락 알림 |
| 서버 → 클라이언트 | `/sub/notifications/{memberSeq}` | 일반 알림 |

자세한 메시지 형식은 [API.md](./API.md)의 WebSocket 절을 참고하세요.

## 5. 주요 기능 흐름

### 5.1 블라인드 매칭과 채팅

```mermaid
sequenceDiagram
    participant A as 회원 A
    participant B as 회원 B
    participant S as 서버

    A->>S: /pub/match/join
    B->>S: /pub/match/join
    S->>S: 대기열에서 상대 찾기 (이성, 차단 관계 없음, 먼저 온 순서)
    S->>S: 무료 횟수 또는 이용권 차감 + 방 생성 (트랜잭션)
    S-->>A: /sub/user/A/match (방 번호)
    S-->>B: /sub/user/B/match (방 번호)
    A->>S: 채팅 (POST /api/blind/room/{room}/messages)
    S-->>B: /sub/blind/chat/{room}
    Note over S: 제한 시간 종료 → 투표 시작
    A->>S: GO / STOP (POST …/vote)
    B->>S: GO / STOP (POST …/vote)
    S->>S: 둘 다 GO → 일반 채팅방 생성, 상태 CONTINUED
    S-->>A: 결과
    S-->>B: 결과
```

- **대기열**: `BlindService`가 서버 메모리(`LinkedHashMap`, `synchronized`)에 대기자를 보관합니다.
- **이용 제한**: 하루 무료 횟수(`BLIND_DAILY_FREE`)를 넘으면 이용권 잔액을 확인합니다. 이상형 매칭과 동시에 대기할 수 없습니다.
- **방 생성**: `BlindChatService.createRoom`이 이용권 차감과 방 생성을 한 트랜잭션으로 처리합니다.
- **시간 제한과 투표**:
  - 대화 시간은 `BLIND_TIME_LIMIT_MIN`, 투표 시간은 `BLIND_VOTE_SECONDS`입니다.
  - 투표 결과는 `GO`, `STOP`, `LEFT`(나감)입니다.
  - 투표 시간이 지난 방은 `BlindScheduler`가 5초마다 정리합니다.
- **채팅 전환**: 둘 다 `GO`이면 `CHAT_ROOM`, `CHAT_PARTICIPANT`, `CHAT_ROOM_LIST`를 만들어 일반 채팅으로 이어집니다.
- **AI 대화 추천**: `BlindAiService`가 Spring AI(Gemini)로 다음 대화 3개를 추천하고 `AI_REPLY_SUGGESTION`에 저장합니다. 같은 방에서 5초에 1번, 최대 10번까지입니다.
- **관리자 설정**: 시간·횟수 등 설정값은 `SYS_MATCHING_CONFIG`에 저장되어 재시작 후에도 유지됩니다.

### 5.2 이상형 매칭

```mermaid
flowchart TD
    A[매칭 신청] --> B[대기열 WAITING 등록]
    B --> C{3초마다 상태 조회<br/>HTTP 폴링}
    C --> D[후보 조회 SQL]
    D --> E{상호 점수 ≥ 기준점?}
    E -- 아니오 --> C
    E -- 예 --> F[확정 트랜잭션]
    F --> G{두 사람 모두 WAITING?}
    G -- 아니오 --> C
    G -- 예 --> H[이용권 차감 + 채팅방 생성<br/>MATCHED]
```

- **필수 조건** (하나라도 어긋나면 후보 제외):
  - 이성
  - 서로가 상대의 희망 나이 범위 안
  - 차단 관계 아님, 이미 친구 아님
  - 최근 7일 안에 매칭된 적 없음
- **점수 항목**: 키, MBTI, 흡연, 음주, 병역, 체형. 항목별 가중치는 `SYS_MATCHING_CONFIG`의 `W_*` 값입니다.
  - 한 방향 점수 = 맞은 항목 가중치 합 ÷ 반영한 항목 가중치 합 × 100.
  - 이상형에서 '상관없음'을 직접 고른 항목(흡연·음주·병역, MBTI 16개 전부)은 상대와 관계없이 만점으로 넣습니다.
  - 입력하지 않은 항목은 점수에서 뺍니다.
- **상호 점수**: A가 본 B의 점수 a, B가 본 A의 점수 b로 `√(a × b)`를 계산합니다. 한쪽만 마음에 드는 경우를 걸러 냅니다.
- **기준점 완화**: 기본 70점에서 시작해 30초마다 10점씩 낮추고, 40점 아래로는 내려가지 않습니다(`IDEAL_MIN_SCORE`, `IDEAL_MIN_SCORE_FLOOR`).
- **동시성 처리**:
  - 확정할 때 두 사람 모두 이용권(무료 횟수 포함)을 쓸 수 있는지 확인합니다.
  - 확정 시 두 사람의 대기열 행을 `WAITING` 조건으로 함께 갱신하고, 2건이 바뀌지 않으면 롤백합니다. 같은 사람이 두 번 매칭되지 않습니다.
  - 지갑 행은 회원 번호 순서로 잠가 교착을 줄이고, 그래도 ORA-00060(교착)이 나면 다시 시도합니다.
- **대기열 정리**: 90초 동안 상태 조회가 없는 `WAITING` 행은 `IdealMatchingScheduler`가 10초마다 지웁니다(창을 닫고 떠난 경우).

### 5.3 라이브 방송

```mermaid
sequenceDiagram
    participant H as 방송자
    participant V as 시청자
    participant S as 서버
    participant L as LiveKit Cloud

    H->>S: 방송 시작
    S->>S: LIVE_ROOM 생성 (회원당 방송 1개)
    S-->>H: LiveKit 토큰 (송출 권한)
    H->>L: 영상·음성 송출
    V->>S: 입장 요청
    S->>S: 차단·강퇴·인원 확인
    S-->>V: LiveKit 토큰 (시청 권한)
    V->>L: 시청
    L->>S: Webhook (입장·퇴장 등)
    S-->>V: /sub/live/{liveSeq} 입장·퇴장 안내
```

- **토큰 발급**: `LiveKitTokenService`가 방송자와 시청자에게 권한이 다른 토큰을 발급합니다.
- **방 관리**: `LiveKitRoomService`가 LiveKit `RoomServiceClient`로 참가자를 내보내거나 방을 닫습니다.
- **Webhook**: `LiveKitWebhookController`가 서명을 검증한 뒤 입장·퇴장을 반영합니다. 로컬에서 받으려면 ngrok 같은 터널이 필요합니다.
- **시청자 수**: 방송 화면이 15초마다 `GET /api/live/{liveRoomSeq}`로 조회해 갱신합니다.
- **방송 1개 제한**: 유니크 인덱스 `UX_LIVE_ROOM_ONAIR`로 한 회원이 동시에 두 방송을 열 수 없습니다.
- **강퇴와 차단**: 강퇴(kick)는 이번 방송에서만, 차단(ban)은 이후 방송에도 입장을 막습니다.
- **최대 시청자**: `live.max-viewers`(기본 50명)
- **자동 종료**: 방송자가 60초 넘게 나가 있으면 `LiveScheduler`가 10초마다 확인해 방송을 끝냅니다.
- **채팅 필터**: `LiveChatFilter`가 `FILTER_WORD`를 메모리에 올려 두고 5분마다 다시 읽습니다. 관리자 화면의 금칙어(`BANNED_WORD`)는 게시글·댓글에만 적용됩니다.
- **썸네일**: GCS에 저장합니다.

### 5.4 이용권 결제 (PortOne V2)

```mermaid
sequenceDiagram
    participant C as 브라우저
    participant S as 서버
    participant P as PortOne

    C->>S: 결제 준비 (상품, 사용할 마일리지)
    S->>S: 상품·마일리지 확인, 결제 금액 계산, 주문 저장
    S-->>C: 주문 번호, 결제 금액
    C->>P: 결제창 (PortOne 브라우저 SDK)
    P-->>C: 결제 완료 (paymentId)
    C->>S: 결제 완료 알림 (paymentId)
    S->>P: GET /payments/{paymentId}
    P-->>S: 결제 상태, 금액
    S->>S: PAID와 금액 일치 확인 → 이용권 지급, 마일리지 1% 적립
    S-->>C: 결과
```

- **금액 계산**: `결제 금액 = 상품 가격 − 사용 마일리지`이며 최소 1원입니다.
- **서버 검증**: 클라이언트가 보낸 결과를 믿지 않고, 서버가 PortOne API로 결제 상태(`PAID`)와 금액(`amount.total`)을 다시 확인합니다.
- **잔액 관리**: 이용권과 마일리지는 증감 내역(원장)을 쌓고, 가장 최근 줄의 `BALANCE_AFTER`를 잔액으로 씁니다. `MEMBER_WALLET`은 원장 잔액을 옮겨 두는 보조 테이블이며, 동시 차감을 막는 `FOR UPDATE` 잠금에도 씁니다.
- **환불 조건**:
  - 결제 후 7일 이내
  - 지급된 이용권을 쓰지 않았을 때
  - 적립 마일리지를 회수하고, DB 처리를 마친 뒤 마지막에 PortOne 취소 API를 호출합니다.

### 5.5 파일 저장 (GCS)

| 대상 | 저장 위치 | 접근 방식 |
|---|---|---|
| 게시글 이미지 | GCS | 공개 URL |
| 게시글 첨부 다운로드 | GCS | 서버를 거쳐 내려받기 |
| 라이브 썸네일 | GCS | 공개 URL |
| 채팅 첨부 | GCS | 15분짜리 서명 URL(Signed URL) |
| 프로필 사진 | GCS | `/api/profile/image/{seq}`로 서버가 바이트를 대신 전달 |

### 5.6 프로필 사진 심사

```mermaid
flowchart LR
    A[프로필 사진 업로드] --> B[GCS 저장]
    B --> C[Sightengine<br/>AI 생성 점수]
    C --> D[PHOTO_REVIEW 등록<br/>WAITING]
    D --> E{관리자 심사}
    E -- 승인 --> F[APPROVED<br/>다른 회원에게 노출]
    E -- 반려 --> G[REJECTED + 사유]
```

- Sightengine 점수가 70점 이상이면 AI 생성 의심(`IS_AI_SUSPECT = 'Y'`)으로 표시해 관리자에게 보여 줍니다.
- 최종 판단은 관리자가 합니다(`AdminService`, `SightEngineService`).

### 5.7 AI 기능

**챗봇** (`chatbot/AiCaller`)

- `ai.models`에 적은 여러 Gemini 모델을 차례로 사용합니다. 한 모델이 실패하면 바로 다음 모델로 넘어갑니다.
- 첫 모델이 `ai.hedge-ms`(기본 8초) 안에 답하지 않으면 다음 모델에도 동시에 요청하고, 먼저 온 답을 씁니다.
- 전체 제한 시간은 `ai.timeout-ms`(기본 20초)입니다. 사용량 한도(429)에 걸린 모델은 일정 시간 건너뜁니다.
- 전용 스레드 풀에서 실행해 다른 요청을 막지 않습니다.

**외모 테스트** (`beautytest/BeautyTestService`)

- 외부 Python AI 서버(`ai.server.url`)에 사진을 보내 분석 결과를 받습니다. 이 서버는 GCP에서 따로 실행하며 저장소에는 포함되어 있지 않습니다.
- 일반 회원은 일주일에 1번, 관리자는 제한 없이 쓸 수 있습니다.
- 사진은 저장하지 않고 결과만 저장합니다.

### 5.8 SMS 인증

- `PhoneAuthService`가 Solapi로 인증번호를 보냅니다. 인증번호는 3분 동안 유효합니다.
- 회원가입, 아이디 찾기, 비밀번호 찾기에 씁니다.

## 6. 스케줄러

| 클래스 | 주기 | 하는 일 |
|---|---|---|
| `blind/BlindScheduler` | 5초 | 투표 시간이 지난 블라인드 방 결과 처리 |
| `matching/IdealMatchingScheduler` | 10초 | 90초 넘게 응답 없는 이상형 대기열 정리 |
| `live/LiveScheduler` | 10초 | 방송자가 60초 넘게 없는 방송 종료 |
| `live/LiveChatFilter` | 5분 | 라이브 채팅 금칙어(`FILTER_WORD`) 다시 읽기 |

모두 `fixedDelay` 방식이라 이전 작업이 끝난 뒤 다음 주기가 시작됩니다.

## 7. 프론트엔드 구조

```
frontend/src/
├── api/
│   ├── client.js        # Axios 인스턴스, 토큰 헤더, 오류 메시지 처리
│   ├── ws.js            # WebSocket 주소 생성
│   └── blind.js, live.js, matching.js, profile.js, attendance.js
├── stores/
│   └── useAuthStore.js  # 로그인 상태 (Zustand, sessionStorage 연동)
├── components/          # MainNav, FloatingDock, Footer, PageHero, FriendChat
├── pages/               # home, blindChatting, chatting, live, post, event, admin, ticket …
└── utils/toast.js
```

- 서버 주소는 `VITE_API_BASE_URL` 환경 변수로 정합니다. 코드에 직접 쓰지 않습니다.
- 로그인 정보(token, id, role)는 `sessionStorage`에 저장하므로 브라우저 탭을 닫으면 로그아웃됩니다.
- 친구 채팅은 어느 화면에서나 열 수 있도록 `components/FriendChat/`에서 Provider로 감싸 관리합니다.

## 8. 설계상 제약과 참고 사항

| 항목 | 내용 |
|---|---|
| 블라인드 대기열 | 서버 메모리에 있으므로 서버를 재시작하면 대기열이 비고, 서버를 여러 대로 늘리면 대기열이 나뉩니다. 지금은 서버 1대를 전제로 합니다. |
| STOMP 브로커 | Spring 내장 SimpleBroker라 서버 1대 안에서만 메시지가 전달됩니다. 여러 대로 늘리려면 외부 브로커(RabbitMQ 등)가 필요합니다. |
| 이상형 매칭 | WebSocket 대신 3초 HTTP 폴링을 씁니다. 구현이 단순한 대신 대기자가 많으면 요청 수가 늘어납니다. |
| 권한 확인 | JWT로 권한을 판단하지 않아 관리자 확인 때마다 DB를 조회합니다. 권한 변경이 바로 반영되는 장점이 있습니다. |
| 외부 의존 | 외모 테스트는 별도 Python 서버, 라이브 Webhook은 외부에서 접근 가능한 주소가 있어야 동작합니다. |
