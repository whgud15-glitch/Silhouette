package com.app.silhouette.blind;

// GET /api/blind/room/{room_seq} 응답: 블라인드 채팅방의 현재 상태 (요청한 사람 기준)
public class BlindRoomStateDTO {

    private Long room_seq;
    private int my_slot;                   // 1 / 2 (메시지의 senderSlot과 비교해 내 메시지 구분)
    private String phase;                 // CHAT(대화 중) / VOTE(GO·STOP 선택 중) / DONE(결론 남)
    private long remaining_seconds;        // 대화 남은 시간
    private long vote_remaining_seconds;    // 투표 남은 시간 (CHAT 단계에서는 투표시간 전체)
    private int time_limit_min;
    private int vote_seconds;              // 투표시간 전체 (진행바 표시용)
    private String my_vote;                // GO / STOP / LEFT / null
    private String result;                // CONTINUED / ENDED (DONE일 때만)
    private String end_reason;             // ENDED일 때: MINE / PARTNER_STOP / PARTNER_LEFT / TIMEOUT
    private Long linked_chat_room_seq;       // CONTINUED일 때 이동할 일반 채팅방
    private Long partner_seq;
    private String partner_profile_image;
    private String partner_nickname;
    private Integer partner_age;
    private String partner_gender;
    private String partner_intro;
    private String partner_hobby;
    private String partner_mbti;

    public BlindRoomStateDTO() {
    }

    public Long getRoomSeq() { return room_seq; }
    public void setRoomSeq(Long room_seq) { this.room_seq = room_seq; }

    public int getMySlot() { return my_slot; }
    public void setMySlot(int my_slot) { this.my_slot = my_slot; }

    public String getPhase() { return phase; }
    public void setPhase(String phase) { this.phase = phase; }

    public long getRemainingSeconds() { return remaining_seconds; }
    public void setRemainingSeconds(long remaining_seconds) { this.remaining_seconds = remaining_seconds; }

    public long getVoteRemainingSeconds() { return vote_remaining_seconds; }
    public void setVoteRemainingSeconds(long vote_remaining_seconds) { this.vote_remaining_seconds = vote_remaining_seconds; }

    public int getTimeLimitMin() { return time_limit_min; }
    public void setTimeLimitMin(int time_limit_min) { this.time_limit_min = time_limit_min; }

    public int getVoteSeconds() { return vote_seconds; }
    public void setVoteSeconds(int vote_seconds) { this.vote_seconds = vote_seconds; }

    public String getMyVote() { return my_vote; }
    public void setMyVote(String my_vote) { this.my_vote = my_vote; }

    public String getResult() { return result; }
    public void setResult(String result) { this.result = result; }

    public String getEndReason() { return end_reason; }
    public void setEndReason(String end_reason) { this.end_reason = end_reason; }

    public Long getLinkedChatRoomSeq() { return linked_chat_room_seq; }
    public void setLinkedChatRoomSeq(Long linked_chat_room_seq) { this.linked_chat_room_seq = linked_chat_room_seq; }

    public Long getPartnerSeq() { return partner_seq; }
    public void setPartnerSeq(Long partner_seq) { this.partner_seq = partner_seq; }

    public String getPartnerProfileImage() { return partner_profile_image; }
    public void setPartnerProfileImage(String partner_profile_image) { this.partner_profile_image = partner_profile_image; }

    public String getPartnerNickname() { return partner_nickname; }
    public void setPartnerNickname(String partner_nickname) { this.partner_nickname = partner_nickname; }

    public Integer getPartnerAge() { return partner_age; }
    public void setPartnerAge(Integer partner_age) { this.partner_age = partner_age; }

    public String getPartnerGender() { return partner_gender; }
    public void setPartnerGender(String partner_gender) { this.partner_gender = partner_gender; }

    public String getPartnerIntro() { return partner_intro; }
    public void setPartnerIntro(String partner_intro) { this.partner_intro = partner_intro; }

    public String getPartnerHobby() { return partner_hobby; }
    public void setPartnerHobby(String partner_hobby) { this.partner_hobby = partner_hobby; }

    public String getPartnerMbti() { return partner_mbti; }
    public void setPartnerMbti(String partner_mbti) { this.partner_mbti = partner_mbti; }
}
