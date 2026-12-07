import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Client from '../api/client';
import useAuthStore from '../stores/useAuthStore';
import toast from '../utils/toast';

/* =========================================================
   로그인 토큰 검사 라우트 가드 (RequireAuth)
   - URL 직접 접근 시 sessionStorage/store 토큰 유무 확인
   - 서버(/api/members/me/role)로 JWT 유효성 검증 후 통과
   - 토큰 없음 / 만료 / 위조 시 로그아웃 처리 후 /login 이동
   ========================================================= */
function RequireAuth({ children }) {
    const location = useLocation();
    const token = useAuthStore((state) => state.token);
    const logout = useAuthStore((state) => state.logout);

    const storedToken = sessionStorage.getItem('token');
    const activeToken = token && storedToken ? storedToken : null;
    const currentKey = activeToken ? `${activeToken}::${location.pathname}` : null;

    const [authResult, setAuthResult] = useState({ key: null, status: null });

    useEffect(() => {
        if (!activeToken) {
            if (token) logout();
            toast.warning('로그인이 필요한 서비스입니다.', { id: 'require-auth' });
            return;
        }

        let cancelled = false;

        Client.get('/api/members/me/role')
            .then(() => {
                if (!cancelled) setAuthResult({ key: currentKey, status: 'ok' });
            })
            .catch((err) => {
                if (cancelled) return;
                if (err.response?.status === 401) {
                    logout();
                    toast.warning('로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.', {
                        id: 'require-auth',
                    });
                } else {
                    toast.error('로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요.', {
                        id: 'require-auth',
                    });
                }
                setAuthResult({ key: currentKey, status: 'fail' });
            });

        return () => {
            cancelled = true;
        };
    }, [activeToken, currentKey, token, logout]);

    if (!activeToken) {
        return <Navigate to="/login" replace />;
    }

    if (authResult.key !== currentKey) {
        return null;
    }

    if (authResult.status === 'fail') {
        return <Navigate to="/login" replace />;
    }

    return children ?? <Outlet />;
}

export default RequireAuth;
