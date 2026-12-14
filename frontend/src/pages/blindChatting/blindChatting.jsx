import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Client as StompClient } from '@stomp/stompjs';
import useAuthStore from '../../stores/useAuthStore';
import Client from '../../api/client';
import { wsUrl } from '../../api/ws';
import {
    getBlindRoom, getBlindMessages, sendBlindMessage, voteBlind, leaveBlind,
    getBlindAiStatus, getBlindSuggestions,
} from '../../api/blind';
import MemberProfileModal from '../memberProfileModal/memberProfileModal';
import styles from './blindChatting.module.css';

// AI 추천 톤 → 화면 표시
const TONE_LABELS = { EMPATHY: '공감', QUESTION: '질문', HUMOR: '유머' };

const DEFAULT_AI_SUGGESTIONS = [
    '주말에 보통 뭐 하면서 시간 보내세요?',
    '요즘 빠져있는 노래나 영화 있어요?',
    '첫인상 키워드 중에 커피 취향이 궁금해요',
];

const errorText = (error, fallback) => {
    if (!error?.response?.data) return fallback;
    if (typeof error.response.data === 'string') return error.response.data;
    if (typeof error.response.data?.message === 'string') return error.response.data.message;
    return fallback;
};

const formatClock = (seconds) => {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const formatMessageTime = (sentAt) => {
    if (!sentAt) {
        const d = new Date();
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    try {
        const d = new Date(sentAt);
        if (isNaN(d.getTime())) return String(sentAt).substring(11, 16) || '방금';
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch {
        return '방금';
    }
};

const REPORT_REASONS = [
    { value: 'ABUSE', label: '욕설·비하' },
    { value: 'OBSCENE', label: '음란물·성희롱' },
    { value: 'SPAM', label: '스팸·광고' },
    { value: 'FRAUD', label: '사기·금전 요구' },
    { value: 'PRIVACY', label: '개인정보 노출·요구' },
    { value: 'ETC', label: '기타' },
];

const END_REASON_TEXT = {
    PARTNER_LEFT: '상대방이 채팅방을 나갔습니다. 대화 내역을 확인하거나 문제가 있었다면 신고할 수 있습니다.',
    PARTNER_STOP: '상대방이 대화를 종료했습니다. 대화 내역을 확인하거나 문제가 있었다면 신고할 수 있습니다.',
    TIMEOUT: '선택 시간이 지나 대화가 종료되었습니다. 대화 내역을 확인하거나 문제가 있었다면 신고할 수 있습니다.',
};

const BlindChatting = () => {
    const { roomSeq } = useParams();
    const navi = useNavigate();
    const { token } = useAuthStore();

    const [room, setRoom] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const [now, setNow] = useState(() => Date.now());
    const [deadlines, setDeadlines] = useState({ chatEnd: 0, voteEnd: 0 });
    const [ending, setEnding] = useState(null);
    const [busy, setBusy] = useState(false);

    // 모달 상태
    const [decisionModalOpen, setDecisionModalOpen] = useState(false);
    const [decisionStep, setDecisionStep] = useState('choose'); // 'choose' | 'waiting' | 'matched' | 'stopped'
    const [leaveModalOpen, setLeaveModalOpen] = useState(false);
    const [partnerPhotoBlob, setPartnerPhotoBlob] = useState({ path: null, url: null });
    const [showPartnerProfile, setShowPartnerProfile] = useState(false);

    // 고스트채팅 (AI 추천답변)
    const [aiAvailable, setAiAvailable] = useState(false);
    const [ghost, setGhost] = useState({ open: false, loading: false, error: '', list: [] });
    const [chosen, setChosen] = useState(null); // 고른 추천 { aiReplySuggestionSeq, text, tone }

    // 블라인드 채팅 익명 신고
    const [reported, setReported] = useState(false);
    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [reportReason, setReportReason] = useState('ABUSE');
    const [reportDetail, setReportDetail] = useState('');
    const [reportError, setReportError] = useState('');
    const [reportSending, setReportSending] = useState(false);

    const messageEndRef = useRef(null);
    const mySlotRef = useRef(0);
    const myVoteRef = useRef(null);
    const finishedRef = useRef(false);
    const refreshingRef = useRef(false);
    const timelineRef = useRef({ phase: null, chatEnd: 0, voteEnd: 0 });

    // 매칭 성사 여부 (둘 다 GO 선택해 프로필 공개된 지속 상태)
    const isMatched = room?.result === 'CONTINUED' || decisionStep === 'matched';

    // 서로 수락(GO) 후 상대방 프로필 사진 로드
    const partnerImagePath = isMatched ? room?.partnerProfileImage : null;
    const partnerPhotoUrl = !partnerImagePath
        ? null
        : /^https?:\/\//i.test(partnerImagePath)
            ? partnerImagePath
            : (partnerPhotoBlob.path === partnerImagePath ? partnerPhotoBlob.url : null);

    useEffect(() => {
        if (!partnerImagePath || /^https?:\/\//i.test(partnerImagePath)) {
            return undefined;
        }

        let cancelled = false;
        let objectUrl = null;
        Client.get(partnerImagePath, { responseType: 'blob' })
            .then((res) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(res.data);
                setPartnerPhotoBlob({ path: partnerImagePath, url: objectUrl });
            })
            .catch(() => {
                if (!cancelled) setPartnerPhotoBlob({ path: partnerImagePath, url: null });
            });

        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [partnerImagePath]);

    const openPartnerProfile = () => {
        if (isMatched && room?.partnerSeq) {
            setShowPartnerProfile(true);
        }
    };

    // ---------- 결론 처리 (다른 채팅방 이동 없이 이 방에서 지속) ----------
    const finish = useCallback(({ result, endReason }) => {
        if (result === 'CONTINUED') {
            // 둘 다 GO 선택 → 다른 방으로 이동하지 않고 이 방에서 프로필 공개 상태로 지속!
            setDecisionStep('matched');
            setDecisionModalOpen(true);
            window.dispatchEvent(new Event('silhouette-rooms-updated'));
            return;
        }

        if (finishedRef.current) return;
        finishedRef.current = true;

        if (endReason === 'MINE') {
            navi('/', { replace: true });
            return;
        }

        // 상대방 퇴장·STOP·타임아웃 시 채팅방을 닫지 않고 유지해 대화 확인 및 신고 가능하게 함
        setDecisionModalOpen(false);
        setEnding({ endReason: endReason || 'PARTNER_LEFT' });
    }, [navi]);

    // 서버 상태 반영
    const applyState = useCallback((state) => {
        mySlotRef.current = state.mySlot;
        myVoteRef.current = state.myVote;
        const base = Date.now();
        const chatEnd = base + state.remainingSeconds * 1000;
        const voteEnd = state.phase === 'CHAT'
            ? chatEnd + state.voteRemainingSeconds * 1000
            : base + state.voteRemainingSeconds * 1000;
        timelineRef.current = { phase: state.phase, chatEnd, voteEnd };
        setRoom(state);
        setDeadlines({ chatEnd, voteEnd });
        setNow(base);

        if (state.result === 'CONTINUED') {
            setDecisionStep('matched');
        } else if (state.phase === 'DONE') {
            finish({ result: state.result, endReason: state.endReason });
        } else if (state.phase === 'VOTE') {
            if (state.myVote === 'GO') {
                setDecisionStep('waiting');
            } else {
                setDecisionStep('choose');
            }
            setDecisionModalOpen(true);
        }
    }, [finish]);

    // 상태 + 메시지 다시 불러오기
    const refresh = useCallback(async () => {
        if (refreshingRef.current) return;
        refreshingRef.current = true;
        try {
            const [{ data: state }, { data: list }] = await Promise.all([
                getBlindRoom(roomSeq),
                getBlindMessages(roomSeq),
            ]);
            setMessages(list);
            applyState(state);
        } catch (error) {
            const status = error.response?.status;
            if (status === 403 || status === 404) {
                alert(errorText(error, '참여할 수 없는 대화방이에요.'));
                navi('/', { replace: true });
            }
        } finally {
            refreshingRef.current = false;
        }
    }, [roomSeq, applyState, navi]);

    // 메시지 추가 (중복 방지)
    const addMessage = useCallback((m) => {
        setMessages((prev) => (
            prev.some((x) => x.blindChatMessageSeq === m.blindChatMessageSeq) ? prev : [...prev, m]
        ));
    }, []);

    // ---------- 첫 입장 ----------
    useEffect(() => {
        if (!token) {
            navi('/login');
            return;
        }
        const first = setTimeout(refresh, 0);
        return () => clearTimeout(first);
    }, [token, refresh, navi]);

    // ---------- 뒤로가기 / 나가기 브라우저 인터셉트 처리 ----------
    useEffect(() => {
        window.history.pushState(null, '', window.location.href);

        const handlePopState = () => {
            if (finishedRef.current) return;
            setLeaveModalOpen(true);
            window.history.pushState(null, '', window.location.href);
        };

        const handleBeforeUnload = (e) => {
            if (!finishedRef.current && !isMatched) {
                e.preventDefault();
                e.returnValue = '';
            }
        };

        window.addEventListener('popstate', handlePopState);
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('popstate', handlePopState);
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [isMatched]);

    // ---------- AI 추천 사용 가능 여부 & 신고 여부 ----------
    useEffect(() => {
        if (!token) return;
        let ignore = false;
        getBlindAiStatus()
            .then(({ data }) => { if (!ignore) setAiAvailable(Boolean(data.available)); })
            .catch(() => { if (!ignore) setAiAvailable(false); });
        if (roomSeq) {
            Client.get('/api/reports/check', { params: { targetType: 'BLIND_CHAT', targetSeq: roomSeq } })
                .then(({ data }) => { if (!ignore && data?.reported) setReported(true); })
                .catch(() => {});
        }
        return () => { ignore = true; };
    }, [token, roomSeq]);

    // ---------- 실시간 수신 ----------
    useEffect(() => {
        if (!token || !roomSeq) return;

        const client = new StompClient({
            brokerURL: wsUrl('/blind'),
            connectHeaders: { Authorization: `Bearer ${token}` },
            reconnectDelay: 5000,
            onConnect: () => {
                setIsConnected(true);
                client.subscribe(`/sub/blind/chat/${roomSeq}`, (frame) => {
                    try {
                        const event = JSON.parse(frame.body);
                        if (event.kind === 'MESSAGE') {
                            addMessage(event);
                        } else if (event.kind === 'RESULT') {
                            const endReason = event.result === 'ENDED'
                                ? (event.bySlot === mySlotRef.current
                                    ? 'MINE'
                                    : event.reason === 'STOP' ? 'PARTNER_STOP'
                                        : event.reason === 'LEFT' ? 'PARTNER_LEFT' : 'TIMEOUT')
                                : null;
                            finish({ result: event.result, endReason });
                            refresh();
                        }
                    } catch (e) {
                        console.error('블라인드 메시지 파싱 실패:', e);
                    }
                });
                refresh();
            },
            onWebSocketClose: () => setIsConnected(false),
        });

        client.activate();
        return () => { client.deactivate(); };
    }, [token, roomSeq, addMessage, finish, refresh]);

    // ---------- 타이머 ----------
    useEffect(() => {
        const timer = setInterval(() => {
            const t = Date.now();
            setNow(t);

            if (finishedRef.current || isMatched) return;
            const { phase: p, chatEnd, voteEnd } = timelineRef.current;
            const atChatEnd = p === 'CHAT' && t >= chatEnd;
            const atVoteEnd = p === 'VOTE' && t >= voteEnd + 1000;
            if (atChatEnd || atVoteEnd) {
                refresh();
            }
        }, 250);
        return () => clearInterval(timer);
    }, [refresh, isMatched]);

    const phase = room?.phase;
    // 상대의 마지막 메시지 (👻 버튼은 여기에만 표시, 서버도 이 메시지 기준으로 추천)
    const lastPartnerSeq = [...messages].reverse()
        .find((m) => room && m.senderSlot !== room.mySlot)?.blindChatMessageSeq;
    const chatLeft = (deadlines.chatEnd - now) / 1000;
    const voteLeft = (deadlines.voteEnd - now) / 1000;

    // 대화 가능 여부 (매칭 완료되었거나 제한 시간 내)
    const canChat = !ending && (isMatched || (phase === 'CHAT' && chatLeft > 0));
    const isUrgent = !isMatched && chatLeft > 0 && chatLeft <= 60;

    // 대화 시간 만료 시 Go/Stop 모달 열기
    useEffect(() => {
        if (!isMatched && !ending && room && phase !== 'DONE' && (phase === 'VOTE' || chatLeft <= 0)) {
            setDecisionModalOpen(true);
            if (room.myVote === 'GO') {
                setDecisionStep('waiting');
            } else {
                setDecisionStep('choose');
            }
        }
    }, [phase, chatLeft, room, isMatched, ending]);

    // 스크롤 아래로
    useEffect(() => {
        messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // 👻 AI 답장 추천 받기 (고스트채팅)
    const handleGhost = async () => {
        if (!aiAvailable || ghost.loading) return;

        // 상대방의 메시지가 아직 없는 경우
        if (!lastPartnerSeq) {
            setGhost({
                open: true,
                loading: false,
                error: '상대방이 메시지를 보낸 후에 상대방의 말에 맞춘 AI 답장 추천을 받을 수 있어요! 먼저 첫인사를 건네보세요.',
                list: [],
            });
            return;
        }

        // 처음 사용할 때 한 번: 대화가 외부 AI로 전송된다는 안내 후 동의 받기
        let agreed = false;
        try { agreed = sessionStorage.getItem('blindAiNoticeAgreed') === 'Y'; } catch { /* ignore */ }
        if (!agreed) {
            const ok = window.confirm(
                'AI 답장 추천을 받으면 이 대화방의 최근 대화 내용(최대 10개)이\n'
                + 'AI(Google Gemini)에 전송돼요. 닉네임·아이디는 전송되지 않아요.\n\n'
                + '계속할까요?'
            );
            if (!ok) return;
            try { sessionStorage.setItem('blindAiNoticeAgreed', 'Y'); } catch { /* ignore */ }
        }

        setGhost({ open: true, loading: true, error: '', list: [] });
        try {
            const { data } = await getBlindSuggestions(roomSeq);
            if (!Array.isArray(data) || data.length === 0) {
                setGhost({
                    open: true,
                    loading: false,
                    error: '추천할 만한 답장을 찾지 못했어요. 먼저 말을 걸어보세요!',
                    list: [],
                });
                return;
            }
            setGhost({ open: true, loading: false, error: '', list: data });
        } catch (error) {
            console.error('고스트 AI 추천 오류:', error);
            const errMsg = errorText(error, '답장 추천을 불러오지 못했어요.');
            setGhost({
                open: true,
                loading: false,
                error: errMsg,
                list: [],
            });
        }
    };

    // 메시지 전송
    const handleSend = async (e) => {
        e?.preventDefault();
        const text = input.trim();
        if (!text || !canChat || busy) return;

        setBusy(true);
        try {
            const { data } = await sendBlindMessage(roomSeq, text, chosen?.aiReplySuggestionSeq ?? null);
            addMessage(data);
            setInput('');
            setChosen(null);
        } catch (error) {
            alert(errorText(error, '메시지를 보내지 못했어요.'));
            refresh();
        } finally {
            setBusy(false);
        }
    };

    // AI 추천 칩 클릭 → 입력창에 채우기
    const handlePickSuggestion = (suggestion) => {
        if (typeof suggestion === 'string') {
            setInput(suggestion);
            setChosen(null);
        } else {
            setInput(suggestion.text);
            setChosen(suggestion);
            setGhost((prev) => ({ ...prev, open: false }));
        }
    };

    // GO / STOP 투표
    const handleVote = async (vote) => {
        if (busy) return;
        setBusy(true);
        try {
            if (vote === 'STOP') {
                await voteBlind(roomSeq, 'STOP');
                setDecisionStep('stopped');
                return;
            }
            const { data } = await voteBlind(roomSeq, 'GO');
            applyState(data);
            if (data.result === 'CONTINUED') {
                setDecisionStep('matched');
                window.dispatchEvent(new Event('silhouette-rooms-updated'));
            } else {
                setDecisionStep('waiting');
            }
        } catch (error) {
            alert(errorText(error, '선택을 저장하지 못했어요.'));
            refresh();
        } finally {
            setBusy(false);
        }
    };

    // 대화 나가기 클릭 (이미 종료된 방이면 바로 홈으로 이동)
    const handleClickLeave = () => {
        if (ending) {
            navi('/', { replace: true });
            return;
        }
        setLeaveModalOpen(true);
    };

    // 대화 나가기 확인
    const handleConfirmLeave = async () => {
        setLeaveModalOpen(false);
        try {
            await leaveBlind(roomSeq);
        } catch {}
        finishedRef.current = true;
        navi('/', { replace: true });
    };

    // 블라인드 채팅 신고 제출
    const handleSubmitReport = async () => {
        if (!reportReason) {
            setReportError('신고 사유를 선택해 주세요.');
            return;
        }
        if (reportReason === 'ETC' && !reportDetail.trim()) {
            setReportError('기타 사유는 내용을 입력해 주세요.');
            return;
        }
        setReportSending(true);
        setReportError('');
        try {
            await Client.post('/api/reports', {
                targetType: 'BLIND_CHAT',
                targetSeq: Number(roomSeq),
                reasonType: reportReason,
                reasonDetail: reportDetail.trim() || null,
            });
            setReported(true);
            setReportModalOpen(false);
            setReportDetail('');
            alert('신고가 접수되었습니다. 대화 원문 증거가 안전하게 보존되었습니다.');
        } catch (err) {
            if (err.response?.status === 409) {
                setReported(true);
                setReportModalOpen(false);
            }
            setReportError(errorText(err, '신고 접수에 실패했어요.'));
        } finally {
            setReportSending(false);
        }
    };

    // 매칭 완료 후 "프로필 공개 상태로 대화 계속하기"
    const handleContinueMatchedChat = () => {
        setDecisionModalOpen(false);
    };

    const timeLimitTotal = room?.timeLimitMin ? `${room.timeLimitMin}:00` : '10:00';
    const totalSeconds = (room?.timeLimitMin || 10) * 60;
    const progressPct = isMatched
        ? 100
        : Math.max(0, Math.min(100, (chatLeft / totalSeconds) * 100));

    const partnerName = isMatched
        ? (room?.partnerNickname || '매칭된 상대')
        : '익명의 실루엣';
    const partnerAge = room?.partnerAge ? ` · ${room.partnerAge}세` : '';
    const partnerIntro = room?.partnerIntro || '프로필 공개됨 · 매칭 성공';
    const partnerInitial = room?.partnerNickname ? room.partnerNickname.slice(0, 2) : '실루엣';

    return (
        <div className={styles.container}>
            <div className={styles.layoutWrapper}>

                {/* 모바일 상단 헤더 (md 미만 표시) */}
                <header className={styles.mobileHeader}>
                    <div className={styles.mobileHeaderLeft}>
                        <span className={styles.mobileBrand}>SILHOUETTE</span>
                        <span className={styles.mobileBadge}>BLIND #{roomSeq}</span>
                    </div>
                    <div className={styles.mobileHeaderRight}>
                        <div className={`${styles.mobileTimerBadge} ${isUrgent ? styles.mobileTimerUrgent : ''}`}>
                            <span className={styles.mobileTimerDot}></span>
                            <span>{ending ? '종료됨' : isMatched ? '매칭됨' : formatClock(chatLeft)}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => !reported && setReportModalOpen(true)}
                            disabled={reported}
                            className={styles.mobileReportBtn}
                        >
                            {reported ? '신고완료' : '신고'}
                        </button>
                        <button
                            type="button"
                            onClick={handleClickLeave}
                            className={styles.mobileLeaveBtn}
                        >
                            나가기
                        </button>
                    </div>
                </header>

                {/* 메인 2컬럼 레이아웃 */}
                <div className={styles.mainLayout}>

                    {/* ========================================================= */}
                    {/* 1. 좌측 사이드바 (데스크톱 290px 고정)                     */}
                    {/* ========================================================= */}
                    <aside className={styles.sidebar}>
                        <div className={styles.sidebarTopStack}>

                            {/* 브랜드 헤더 카드 */}
                            <div className={styles.brandCard}>
                                <div className={styles.brandCardHeader}>
                                    <div className={styles.brandLogoGroup}>
                                        <span className={styles.brandSymbol}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <circle cx="12" cy="8" r="4" />
                                                <path d="M5 20c1.5-4 12.5-4 14 0" strokeLinecap="round" />
                                            </svg>
                                        </span>
                                        <span className={styles.brandName}>SILHOUETTE</span>
                                    </div>
                                    <span className={styles.brandTag}>BLIND #{roomSeq}</span>
                                </div>

                                <div className={styles.brandCardFooter}>
                                    <div className={styles.connectionStatus}>
                                        <span className={styles.pingWrap}>
                                            <span className={styles.pingRadar}></span>
                                            <span className={styles.pingCore}></span>
                                        </span>
                                        <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                                            {isConnected ? '연결됨' : '연결 중...'}
                                        </span>
                                    </div>
                                    <span className={styles.sessionType}>1:1 익명 세션</span>
                                </div>
                            </div>

                            {/* 익명 상대방 프로필 카드 */}
                            <div className={styles.partnerCard}>
                                <div
                                    className={`${styles.avatarWrap} ${isMatched && room?.partnerSeq ? styles.clickableAvatar : ''}`}
                                    onClick={openPartnerProfile}
                                    title={isMatched && room?.partnerSeq ? '상대 프로필 보기' : undefined}
                                >
                                    <div className={styles.avatarBlur}></div>
                                    {isMatched ? (
                                        partnerPhotoUrl ? (
                                            <img
                                                src={partnerPhotoUrl}
                                                alt={partnerName}
                                                className={styles.partnerAvatarImg}
                                            />
                                        ) : (
                                            <span className={styles.revealedInitial}>{partnerInitial}</span>
                                        )
                                    ) : (
                                        <svg className={styles.silhouetteIcon} viewBox="0 0 24 24" fill="none">
                                            <circle cx="12" cy="8.5" r="3.8" fill="currentColor" fillOpacity="0.85" />
                                            <path d="M5.5 19.2C6.7 15.6 9.1 14 12 14C14.9 14 17.3 15.6 18.5 19.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                                        </svg>
                                    )}
                                </div>

                                <div className={styles.partnerName}>
                                    {partnerName}{isMatched && partnerAge}
                                </div>
                                <div className={styles.partnerSub}>
                                    {isMatched ? partnerIntro : '프로필 비공개 · 매칭 후 공개'}
                                </div>

                            </div>

                            {/* 세션 타이머 카드 */}
                            <div className={styles.timerCard}>
                                <div className={styles.timerCardHeader}>
                                    <span className={styles.timerCardLabel}>남은 블라인드 시간</span>
                                    <span className={`${styles.timerStatusPill} ${isUrgent ? styles.timerStatusPillUrgent : ''}`}>
                                        {isMatched ? '매칭 완료' : isUrgent ? '종료 임박' : '대화 진행 중'}
                                    </span>
                                </div>

                                <div className={styles.timerCountdownRow}>
                                    <div className={`${styles.desktopTimerText} ${isUrgent ? styles.desktopTimerTextUrgent : ''}`}>
                                        {isMatched ? '∞' : formatClock(chatLeft)}
                                    </div>
                                    <span className={styles.desktopTimerTotal}>
                                        {isMatched ? '/ 무제한' : `/ ${timeLimitTotal}`}
                                    </span>
                                </div>

                                <div className={styles.timerProgressTrack}>
                                    <div
                                        className={`${styles.timerProgressBar} ${isUrgent ? styles.timerProgressBarUrgent : ''}`}
                                        style={{ width: `${progressPct}%` }}
                                    ></div>
                                </div>

                                <p className={styles.timerHelperText}>
                                    {isMatched
                                        ? '서로 GO를 선택해 프로필 공개 상태로 대화가 지속됩니다.'
                                        : `${room?.timeLimitMin || 15}분 후 서로의 선택에 따라 프로필이 공개됩니다.`}
                                </p>
                            </div>
                        </div>

                        {/* 하단 신고 & 대화 나가기 버튼 */}
                        <div className={styles.sidebarBottomStack}>
                            <button
                                type="button"
                                onClick={() => !reported && setReportModalOpen(true)}
                                disabled={reported}
                                className={styles.reportRoomBtn}
                            >
                                <span>{reported ? '✓ 신고 접수 완료' : '🚨 상대방 신고하기'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleClickLeave}
                                className={styles.leaveRoomBtn}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round" />
                                    <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
                                    <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                <span>{ending ? '홈으로 나가기' : '대화 나가기'}</span>
                            </button>
                        </div>
                    </aside>

                    {/* ========================================================= */}
                    {/* 2. 우측 메인 채팅 영역                                     */}
                    {/* ========================================================= */}
                    <main className={styles.chatMain}>

                        {/* 채팅 상단 헤더 */}
                        <div className={styles.chatHeader}>
                            <div className={styles.chatHeaderLeft}>
                                <div
                                    className={`${styles.miniAvatarWrap} ${isMatched && room?.partnerSeq ? styles.clickableAvatar : ''}`}
                                    onClick={openPartnerProfile}
                                    title={isMatched && room?.partnerSeq ? '상대 프로필 보기' : undefined}
                                >
                                    {isMatched && partnerPhotoUrl ? (
                                        <img
                                            src={partnerPhotoUrl}
                                            alt={partnerName}
                                            className={styles.miniAvatarImg}
                                        />
                                    ) : isMatched ? (
                                        <span className={styles.miniAvatarInitial}>{partnerInitial}</span>
                                    ) : (
                                        <svg className={styles.miniAvatarIcon} viewBox="0 0 24 24" fill="none">
                                            <circle cx="12" cy="8.5" r="3.5" fill="currentColor" />
                                            <path d="M6 19c1.2-3.2 3.3-4.6 6-4.6s4.8 1.4 6 4.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                        </svg>
                                    )}
                                    <span className={styles.miniOnlineDot}></span>
                                </div>
                                <div>
                                    <h1 className={styles.chatTitle}>
                                        {partnerName}님과 대화 중
                                    </h1>
                                    <p className={styles.chatSub}>
                                        {isMatched ? '매칭 성사 · 제한 시간 없이 대화를 이어가세요' : '서로의 프로필은 비공개 상태입니다'}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setLeaveModalOpen(true)}
                                className={styles.mobileLeaveBtn}
                                style={{ display: 'none' }}
                            >
                                나가기
                            </button>

                            <div className={styles.privacyBadge}>
                                {isMatched ? (
                                    <>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--amberGold)' }} />
                                        <span style={{ color: 'var(--ink)' }}>프로필 공개됨</span>
                                    </>
                                ) : (
                                    <>
                                        <svg className={styles.privacyIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                        </svg>
                                        <span>블라인드 보호 중</span>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* 메시지 리스트 (스크롤 영역) */}
                        <div className={styles.messageList}>

                            {/* 시스템 첫 안내 */}
                            <div className={styles.systemNoticeWrap}>
                                <div className={styles.systemNoticePill}>
                                    <span className={styles.systemNoticeDot}></span>
                                    <span>블라인드 매칭이 성사되었습니다. {room?.timeLimitMin || 10}분 동안 편하게 대화를 나눠보세요.</span>
                                </div>
                            </div>

                            {/* 매칭 성공 시 시스템 안내 */}
                            {isMatched && (
                                <div className={styles.systemNoticeWrap}>
                                    <div className={styles.systemNoticePill} style={{ background: 'var(--amberTint)', color: 'var(--amberGold)', borderColor: 'rgba(217, 146, 30, 0.3)' }}>
                                        <span>매칭 성공! 서로의 프로필이 공개되었습니다. 대화를 이어가세요.</span>
                                    </div>
                                </div>
                            )}

                            {/* 메시지 출력 */}
                            {messages.map((m) => {
                                const isMine = m.senderSlot === room?.mySlot;
                                const timeStr = formatMessageTime(m.sentAt);
                                const isLastPartner = !isMine && m.blindChatMessageSeq === lastPartnerSeq;

                                return (
                                    <div
                                        key={m.blindChatMessageSeq}
                                        className={`${styles.messageRow} ${isMine ? styles.myMessageRow : styles.otherMessageRow}`}
                                    >
                                        {isMine && <span className={styles.messageTime}>{timeStr}</span>}

                                        {!isMine && (
                                            <div className={`${styles.partnerAvatarBadge} ${isMatched ? styles.partnerAvatarBadgeMatched : ''}`}>
                                                {isMatched ? (
                                                    partnerInitial
                                                ) : (
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                                        <circle cx="12" cy="8.5" r="3.5" fill="currentColor" />
                                                        <path d="M6 19c1.2-3.2 3.3-4.6 6-4.6s4.8 1.4 6 4.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                                    </svg>
                                                )}
                                            </div>
                                        )}

                                        <div className={styles.bubbleLine}>
                                            <div className={isMine ? styles.myBubble : styles.otherBubble}>
                                                {m.content}
                                            </div>
                                            {/* 상대방의 마지막 메시지 옆에 고스트채팅 👻 버튼 */}
                                            {isLastPartner && canChat && (
                                                <button
                                                    type="button"
                                                    className={styles.ghostBtn}
                                                    onClick={handleGhost}
                                                    disabled={!aiAvailable || ghost.loading}
                                                    title={aiAvailable ? 'AI 답장 추천 받기 (고스트채팅)' : 'AI 답장 기능을 준비 중이에요'}
                                                >
                                                    👻
                                                </button>
                                            )}
                                        </div>

                                        {!isMine && <span className={styles.messageTime}>{timeStr}</span>}
                                    </div>
                                );
                            })}
                            <div ref={messageEndRef} />
                        </div>

                        {/* 고스트채팅 (AI 답장 추천 패널) */}
                        {ghost.open && canChat && (
                            <div className={styles.ghostPanel}>
                                <div className={styles.ghostHeader}>
                                    <div className={styles.ghostTitleGroup}>
                                        <span className={styles.ghostIcon}>👻</span>
                                        <span>고스트 채팅 · AI 답장 추천</span>
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.ghostClose}
                                        onClick={() => setGhost({ open: false, loading: false, error: '', list: [] })}
                                        aria-label="닫기"
                                    >
                                        ✕
                                    </button>
                                </div>
                                {ghost.loading && (
                                    <p className={styles.ghostInfo}>
                                        <span className={styles.ghostPulseDot}></span>
                                        상대방 메시지를 분석하여 어울리는 답장을 고민하고 있어요... 💭
                                    </p>
                                )}
                                {ghost.error && <p className={styles.ghostError}>{ghost.error}</p>}
                                {ghost.list.length > 0 && (
                                    <div className={styles.ghostList}>
                                        {ghost.list.map((s, idx) => (
                                            <button
                                                key={s.aiReplySuggestionSeq ?? idx}
                                                type="button"
                                                className={styles.ghostChip}
                                                onClick={() => handlePickSuggestion(s)}
                                            >
                                                <span className={styles.ghostTone}>{TONE_LABELS[s.tone] || '추천'}</span>
                                                <span className={styles.ghostText}>{s.text}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <p className={styles.ghostNotice}>
                                    AI 추천을 받으면 최근 대화 내용이 Google Gemini에 전송돼요. 고른 답장은 바로 전송되지 않고 입력창에 채워집니다.
                                </p>
                            </div>
                        )}

                        {/* AI 추천 질문 바 */}
                        {!ghost.open && (
                            <div className={styles.aiBar}>
                                <div className={styles.aiBarHeader}>
                                    <div className={styles.aiBarTitleGroup}>
                                        <svg className={styles.aiSparkleIcon} viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M12 2L14.2 9.2L21.5 11.5L14.2 13.8L12 21L9.8 13.8L2.5 11.5L9.8 9.2L12 2Z" />
                                        </svg>
                                        <span>AI 대화 추천</span>
                                        {canChat && (
                                            <button
                                                type="button"
                                                onClick={handleGhost}
                                                disabled={!aiAvailable || ghost.loading}
                                                className={styles.ghostTriggerBtn}
                                                title={aiAvailable ? '상대방 메시지 기반 고스트 AI 답장 추천' : 'AI 기능을 준비 중이에요'}
                                            >
                                                👻 고스트 답장 추천
                                            </button>
                                        )}
                                    </div>
                                    <span className={styles.aiBarHint}>클릭하면 입력창에 채워집니다</span>
                                </div>

                                <div className={styles.aiChipsScroll}>
                                    {DEFAULT_AI_SUGGESTIONS.map((q, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handlePickSuggestion(q)}
                                            className={styles.aiChip}
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 종료 안내 배너 (상대 퇴장/STOP/타임아웃 시 방 유지) 또는 메시지 입력 바 */}
                        {ending ? (
                            <div className={styles.endedBanner}>
                                <div className={styles.endedBannerText}>
                                    <strong>대화가 종료되었습니다</strong>
                                    <p>{END_REASON_TEXT[ending.endReason] || END_REASON_TEXT.PARTNER_LEFT}</p>
                                </div>
                                <div className={styles.endedBannerActions}>
                                    <button
                                        type="button"
                                        onClick={() => !reported && setReportModalOpen(true)}
                                        disabled={reported}
                                        className={styles.endedReportBtn}
                                    >
                                        {reported ? '✓ 신고 완료' : '🚨 상대방 신고'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => navi('/', { replace: true })}
                                        className={styles.endedExitBtn}
                                    >
                                        홈으로 나가기
                                    </button>
                                </div>
                            </div>
                        ) : (
                        <form onSubmit={handleSend} className={styles.chatForm}>
                            {chosen && (
                                <div className={styles.chosenBadge}>
                                    <span className={styles.chosenTone}>
                                        👻 {TONE_LABELS[chosen.tone] || 'AI 추천'} 적용됨
                                    </span>
                                    <span className={styles.chosenText}>{chosen.text}</span>
                                    <button
                                        type="button"
                                        className={styles.chosenCancel}
                                        onClick={() => setChosen(null)}
                                        title="AI 추천 연결 취소"
                                    >
                                        ✕
                                    </button>
                                </div>
                            )}
                            <div className={styles.inputWrap}>
                                <input
                                    className={styles.chatInput}
                                    value={input}
                                    onChange={(e) => {
                                        setInput(e.target.value);
                                        if (!e.target.value.trim()) setChosen(null);
                                    }}
                                    placeholder={canChat ? '메시지를 입력하세요...' : '대화 시간이 종료되었습니다'}
                                    disabled={!canChat}
                                    maxLength={500}
                                    autoFocus
                                />
                                <button
                                    type="submit"
                                    disabled={!canChat || busy || !input.trim()}
                                    className={styles.sendBtn}
                                    aria-label="메시지 전송"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <line x1="22" y1="2" x2="11" y2="13" strokeLinecap="round" strokeLinejoin="round" />
                                        <polygon points="22 2 15 22 11 13 2 9 22 2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </button>
                            </div>
                        </form>
                        )}
                    </main>
                </div>
            </div>

            {/* ========================================================= */}
            {/* 3. Go / Stop 선택 모달 (대화 만료 시 표시)                  */}
            {/* ========================================================= */}
            {decisionModalOpen && (
                <div className={styles.modalOverlay} role="dialog" aria-modal="true">
                    <div className={styles.decisionModalCard}>

                        {/* 상태 A: Go / Stop 선택 */}
                        {decisionStep === 'choose' && (
                            <div>
                                <div className={styles.modalTimeIconWrap}>
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                        <circle cx="12" cy="12" r="9" />
                                        <polyline points="12 7 12 12 15.5 14" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </div>

                                <div style={{ textAlign: 'center' }}>
                                    <span className={styles.modalTimeBadge}>
                                        TIME OVER · {Math.max(0, Math.ceil(voteLeft))}초 남음
                                    </span>
                                    <h3 className={styles.modalTitle}>
                                        {room?.timeLimitMin || 10}분의 블라인드 대화가 끝났습니다
                                    </h3>
                                    <p className={styles.modalDesc}>
                                        상대방의 프로필을 확인하고 대화를 이어갈까요?<br />
                                        두 분 모두 <b style={{ color: 'var(--ink)' }}>GO</b>를 선택하면 프로필이 공개됩니다.
                                    </p>
                                </div>

                                <div className={styles.modalButtons}>
                                    <button
                                        type="button"
                                        onClick={() => handleVote('GO')}
                                        disabled={busy}
                                        className={styles.btnGo}
                                    >
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span className={styles.goDot}></span>
                                            <span>GO · 프로필 공개하기</span>
                                        </span>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M5 12h14M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleVote('STOP')}
                                        disabled={busy}
                                        className={styles.btnStop}
                                    >
                                        STOP · 여기서 마무리
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 상태 B: 대기 중 */}
                        {decisionStep === 'waiting' && (
                            <div className={styles.waitingWrap}>
                                <div className={styles.spinner}></div>
                                <h3 className={styles.modalTitle} style={{ marginTop: 20 }}>
                                    상대방의 선택을 기다리는 중...
                                </h3>
                                <p className={styles.modalDesc} style={{ fontSize: 13 }}>
                                    잠시만 기다려 주세요. 결과가 곧 도착합니다.
                                </p>
                            </div>
                        )}

                        {/* 상태 C: 매칭 성공 (프로필 공개 및 이 방에서 대화 계속) */}
                        {decisionStep === 'matched' && (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 9999, border: '1px solid rgba(217, 146, 30, 0.3)', background: 'var(--amberTint)', padding: '4px 12px', fontSize: 12, fontWeight: 700, color: 'var(--amberGold)' }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M12 2L14.2 9.2L21.5 11.5L14.2 13.8L12 21L9.8 13.8L2.5 11.5L9.8 9.2L12 2Z" />
                                    </svg>
                                    <span>매칭 성공</span>
                                </div>

                                <h3 className={styles.modalTitle} style={{ marginTop: 12 }}>
                                    프로필이 공개되었습니다
                                </h3>
                                <p className={styles.modalDesc} style={{ fontSize: 13 }}>
                                    두 분 모두 대화를 이어가길 원했어요.
                                </p>

                                <div className={styles.matchedSummaryCard}>
                                    <div className={styles.matchedProfileRow}>
                                        <div
                                            className={`${styles.matchedInitialAvatar} ${room?.partnerSeq ? styles.clickableAvatar : ''}`}
                                            onClick={openPartnerProfile}
                                            title={room?.partnerSeq ? '상대 프로필 보기' : undefined}
                                        >
                                            {partnerPhotoUrl ? (
                                                <img
                                                    src={partnerPhotoUrl}
                                                    alt={partnerName}
                                                    className={styles.matchedAvatarImg}
                                                />
                                            ) : (
                                                partnerInitial
                                            )}
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>
                                                    {partnerName}
                                                </span>
                                                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                                                    {partnerAge}
                                                </span>
                                            </div>
                                            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--subtle)' }}>
                                                "{partnerIntro}"
                                            </p>
                                        </div>
                                    </div>
                                    <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6, borderTop: '1px solid var(--hairline)', paddingTop: 12 }}>
                                        {room?.partnerHobby ? (
                                            <span className={styles.mysteryChip} style={{ background: '#fff' }}>#{room.partnerHobby}</span>
                                        ) : (
                                            <>
                                                <span className={styles.mysteryChip} style={{ background: '#fff' }}>#저녁산책</span>
                                                <span className={styles.mysteryChip} style={{ background: '#fff' }}>#커피취향</span>
                                                <span className={styles.mysteryChip} style={{ background: '#fff' }}>#영화감상</span>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    <button
                                        type="button"
                                        onClick={handleContinueMatchedChat}
                                        className={styles.btnContinueChat}
                                    >
                                        프로필 공개 상태로 대화 계속하기
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 상태 D: STOP 마무리 */}
                        {decisionStep === 'stopped' && (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ margin: '0 auto', display: 'flex', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16, border: '1px solid var(--hairline)', background: 'var(--cream)', color: 'var(--muted)' }}>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                        <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </div>
                                <h3 className={styles.modalTitle} style={{ marginTop: 16 }}>
                                    대화를 마무리했습니다
                                </h3>
                                <p className={styles.modalDesc} style={{ marginTop: 8 }}>
                                    서로의 프로필은 공개되지 않았습니다.<br />
                                    다음 실루엣과의 새로운 만남을 응원할게요.
                                </p>
                                <div style={{ marginTop: 24 }}>
                                    <button
                                        type="button"
                                        onClick={() => navi('/', { replace: true })}
                                        className={styles.btnContinueChat}
                                    >
                                        홈으로 돌아가기
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ========================================================= */}
            {/* 4. 대화 나가기 확인 모달                                   */}
            {/* ========================================================= */}
            {leaveModalOpen && (
                <div className={styles.modalOverlay} role="dialog" aria-modal="true">
                    <div className={styles.leaveModalCard}>
                        <h3 className={styles.leaveModalTitle}>블라인드 채팅방을 나갈까요?</h3>
                        <p className={styles.leaveModalDesc}>
                            지금 나가시면 진행 중인 대화가 종료되며,<br />
                            다시 이 방으로 돌아올 수 없습니다.
                        </p>
                        <div className={styles.leaveModalBtnRow}>
                            <button
                                type="button"
                                onClick={() => setLeaveModalOpen(false)}
                                className={styles.btnCancelLeave}
                            >
                                취소
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmLeave}
                                className={styles.btnConfirmLeave}
                            >
                                나가기
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* 5. 상대방 프로필 팝업 (서로 수락 후 프로필 사진 클릭 시) */}
            {showPartnerProfile && room?.partnerSeq && (
                <MemberProfileModal
                    memberSeq={room.partnerSeq}
                    onClose={() => setShowPartnerProfile(false)}
                />
            )}

            {/* 6. 블라인드 채팅 익명 신고 모달 */}
            {reportModalOpen && (
                <div className={styles.modalOverlay} role="dialog" aria-modal="true">
                    <div className={styles.reportModalCard}>
                        <h3 className={styles.leaveModalTitle}>🚨 상대방 신고하기</h3>
                        <p className={styles.leaveModalDesc}>
                            익명성은 그대로 유지되며, 상대방이 보낸 최근 대화 내역(필터링 전 원문 포함)이
                            관리자 검토용 증거로 안전하게 보존됩니다.
                        </p>
                        <div className={styles.reportReasonList}>
                            {REPORT_REASONS.map((item) => (
                                <label key={item.value} className={styles.reportReasonItem}>
                                    <input
                                        type="radio"
                                        name="blind-report-reason"
                                        value={item.value}
                                        checked={reportReason === item.value}
                                        onChange={() => {
                                            setReportReason(item.value);
                                            setReportError('');
                                        }}
                                    />
                                    <span>{item.label}</span>
                                </label>
                            ))}
                        </div>
                        <textarea
                            className={styles.reportTextarea}
                            rows={3}
                            maxLength={300}
                            placeholder={reportReason === 'ETC' ? '상세 사유를 입력해 주세요 (필수)' : '상세 사유를 입력해 주세요 (선택)'}
                            value={reportDetail}
                            onChange={(e) => setReportDetail(e.target.value)}
                        />
                        {reportError && <p className={styles.reportErrorText}>{reportError}</p>}
                        <div className={styles.leaveModalBtnRow}>
                            <button
                                type="button"
                                disabled={reportSending}
                                onClick={() => {
                                    setReportModalOpen(false);
                                    setReportError('');
                                }}
                                className={styles.btnCancelLeave}
                            >
                                취소
                            </button>
                            <button
                                type="button"
                                disabled={reportSending}
                                onClick={handleSubmitReport}
                                className={styles.btnConfirmLeave}
                            >
                                {reportSending ? '접수 중...' : '신고 접수'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BlindChatting;
