
package com.app.silhouette.interceptors;

import java.util.Map;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import com.app.silhouette.blind.BlindDAO;
import com.app.silhouette.chatting.ChattingDAO;
import com.app.silhouette.commons.AuthMemberDAO;
import com.app.silhouette.commons.AuthMemberDTO;
import com.app.silhouette.commons.JwtUtil;
import com.app.silhouette.live.LiveDAO;
import com.app.silhouette.live.LiveRoomDTO;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;

@Component
public class JwtChannelInterceptor implements ChannelInterceptor {

    private final JwtUtil jwt;
    private final ChattingDAO chattingDAO;
    private final LiveDAO liveDAO;
    private final BlindDAO blindDAO;
    private final AuthMemberDAO authMemberDAO;

    public JwtChannelInterceptor(JwtUtil jwt, ChattingDAO chattingDAO, LiveDAO liveDAO,
            BlindDAO blindDAO, AuthMemberDAO authMemberDAO) {
        this.jwt = jwt;
        this.chattingDAO = chattingDAO;
        this.liveDAO = liveDAO;
        this.blindDAO = blindDAO;
        this.authMemberDAO = authMemberDAO;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        // 1. 웹소켓 연결 시 JWT + 계정 상태(ACTIVE) 검증 (실패 시 예외로 연결 거부)
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {

            String authHeader = accessor.getFirstNativeHeader("Authorization");

            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                throw new MessagingException("인증 토큰이 필요합니다.");
            }

            try {
                String token = authHeader.substring(7);
                DecodedJWT decoded = jwt.verifyToken(token);
                String userId = decoded.getSubject();

                if (userId == null || userId.isEmpty()) {
                    throw new MessagingException("유효하지 않은 토큰입니다.");
                }

                AuthMemberDTO member = requireActiveMember(userId);

                Map<String, Object> attributes = accessor.getSessionAttributes();
                if (attributes == null) {
                    throw new MessagingException("세션 초기화에 실패했습니다.");
                }

                attributes.put("userId", userId);
                attributes.put("memberSeq", member.getMemberSeq());

            } catch (JWTVerificationException e) {
                throw new MessagingException("유효하지 않거나 만료된 토큰입니다.", e);
            }
            return message;
        }

        // 2. 메시지 전송 시 /pub/ 경로만 허용 + 실시간 계정 상태(ACTIVE) 재확인
        if (StompCommand.SEND.equals(accessor.getCommand())) {
            String userId = sessionUserId(accessor);
            if (userId == null) {
                throw new MessagingException("인증이 필요합니다.");
            }
            requireActiveMember(userId);

            String destination = accessor.getDestination();
            if (destination == null || !destination.startsWith("/pub/")) {
                throw new MessagingException("허용되지 않은 메시지 전송 경로입니다.");
            }
            return message;
        }

        // 3. 구독 시 기본 거부(Default-Deny) + 와일드카드 차단 + 채널별 소유/참여 권한 확인
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            String userId = sessionUserId(accessor);
            if (userId == null) {
                throw new MessagingException("인증이 필요합니다.");
            }
            AuthMemberDTO member = requireActiveMember(userId);

            String destination = accessor.getDestination();
            if (destination == null || destination.contains("*")) {
                return null;
            }

            // 라이브 채팅 구독: 방송 중 + (방송자 또는 강퇴·차단 안 된 회원)
            if (destination.startsWith("/sub/live/")) {
                return canSubscribeLive(accessor, destination) ? message : null;
            }

            // 블라인드 매칭 결과 구독: 본인 주소만 (/sub/user/{로그인아이디}/match)
            if (destination.startsWith("/sub/user/")) {
                return isOwnUserDestination(accessor, destination) ? message : null;
            }

            // 블라인드 채팅방 구독: 그 방의 두 참여자만
            if (destination.startsWith("/sub/blind/chat/")) {
                return canSubscribeBlind(accessor, destination) ? message : null;
            }

