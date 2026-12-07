import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Client as StompClient } from '@stomp/stompjs';
import Client from '../../api/client';
import { wsUrl } from '../../api/ws';
import {
  cancelIdealMatch,
  getIdealMatchStatus,
  startIdealMatch
} from '../../api/matching';
import useAuthStore from '../../stores/useAuthStore';
import toast from '../../utils/toast';
import MatchQueueOverlay from '../../pages/home/components/MatchQueueOverlay';
import { MatchQueueContext } from './matchQueueContext';

/* =========================================================
   전역 블라인드 · 이상형 매칭 대기열 Provider
   - Layout에서 감싸 모든 페이지에서 매칭 대기 및 실시간 매칭 수신을 유지
   - "둘러보며 대기하기"로 최소화한 뒤 다른 페이지로 이동해도 버튼 유지 + 매칭 계속 진행
   ========================================================= */
export default function MatchQueueProvider({ children }) {
  const { token, id } = useAuthStore();
  const navi = useNavigate();
  const naviRef = useRef(navi);
  const location = useLocation();

  useEffect(() => {
    naviRef.current = navi;
  }, [navi]);

  const [stompClient, setStompClient] = useState(null);
  const [isBlindMatching, setIsBlindMatching] = useState(false);
  const [isIdealMatching, setIsIdealMatching] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [matchSeconds, setMatchSeconds] = useState(0);

  const [waitingBlindUsers, setWaitingBlindUsers] = useState(1004);
  const [waitingIdealUsers, setWaitingIdealUsers] = useState(556);

  const isBlindWaitingRef = useRef(false);
  const isIdealWaitingRef = useRef(false);

  const isMatchingNow = isBlindMatching || isIdealMatching;

  // 로그아웃 시 매칭 상태 초기화
  useEffect(() => {
    if (!token) {
      isBlindWaitingRef.current = false;
      isIdealWaitingRef.current = false;
      setIsBlindMatching(false);
      setIsIdealMatching(false);
      setIsMinimized(false);
      setMatchSeconds(0);
    }
  }, [token]);

  // 실시간 매칭 경과 시간 타이머
  useEffect(() => {
    if (!isMatchingNow) return undefined;
    const timer = setInterval(() => setMatchSeconds((prev) => prev + 1), 1000);
    return () => {
      clearInterval(timer);
      setMatchSeconds(0);
    };
  }, [isMatchingNow]);

  // 실시간 접속 대기 인원 변동 시뮬레이션
  useEffect(() => {
    const interval = setInterval(() => {
      setWaitingBlindUsers((prev) => prev + Math.floor(Math.random() * 5) - 2);
      setWaitingIdealUsers((prev) => prev + Math.floor(Math.random() * 3) - 1);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  // 매칭권 없을 때 구매 안내
  const askBuyTicket = useCallback(
    (message) => {
      window.dispatchEvent(new Event('silhouette-ticket-updated'));
      if (window.confirm(`${message}\n\n매칭권 구매 페이지로 이동할까요?`)) {
        navi('/ticket');
      }
    },
    [navi]
  );

  // 이상형 매칭 성공 처리
  const handleIdealMatched = useCallback(
    (result) => {
      isIdealWaitingRef.current = false;
      setIsIdealMatching(false);
      setIsMinimized(false);
      window.dispatchEvent(new Event('silhouette-rooms-updated'));
      navi(`/chatting/${result.chatRoomSeq}`);
    },
    [navi]
  );

  // 이상형 매칭 시작
  const startIdealMatchQueue = useCallback(async () => {
    try {
      const { data } = await startIdealMatch();

      if (data.status === 'MATCHED') {
        handleIdealMatched(data);
      } else {
        isIdealWaitingRef.current = true;
        setIsMinimized(false);
        setIsIdealMatching(true);
      }
    } catch (error) {
      const data = error.response?.data;
      const message =
        typeof data === 'string'
          ? data
          : data?.message || '매칭 신청 중 오류가 발생했어요.';
      toast.error(message);

      if (error.response?.status === 402) {
        askBuyTicket(message);
      }
    }
  }, [handleIdealMatched, askBuyTicket]);

  // 이상형 매칭 취소
  const cancelIdealMatchQueue = useCallback(async () => {
    try {
      await cancelIdealMatch();
      isIdealWaitingRef.current = false;
      setIsIdealMatching(false);
      setIsMinimized(false);
    } catch (error) {
      if (error.response?.status === 409) {
        try {
          const { data } = await getIdealMatchStatus();
          if (data.status === 'MATCHED') {
            handleIdealMatched(data);
            return;
          }
        } catch {
          // 공통 처리
        }
      }
      isIdealWaitingRef.current = false;
      setIsIdealMatching(false);
      setIsMinimized(false);
      toast.error(error.response?.data || '취소 중 오류가 발생했어요.');
    }
  }, [handleIdealMatched]);

  // 이상형 매칭 3초 주기 폴링 (모든 페이지에서 유지)
  useEffect(() => {
    if (!isIdealMatching) return undefined;

    let stopped = false;

    const timer = setInterval(async () => {
      try {
        const { data } = await getIdealMatchStatus();
        if (stopped) return;

        if (data.status === 'MATCHED') {
          stopped = true;
          clearInterval(timer);
          handleIdealMatched(data);
        } else if (data.status === 'NO_TICKET') {
          stopped = true;
          clearInterval(timer);
          isIdealWaitingRef.current = false;
          setIsIdealMatching(false);
          setIsMinimized(false);
          askBuyTicket('매칭권이 없어 매칭 대기가 종료됐어요.');
        } else if (data.status === 'IDLE') {
          stopped = true;
          clearInterval(timer);
          isIdealWaitingRef.current = false;
          setIsIdealMatching(false);
          setIsMinimized(false);
          window.dispatchEvent(new Event('silhouette-ticket-updated'));
          toast.warning('연결이 오래 끊겨 매칭 대기가 취소됐어요. 다시 신청해 주세요.');
        }
      } catch {
        // 일시적 오류는 다음 주기에 재확인
      }
    }, 3000);

    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [isIdealMatching, handleIdealMatched, askBuyTicket]);

  // 브라우저 창을 닫거나 새로고침하면 이상형 대기열 정리
  useEffect(() => {
    if (!isIdealMatching) return undefined;

    const cancelOnUnload = () => {
      fetch(`${Client.defaults.baseURL}/matching/ideal/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem('token')}`
        },
        keepalive: true
      });
    };

    window.addEventListener('beforeunload', cancelOnUnload);
    return () => window.removeEventListener('beforeunload', cancelOnUnload);
  }, [isIdealMatching]);

  // 블라인드 매칭 STOMP 연결 (모든 페이지에서 유지)
  useEffect(() => {
    if (!token) return undefined;

    const brokerURL = wsUrl('/blind');

    const client = new StompClient({
      brokerURL,
      connectHeaders: {
        Authorization: `Bearer ${token}`
      },
      reconnectDelay: 5000,
      onConnect: () => {
        if (id) {
          client.subscribe(`/sub/user/${id}/match`, (message) => {
            try {
              const response = JSON.parse(message.body);

              if (response.status === 'MATCHED' && response.roomSeq) {
                isBlindWaitingRef.current = false;
                setIsBlindMatching(false);
                setIsMinimized(false);
                window.dispatchEvent(new Event('silhouette-rooms-updated'));
                naviRef.current(`/chat/${response.roomSeq}`);
              } else if (response.status === 'MAINTENANCE') {
                isBlindWaitingRef.current = false;
                setIsBlindMatching(false);
                setIsMinimized(false);
                toast.error(response.message || '현재 블라인드 매칭 시스템 점검 중입니다.');
              } else if (response.status === 'BUSY') {
                isBlindWaitingRef.current = false;
                setIsBlindMatching(false);
                setIsMinimized(false);
                toast.warning(response.message || '이상형 매칭이 진행 중이에요. 이상형 매칭을 먼저 취소해 주세요.');
              } else if (response.status === 'NO_TICKET') {
                isBlindWaitingRef.current = false;
                setIsBlindMatching(false);
                setIsMinimized(false);
                const msg = response.message || '오늘 무료 매칭을 모두 사용했습니다. 이용권을 구매해 주세요.';
                toast.error(msg);
                window.dispatchEvent(new CustomEvent('silhouette-blind-no-ticket', { detail: { message: msg } }));
              }
            } catch (err) {
              console.error('블라인드 매칭 응답 파싱 에러:', err);
            }
          });

          if (isBlindWaitingRef.current) {
            client.publish({
              destination: '/pub/match/join',
              body: '{}'
            });
          }
        }
      },
      onStompError: (frame) => {
        console.error('블라인드 매칭 STOMP 오류:', frame.headers['message'], frame.body);
      },
      onWebSocketError: (error) => {
        console.error('블라인드 매칭 WebSocket 오류:', error);
      }
    });

    client.activate();
    setStompClient(client);

    return () => {
      client.deactivate();
      setStompClient(null);
    };
  }, [token, id]);

  // 블라인드 매칭 시작
  const startBlindMatch = useCallback(() => {
    isBlindWaitingRef.current = true;
    setIsMinimized(false);
    setIsBlindMatching(true);

    if (stompClient && stompClient.connected) {
      stompClient.publish({
        destination: '/pub/match/join',
        body: '{}'
      });
    } else {
      console.warn('STOMP 소켓이 아직 연결되지 않았습니다. 연결 후 자동으로 매칭을 요청합니다.');
    }
  }, [stompClient]);

  // 블라인드 매칭 취소
  const cancelBlindMatch = useCallback(() => {
    isBlindWaitingRef.current = false;
    setIsBlindMatching(false);
    setIsMinimized(false);

    if (stompClient && stompClient.connected) {
      stompClient.publish({
        destination: '/pub/match/cancel',
        body: '{}'
      });
    }
  }, [stompClient]);

  const value = useMemo(
    () => ({
      isBlindMatching,
      isIdealMatching,
      isMatchingNow,
      matchSeconds,
      isMinimized,
      setIsMinimized,
      waitingBlindUsers,
      waitingIdealUsers,
      startBlindMatch,
      cancelBlindMatch,
      startIdealMatchQueue,
      cancelIdealMatchQueue
    }),
    [
      isBlindMatching,
      isIdealMatching,
      isMatchingNow,
      matchSeconds,
      isMinimized,
      waitingBlindUsers,
      waitingIdealUsers,
      startBlindMatch,
      cancelBlindMatch,
      startIdealMatchQueue,
      cancelIdealMatchQueue
    ]
  );

  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';
  const isChatRoomPage = /^\/(chatting|chat)\//.test(location.pathname);
  const isHomePage = location.pathname === '/' || location.pathname === '/home';

  // FloatingDock 노출 상태에 따라 플로팅 알약 위치 모드 결정
  // - home: 데스크톱에서 AI 추천 버튼만 있음 (AI 추천 위로) / 모바일(<=1024px)은 친구·채팅 버튼 위로
  // - other: 친구·채팅 + AI 추천 둘 다 있음 (친구·채팅 버튼 위로)
  // - none: 채팅방 등 FloatingDock이 없는 화면 (우하단 기본 위치)
  const dockMode = isChatRoomPage ? 'none' : isHomePage ? 'home' : 'other';

  return (
    <MatchQueueContext.Provider value={value}>
      {children}

      {token && !isAuthPage && isMatchingNow && (
        <MatchQueueOverlay
          isBlindMatching={isBlindMatching}
          isIdealMatching={isIdealMatching}
          matchSeconds={matchSeconds}
          waitingBlindUsers={waitingBlindUsers}
          waitingIdealUsers={waitingIdealUsers}
          isMinimized={isMinimized}
          onChangeMinimized={setIsMinimized}
          dockMode={dockMode}
          onCancel={isIdealMatching ? cancelIdealMatchQueue : cancelBlindMatch}
        />
      )}
    </MatchQueueContext.Provider>
  );
}
