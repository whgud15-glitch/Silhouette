package com.app.silhouette.live;

import java.util.Date;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import com.app.silhouette.admin.BannedWordFilter;

@Service
public class LiveChatService {

    private static final int CONTENT_MAX = 100;
    private static final long SEND_INTERVAL_MILLIS = 1_000;

    private final LiveDAO dao;
    private final LiveChatFilter filter;
    private final BannedWordFilter bannedWordFilter;
    private final SimpMessagingTemplate messagingTemplate;
    private final LiveKitRoomService roomService;

    // 회원 번호 → 마지막 전송 시각 (1초에 1개 제한)
    private final Map<Long, Long> lastSent = new ConcurrentHashMap<>();

    public LiveChatService(LiveDAO dao, LiveChatFilter filter, BannedWordFilter bannedWordFilter,
            SimpMessagingTemplate messagingTemplate, LiveKitRoomService roomService) {
        this.dao = dao;
        this.filter = filter;
        this.bannedWordFilter = bannedWordFilter;
        this.messagingTemplate = messagingTemplate;
        this.roomService = roomService;
    }

    // 보낸 사람은 클라이언트 값이 아니라 WebSocket 세션의 로그인 아이디로 판단
    // 조건에 안 맞으면 조용히 무시 (클라이언트에서도 같은 검사를 함)
    public void send(String loginId, Long liveRoomSeq, String rawContent) {
        if (loginId == null || liveRoomSeq == null || rawContent == null) {
            return;
        }
        Long me = dao.selectMemberSeqByLoginId(loginId);
        if (me == null) {
            return;
        }

        LiveRoomDTO room = dao.selectLiveRoom(liveRoomSeq);
        if (room == null || !"LIVE".equals(room.getStatus())) {
            return;
        }
        boolean isHost = room.getHostSeq().longValue() == me;

        // ① 현재 시청 중인지 + ② 강퇴 여부 (countWatching에서 KICKED_YN='N'까지 확인)
        if (!isHost && !dao.isWatching(liveRoomSeq, me) && !recoverViewer(room, me)) {
            return;
        }

        // ③ 100자 이하
        String content = rawContent.replaceAll("\\p{Cntrl}", " ").trim();
        if (content.isEmpty() || content.codePointCount(0, content.length()) > CONTENT_MAX) {
            return;
        }

        // ④ 1초에 1개
        if (!tryAcquire(me)) {
            return;
        }

        // ⑤ 금칙어 치환 (관리자 BANNED_WORD + 라이브 FILTER_WORD 모두 적용) → ⑥ 저장 → ⑦ 브로드캐스트
        content = filter.apply(bannedWordFilter.filter(content));
        long chatSeq = dao.insertChat(liveRoomSeq, me, content);

        LiveMessageDTO msg = LiveMessageDTO.of("CHAT", liveRoomSeq, content);
        msg.setLiveChatSeq(chatSeq);
        msg.setMemberSeq(me);
        msg.setNickname(dao.selectNickname(me));
        msg.setHostYn(isHost ? "Y" : "N");
        msg.setCreatedAt(new Date());
        messagingTemplate.convertAndSend("/sub/live/" + liveRoomSeq, msg);
    }
    
    
    // 시청 기록이 없을 때 (webhook 지연·미수신)
    // 강퇴·차단이 아니고 LiveKit에 실제로 접속해 있으면 시청 기록을 만들고 허용
    private boolean recoverViewer(LiveRoomDTO room, long memberSeq) {
        long liveRoomSeq = room.getLiveRoomSeq();
        if (dao.isKicked(liveRoomSeq, memberSeq) || dao.isBanned(room.getHostSeq(), memberSeq)) {
            return false;
        }
        Boolean connected = roomService.isConnected(
                LiveKitRoomService.roomName(liveRoomSeq), String.valueOf(memberSeq));
        if (!Boolean.TRUE.equals(connected)) {
            return false;
        }
        // 뒤늦게 webhook이 와도 closeViewer → insertViewer라서 기록이 겹치지 않음
        dao.closeViewer(liveRoomSeq, memberSeq);
        dao.insertViewer(liveRoomSeq, memberSeq);
        return true;
    }

    

    private boolean tryAcquire(long memberSeq) {
        long now = System.currentTimeMillis();
        boolean[] ok = { false };
        lastSent.compute(memberSeq, (k, last) -> {
            if (last != null && now - last < SEND_INTERVAL_MILLIS) {
                return last;
            }
            ok[0] = true;
            return now;
        });
        return ok[0];
    }
}