            // 일반 채팅방 구독: 참여 회원만
            if (destination.startsWith("/sub/chat/")) {
                return canSubscribeChat(member.getMemberSeq(), destination) ? message : null;
            }

            // 친구·채팅방 목록·알림 구독: 본인 memberSeq만 허용
            if (destination.startsWith("/sub/friends/")) {
                return isOwnMemberSeqDestination(member.getMemberSeq(), destination, "/sub/friends/") ? message : null;
            }
            if (destination.startsWith("/sub/rooms/")) {
                return isOwnMemberSeqDestination(member.getMemberSeq(), destination, "/sub/rooms/") ? message : null;
            }
            if (destination.startsWith("/sub/notifications/")) {
                return isOwnMemberSeqDestination(member.getMemberSeq(), destination, "/sub/notifications/") ? message : null;
            }

            // 허용 목록 외 모든 구독은 차단
            return null;
        }

        return message;
    }

    private AuthMemberDTO requireActiveMember(String userId) {
        AuthMemberDTO member = authMemberDAO.selectAuthMember(userId);
        if (member == null || member.getMemberStatus() == null
                || !"ACTIVE".equalsIgnoreCase(member.getMemberStatus().trim())) {
            throw new MessagingException("정지되었거나 탈퇴한 계정입니다.");
        }
        return member;
    }

    private String sessionUserId(StompHeaderAccessor accessor) {
        Map<String, Object> attributes = accessor.getSessionAttributes();
        return attributes == null ? null : (String) attributes.get("userId");
    }

    private boolean canSubscribeChat(Long memberSeq, String destination) {
        if (memberSeq == null) {
            return false;
        }
        try {
            Long roomSeq = Long.valueOf(destination.substring("/sub/chat/".length()));
            return chattingDAO.isRoomMember(roomSeq, memberSeq) > 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private boolean isOwnMemberSeqDestination(Long memberSeq, String destination, String prefix) {
        if (memberSeq == null) {
            return false;
        }
        try {
            long targetSeq = Long.parseLong(destination.substring(prefix.length()));
            return memberSeq.longValue() == targetSeq;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    // /sub/user/{userId}/... 의 userId가 연결한 본인인지
    private boolean isOwnUserDestination(StompHeaderAccessor accessor, String destination) {
        String userId = sessionUserId(accessor);
        if (userId == null) {
            return false;
        }
        String rest = destination.substring("/sub/user/".length());
        int slash = rest.indexOf('/');
        String target = slash < 0 ? rest : rest.substring(0, slash);
        return userId.equals(target);
    }

    private boolean canSubscribeBlind(StompHeaderAccessor accessor, String destination) {
        String userId = sessionUserId(accessor);
        if (userId == null) {
            return false;
        }
        try {
            long roomSeq = Long.parseLong(destination.substring("/sub/blind/chat/".length()));
            return blindDAO.isRoomMember(roomSeq, userId);
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private boolean canSubscribeLive(StompHeaderAccessor accessor, String destination) {
        Map<String, Object> attributes = accessor.getSessionAttributes();
        String userId = attributes == null ? null : (String) attributes.get("userId");
        if (userId == null) {
            return false;
        }
        try {
            long liveRoomSeq = Long.parseLong(destination.substring("/sub/live/".length()));
            Long memberSeq = liveDAO.selectMemberSeqByLoginId(userId);
            LiveRoomDTO room = liveDAO.selectLiveRoom(liveRoomSeq);
            if (memberSeq == null || room == null || !"LIVE".equals(room.getStatus())) {
                return false;
            }
            if (room.getHostSeq().longValue() == memberSeq) {
                return true;
            }
            return !liveDAO.isKicked(liveRoomSeq, memberSeq)
                    && !liveDAO.isBanned(room.getHostSeq(), memberSeq);
        } catch (NumberFormatException e) {
            return false;
        }
    }
}
