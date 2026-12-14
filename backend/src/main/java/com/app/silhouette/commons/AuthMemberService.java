package com.app.silhouette.commons;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/* =========================================================
   토큰 → 로그인 회원 → 관리자 확인 (게시판 공통)
   - 토큰 role은 전부 guest라서 관리자는 DB MEMBER.ROLE로 확인
   ========================================================= */
@Service
public class AuthMemberService {

	private final TokenReader tokenReader;
	private final AuthMemberDAO authMemberDAO;

	public AuthMemberService(TokenReader tokenReader, AuthMemberDAO authMemberDAO) {
		this.tokenReader = tokenReader;
		this.authMemberDAO = authMemberDAO;
	}

	// 로그인 필수: 토큰 → 회원 (토큰 없음/만료/탈퇴 회원이면 401, 정지 회원이면 403)
	public AuthMemberDTO loginMember(String authorization) {
		String loginId = tokenReader.loginId(authorization);
		AuthMemberDTO member = authMemberDAO.selectAuthMember(loginId);
		if (member == null) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "회원 정보를 찾을 수 없습니다.");
		}
		if (member.getMemberStatus() == null || !"ACTIVE".equalsIgnoreCase(member.getMemberStatus().trim())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "정지된 계정입니다. 관리자에게 문의해 주세요.");
		}
		return member;
	}

	// 로그인 선택: 토큰 있으면 ACTIVE 회원, 없거나 정지/탈퇴면 null (누구나 보는 화면용)
	public AuthMemberDTO loginMemberOrNull(String authorization) {
		String loginId = tokenReader.loginIdOrNull(authorization);
		if (loginId == null) {
			return null;
		}
		AuthMemberDTO member = authMemberDAO.selectAuthMember(loginId);
		if (member == null || member.getMemberStatus() == null || !"ACTIVE".equalsIgnoreCase(member.getMemberStatus().trim())) {
			return null;
		}
		return member;
	}

	// 관리자 필수: 관리자가 아니면 403
	public AuthMemberDTO adminMember(String authorization) {
		AuthMemberDTO member = loginMember(authorization);
		if (!member.isAdmin()) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "관리자만 이용할 수 있습니다.");
		}
		return member;
	}
}