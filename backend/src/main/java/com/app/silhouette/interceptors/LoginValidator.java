package com.app.silhouette.interceptors;

import java.io.IOException;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.app.silhouette.commons.AuthMemberDAO;
import com.app.silhouette.commons.AuthMemberDTO;
import com.app.silhouette.commons.JwtUtil;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class LoginValidator implements HandlerInterceptor {

    private final JwtUtil jwt;
    private final AuthMemberDAO authMemberDAO;

    LoginValidator(JwtUtil jwt, AuthMemberDAO authMemberDAO) {
        this.jwt = jwt;
        this.authMemberDAO = authMemberDAO;
    }

    @Override
    public boolean preHandle(HttpServletRequest request,
            HttpServletResponse response, Object handler) throws Exception {

        if (request.getMethod().equalsIgnoreCase("OPTIONS")) {
            return true;
        }

        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("Bearer ")) {

            String token = authHeader.substring(7);

            try {
                DecodedJWT dToken = jwt.verifyToken(token);

                String id = dToken.getSubject();

                // DB에서 회원 존재 및 상태 확인 (WITHDRAWN이면 null 반환)
                AuthMemberDTO member = authMemberDAO.selectAuthMember(id);
                if (member == null) {
                    writeJsonError(response, HttpServletResponse.SC_UNAUTHORIZED, "탈퇴했거나 존재하지 않는 계정입니다.");
                    return false;
                }
                if (member.getMemberStatus() == null || !"ACTIVE".equalsIgnoreCase(member.getMemberStatus().trim())) {
                    response.setHeader("X-Account-Status", member.getMemberStatus() == null ? "SUSPENDED" : member.getMemberStatus().trim());
                    writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "정지된 계정입니다. 관리자에게 문의해 주세요.");
                    return false;
                }

                request.setAttribute("id", id);

                return true;

            } catch (JWTVerificationException e) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                return false;
            }
        }

        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        return false;
    }

    private void writeJsonError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}