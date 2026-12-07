
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import styles from './home.module.css';
import {
  getIdealTicket,
  getNearbyMembers
} from '../../api/matching';
import { getLiveList } from '../../api/live';
import { getMyProfile } from '../../api/profile';
import Client from '../../api/client';
import MemberProfileModal from '../memberProfileModal/memberProfileModal';
import MainNav from '../../components/MainNav/MainNav';
import FriendChatBody from '../../components/FriendChat/FriendChatBody';
import Chatting from '../chatting/chatting';
import useFriendChat from '../../components/FriendChat/useFriendChat';
import useMatchQueue from '../../components/MatchQueue/useMatchQueue';
import toast from '../../utils/toast';

// 히어로 인기 프로필 목데이터 (예시 표시용)
const HERO_PROFILES = [
  {
    id: 1,
    name: '서연, 26세',
    badge: '인기 1위 · 서울 성수',
    job: '전시회 큐레이터 · INFP',
    img: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=85'
  },
  {
    id: 2,
    name: '민준, 28세',
    badge: '인기 2위',
    job: '건축 디자이너 · INFJ',
    img: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=85'
  },
  {
    id: 3,
    name: '지아, 25세',
    badge: '인기 3위',
    job: '플로리스트 · ENFP',
    img: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=85'
  }
];



// 좌우 방향키로 원하는 방향 이동 + 무한 자동 흐름을 지원하는 마퀴 컨테이너
function MarqueeSlider({ paused = false, children }) {
  const trackRef = useRef(null);
  const posRef = useRef(0);
  const glideRef = useRef(0);
  const dirRef = useRef(-1); // -1: 왼쪽 흐름(기본), 1: 오른쪽 흐름
  const hoverRef = useRef(false);

  useEffect(() => {
    let rafId;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const track = trackRef.current;
      if (track && track.firstElementChild) {
        const groupWidth = track.firstElementChild.offsetWidth;
        if (groupWidth > 0) {
          // 방향키 클릭 시 부드러운 카드 이동
          if (Math.abs(glideRef.current) > 0.4) {
            const step = glideRef.current * Math.min(1, dt * 10);
            posRef.current += step;
            glideRef.current -= step;
          } else {
            glideRef.current = 0;
          }

          // 마우스 호버나 모달 오픈 상태가 아닐 때 원하는 방향으로 자동 이동
          if (!paused && !hoverRef.current) {
            posRef.current += dirRef.current * 48 * dt;
          }

          // 무한 루프 래핑 (-groupWidth ~ 0 구간 유지)
          while (posRef.current <= -groupWidth) posRef.current += groupWidth;
          while (posRef.current > 0) posRef.current -= groupWidth;

          track.style.transform = `translate3d(${posRef.current}px, 0, 0)`;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  // 왼쪽(<) 클릭: 왼쪽 카드를 끌어오고 이동 방향 전환
  const handlePrev = () => {
    dirRef.current = 1;
    glideRef.current += 290;
  };

  // 오른쪽(>) 클릭: 오른쪽 카드를 끌어오고 이동 방향 전환
  const handleNext = () => {
    dirRef.current = -1;
    glideRef.current -= 290;
  };

  return (
    <div
      className={styles.marqueeContainer}
      onMouseEnter={() => { hoverRef.current = true; }}
      onMouseLeave={() => { hoverRef.current = false; }}
    >
      <button
        type="button"
        className={`${styles.marqueeArrowBtn} ${styles.marqueeArrowLeft}`}
        onClick={handlePrev}
        aria-label="이전으로 이동"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={styles.marqueeArrowSvg}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>

      <div className={styles.marqueeWrap}>
        <div ref={trackRef} className={styles.marqueeTrack}>
          {children}
        </div>
      </div>

      <button
        type="button"
        className={`${styles.marqueeArrowBtn} ${styles.marqueeArrowRight}`}
        onClick={handleNext}
        aria-label="다음으로 이동"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`${styles.marqueeArrowSvg} ${styles.marqueeArrowSvgRight}`}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>
    </div>
  );
}

// 매칭 버튼 (9조각 글자 흐름 + 3D 팝 입체 강조 + 막대 애니메이션)
function MatchLoaderButton({ label, variant, onClick }) {
  const measureRef = useRef(null);
  const [wordEm, setWordEm] = useState(5);

  const parts = label.split(' ');
  const keyword = parts[0]; // "BLIND" or "IDEAL"
  const rest = parts.slice(1).join(' '); // "MATCHING"

  // 문구 길이(em)를 재서 조각 위치 계산에 사용
  useLayoutEffect(() => {
    const measure = () => {
      const el = measureRef.current;
      if (!el) return;
      const fontSize = parseFloat(getComputedStyle(el).fontSize);
      if (fontSize) setWordEm(el.offsetWidth / fontSize);
    };

    measure();
    document.fonts?.ready.then(measure); // 웹폰트 로드 후 한 번 더 측정
  }, [label]);

  return (
    <button
      type="button"
      className={`${styles.mlBtn} ${variant === 'blind' ? styles.mlBlind : styles.mlIdeal}`}
      onClick={onClick}
      aria-label={label}
    >
      <div className={styles.mlLoader} style={{ '--w': `${wordEm}em` }} aria-hidden="true">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className={styles.mlText}>
            <span ref={i === 4 ? measureRef : undefined} className={styles.mlSpan}>
              <span className={styles.mlKeyword}>
                {keyword.split('').map((char, cIdx) => (
                  <span
                    key={cIdx}
                    className={styles.mlChar}
                    style={{
                      '--char-idx': cIdx,
                      '--char-rev': keyword.length - 1 - cIdx,
                    }}
                  >
                    {char}
                  </span>
                ))}
              </span>
              <span className={styles.mlRest}>&nbsp;{rest}</span>
            </span>
          </div>
        ))}
        <div className={styles.mlLine} />
      </div>
    </button>
  );
}





// 홈 화면
// 이 개수 이상일 때만 라이브 방송 목록을 흐르게(마퀴) 표시, 적으면 반복 없이 고정 표시
const LIVE_MARQUEE_MIN = 5;

// 이상형 매칭에서 비어 있으면 불리한 내 프로필 항목
// 상대가 이 항목에 조건을 걸었으면 '조건에 안 맞음'으로 계산됨 (체형은 비어 있으면 점수에서 빠져서 제외)
const getEmptyMatchingItems = (basic, profile) => {
  const isEmpty = (value) => value === null || value === undefined || String(value).trim() === '';
  const items = [];

  if (isEmpty(profile?.height)) items.push('키');
  if (isEmpty(profile?.mbti)) items.push('MBTI');
  if (isEmpty(profile?.smoking)) items.push('흡연');
  if (isEmpty(profile?.drinking)) items.push('음주');
  // 병역은 남성만 입력 (여성 회원의 이상형 조건으로 쓰임)
  if (basic?.gender === 'MALE' && isEmpty(profile?.militaryStatus)) items.push('병역');

  return items;
};

function Home() {
  const { token } = useAuthStore();
  const navi = useNavigate();

  // 전역 매칭 대기열 상태 (페이지 이동 시에도 유지)
  const {
    isBlindMatching,
    isIdealMatching,
    waitingBlindUsers,
    waitingIdealUsers,
    startBlindMatch,
    cancelBlindMatch,
    startIdealMatchQueue,
    cancelIdealMatchQueue
  } = useMatchQueue();

  // 이상형 매칭 잔여 매칭권 { dailyLimit, dailyUsed, dailyRemaining, paidTickets }
  const [idealTicket, setIdealTicket] = useState(null);
  const loadIdealTicket = useCallback(() => {
    getIdealTicket()
      .then(({ data }) => setIdealTicket(data))
      .catch(() => setIdealTicket(null));
  }, []);

  // 주소지 기반 추천 목록
  const [locationProfiles, setLocationProfiles] = useState([]);
  const [myRegion, setMyRegion] = useState(null);
  const [isLocationLoading, setIsLocationLoading] = useState(true);

  // 내 주변 회원 온보딩 프로필 이미지 URL (Client blob -> URL.createObjectURL)
  const [nearbyImageUrls, setNearbyImageUrls] = useState({});

  // 히어로 목업 이미지 로드 실패 상태 (CSS placeholder 대체)
  const [heroImageErrors, setHeroImageErrors] = useState({});

  // 비친구 간단 프로필 미리보기 모달
  const [previewProfile, setPreviewProfile] = useState(null);

  // 실시간 라이브 방송 목록
  const [liveRooms, setLiveRooms] = useState([]);
  const [isLiveLoading, setIsLiveLoading] = useState(true);

  // 친구 목록 · 채팅방 · 친구 프로필 이미지 (레이아웃의 FriendChatProvider에서 공유)
  const { friendList, myRoomList, friendImageUrls, refreshRooms } = useFriendChat();
  const [profileTargetSeq, setProfileTargetSeq] = useState(null); // 프로필 팝업으로 볼 회원 번호
  const [sidebarChatRoomId, setSidebarChatRoomId] = useState(null);

  // 일일 매칭 제한 및 이용권 확인 모달 상태
  const [matchLimitModal, setMatchLimitModal] = useState({
    isOpen: false,
    type: null, // 'USE_TICKET' | 'NO_TICKET'
    target: null, // 'BLIND' | 'IDEAL'
    dailyMatchLimit: 3,
    todayMatchCount: 0,
    ticketBalance: 0
  });

  // 이상형 매칭 전 빈 프로필 항목 안내 모달 (items: 비어 있는 항목 이름)
  const [emptyProfileModal, setEmptyProfileModal] = useState({ isOpen: false, items: [] });

  // 긴급 점검 공지 모달 상태
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [dontShowMaintenanceToday, setDontShowMaintenanceToday] = useState(false);

  // 로그인 및 첫 접속 시 긴급 점검 모드(matchingEnabled === false) 여부 확인 후 공지 모달 팝업
  useEffect(() => {
    if (!token) return;
    const dismissed = sessionStorage.getItem('silhouette_maint_dismissed');
    if (dismissed === 'true') return;

    Client.get('/api/blind/match/status')
      .then((res) => {
        if (res.data && res.data.matchingEnabled === false) {
          setShowMaintenanceModal(true);
        }
      })
      .catch(() => {
        // 비회원이거나 네트워크 일시 오류 시 무시
      });
  }, [token]);

  const handleCloseMaintenanceModal = () => {
    if (dontShowMaintenanceToday) {
      sessionStorage.setItem('silhouette_maint_dismissed', 'true');
    }
    setShowMaintenanceModal(false);
  };

  // 프로필 모달이 열려있거나 프로필을 보고 있을 때 마퀴 자동 롤링 정지
  const isMarqueeStopped = Boolean(previewProfile || profileTargetSeq);

  // 프로필 클릭 시 상세/미리보기 모달 열기 (마퀴 정지 트리거)
  const handleOpenProfile = useCallback((item, isFriend, seq) => {
    if (isFriend) {
      setProfileTargetSeq(seq);
    } else {
      setPreviewProfile(item);
    }
  }, []);

  // 친구 번호 Set (내 주변 매칭에서 친구 여부 판별)
  const friendSeqSet = useMemo(() => {
    return new Set(friendList.map((f) => Number(f.member_seq ?? f.memberSeq)));
  }, [friendList]);

  useEffect(() => {
    if (!token) navi('/login');
  }, [token, navi]);

  // 내 주변 회원 온보딩 프로필 이미지 로드
  useEffect(() => {
    let cancelled = false;
    const objectUrls = [];

    const loadNearbyImages = async () => {
      if (!token || !locationProfiles.length) {
        if (!cancelled) setNearbyImageUrls({});
        return;
      }

      const imageEntries = await Promise.all(
        locationProfiles.map(async (item) => {
          const seq = Number(item.memberSeq ?? item.member_seq);
          let imagePath = item.profileImage || item.profile_image || item.imageUrl || item.image_url;

          // 친구 목록에서 사진 경로 추가 확인
          const friend = friendList.find((f) => Number(f.member_seq ?? f.memberSeq) === seq);
          if (!imagePath && friend) {
            imagePath = friend.profile_image || friend.profileImage;
          }

          // 사진이 없으면(심사 통과 사진 없음) 기본 이미지로 표시
          // ※ 회원 프로필 API로 다시 찾지 않음: 심사 전·반려 사진이 섞여 나올 수 있음

          if (!imagePath) {
            return [seq, null];
          }

          if (/^https?:\/\//i.test(imagePath)) {
            return [seq, imagePath];
          }

          try {
            const response = await Client.get(imagePath, {
              responseType: 'blob',
              headers: {
                Authorization: `Bearer ${token}`
              }
            });

            const imageUrl = URL.createObjectURL(response.data);
            objectUrls.push(imageUrl);

            return [seq, imageUrl];
          } catch (error) {
            console.error(`${item.nickname} 프로필 이미지 로드 실패:`, error);
            return [seq, null];
          }
        })
      );

      if (!cancelled) {
        setNearbyImageUrls(Object.fromEntries(imageEntries));
      }
    };

    loadNearbyImages();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [locationProfiles, friendList, token]);

  // 실시간 라이브 방송 목록 불러오기
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    // isLiveLoading은 처음부터 true라 여기서 다시 켜지 않음
    getLiveList()
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const sorted = [...list].sort(
          (a, b) => (Number(b.viewerCount) || 0) - (Number(a.viewerCount) || 0)
        );
        setLiveRooms(sorted);
      })
      .catch((err) => {
        console.error('라이브 목록 조회 실패:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLiveLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  // 메인 화면 진입 시 잔여 매칭권 조회 및 전역 이벤트 연동
  useEffect(() => {
    if (!token) return undefined;
    loadIdealTicket();

    const handleTicketRefresh = () => loadIdealTicket();
    const handleBlindNoTicket = () => {
      setMatchLimitModal({
        isOpen: true,
        type: 'NO_TICKET',
        target: 'BLIND',
        ticketBalance: 0
      });
    };

    window.addEventListener('silhouette-ticket-updated', handleTicketRefresh);
    window.addEventListener('silhouette-blind-no-ticket', handleBlindNoTicket);
    return () => {
      window.removeEventListener('silhouette-ticket-updated', handleTicketRefresh);
      window.removeEventListener('silhouette-blind-no-ticket', handleBlindNoTicket);
    };
  }, [token, loadIdealTicket]);

  // 이상형 매칭 실제 신청 로직 (전역 MatchQueueProvider 위임)
  const executeIdealMatch = () => {
    startIdealMatchQueue();
  };

  // 블라인드 매칭 실제 신청 로직 (전역 MatchQueueProvider 위임)
  const executeBlindMatch = () => {
    startBlindMatch();
  };

  // 블라인드 매칭 시작 (서버 상태 확인 & 점검/이용권 체크 후 신청, 이용권은 매칭 성사 시 서버에서 차감)
  const handleBlindStart = async () => {
    if (!token) {
      toast.warning('로그인이 필요한 서비스입니다.');
      navi('/login');
      return;
    }

    if (isIdealMatching) {
      toast.warning('이미 이상형 매칭 대기열에 참가 중입니다. 먼저 매칭을 취소해 주세요.');
      return;
    }
    if (isBlindMatching) return;

    try {
      const res = await Client.get('/api/blind/match/status');
      const { dailyMatchLimit, todayMatchCount, ticketBalance, hasTicket, canMatchFree, matchingEnabled } = res.data;

      // 블라인드 매칭 시스템 긴급 점검 상태 체크
      if (matchingEnabled === false) {
        toast.error('현재 블라인드 매칭 시스템 긴급 점검 중입니다.\n잠시 후 다시 시도해 주세요.');
        return;
      }

      // 무료 매칭이 남아있거나 보유 이용권이 있는 경우에만 매칭 시작
      if (canMatchFree || (hasTicket && ticketBalance > 0)) {
        if (!canMatchFree) {
          toast.info('오늘 무료 매칭 횟수가 소진되어, 매칭 성사 시 보유 이용권 1장이 차감됩니다.');
        }
        executeBlindMatch();
      } else {
        // 무료 및 이용권 없음 -> 이용권 구매 모달 안내
        setMatchLimitModal({
          isOpen: true,
          type: 'NO_TICKET',
          target: 'BLIND',
          dailyMatchLimit,
          todayMatchCount,
          ticketBalance: 0
        });
      }
    } catch (err) {
      toast.error('블라인드 매칭 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  // 이용권 확인 모달 취소/닫기 시
  const handleCloseMatchLimitModal = () => {
    if (matchLimitModal.type === 'NO_TICKET') {
      toast.info('이용권이 없으면 매칭을 이용할 수 없습니다.');
    }
    setMatchLimitModal((prev) => ({ ...prev, isOpen: false }));
  };

  // 이용권 결제 페이지로 이동
  const handleGoToTicketPage = () => {
    setMatchLimitModal((prev) => ({ ...prev, isOpen: false }));
    navi('/ticket');
  };

  // 이상형 매칭 신청 버튼 클릭 (#98: 매칭 성사 시 서버에서 자동 차감)
  const handleIdealStart = async () => {
    if (!token) {
      toast.warning('로그인이 필요한 서비스입니다.');
      navi('/login');
      return;
    }

    if (isBlindMatching) {
      toast.warning('이미 블라인드 매칭 대기열에 참가 중입니다. 먼저 매칭을 취소해 주세요.');
      return;
    }
    if (isIdealMatching) return;

    // 비어 있는 프로필 항목이 있으면 매칭 점수가 낮아질 수 있어서 먼저 안내
    try {
      const { data } = await getMyProfile();
      const emptyItems = getEmptyMatchingItems(data?.basic, data?.profile);

      if (emptyItems.length > 0) {
        setEmptyProfileModal({ isOpen: true, items: emptyItems });
        return;
      }
    } catch {
      // 프로필 조회 실패(온보딩 전 등)는 매칭 신청 시 서버가 안내
    }

    executeIdealMatch();
  };

  // 빈 프로필 안내 모달: 그대로 매칭 시작
  const handleConfirmEmptyProfile = () => {
    setEmptyProfileModal({ isOpen: false, items: [] });
    executeIdealMatch();
  };

  // 빈 프로필 안내 모달: 닫기
  const handleCloseEmptyProfile = () => {
    setEmptyProfileModal({ isOpen: false, items: [] });
  };

  // 빈 프로필 안내 모달: 마이페이지에서 입력하기
  const handleGoToMyPage = () => {
    setEmptyProfileModal({ isOpen: false, items: [] });
    navi('/mypage');
  };

  // 이상형 매칭 대기 취소 (전역 MatchQueueProvider 위임)
  const handleIdealCancel = () => {
    cancelIdealMatchQueue();
  };

  // 블라인드 매칭 신청 버튼 클릭
  const handleBlindMatching = () => {
    handleBlindStart();
  };

  // 블라인드 매칭 취소 (전역 MatchQueueProvider 위임)
  const handleCancelBlindMatching = () => {
    cancelBlindMatch();
  };

  // 내 주변 추천 불러오기
  const fetchNearby = useCallback(async () => {
    try {
      const { data } = await getNearbyMembers();

      return {
        region: data.myRegion,
        members: data.members ?? []
      };
    } catch (error) {
      console.error('내 주변 추천 조회 실패:', error);

      return {
        region: null,
        members: []
      };
    }
  }, []);

  // 첫 화면 진입 시 주변 회원 조회
  useEffect(() => {
    if (!token) return;

    let ignore = false;

    fetchNearby().then(({ region, members }) => {
      if (ignore) return;

      setMyRegion(region);
      setLocationProfiles(members);
      setIsLocationLoading(false);
    });

    return () => {
      ignore = true;
    };
  }, [token, fetchNearby]);

  // 새로운 이웃 추천
  const handleShuffleLocation = async () => {
    setIsLocationLoading(true);

    const { region, members } = await fetchNearby();

    setMyRegion(region);
    setLocationProfiles(members);
    setIsLocationLoading(false);
  };

  // 주변 회원에게 친구 요청 보내기
  const handleSendFriendRequest = async (targetMemberSeq) => {
    try {
      await Client.post('/api/chat/friends/request', {
        friend_member_seq: targetMemberSeq
      });

      toast.success('친구 요청을 보냈습니다.');
    } catch (error) {
      toast.error(error.response?.data || '친구 요청을 보내지 못했습니다.');
    }
  };

  // 친구·채팅 sticky 카드: '왼쪽 구역 오른쪽 끝 ~ 브라우저 오른쪽 끝' 사이의 정확히 가운데로 이동
  const leftColRef = useRef(null);
  const sideColRef = useRef(null);
  const [sidebarShift, setSidebarShift] = useState(0);

  useEffect(() => {
    const updateShift = () => {
      const leftEl = leftColRef.current;
      const sideEl = sideColRef.current;
      if (!leftEl || !sideEl) return;

      const leftRight = leftEl.getBoundingClientRect().right;      // 왼쪽 구역 끝
      const sideRect = sideEl.getBoundingClientRect();              // 사이드바 원래 자리
      const viewportRight = document.documentElement.clientWidth;   // 브라우저 오른쪽 끝 (스크롤바 제외)
      const cardWidth = sideRect.width;

      // 원하는 카드 왼쪽 위치 = 두 경계의 중앙 - 카드 절반
      let targetLeft = (leftRight + viewportRight) / 2 - cardWidth / 2;
      // 화면 밖으로 나가지 않도록 보정
      targetLeft = Math.min(targetLeft, viewportRight - cardWidth - 8);
      targetLeft = Math.max(targetLeft, sideRect.left);

      setSidebarShift(Math.round(targetLeft - sideRect.left));
    };

    updateShift();
    window.addEventListener('resize', updateShift);
    return () => window.removeEventListener('resize', updateShift);
  }, []);

  // 가로 스크롤 끊김 방지를 위한 리스트 확장 (최소 8개 이상 보장)
  const marqueeLocationList = useMemo(() => {
    if (locationProfiles.length === 0) return [];
    let repeated = [...locationProfiles];
    while (repeated.length < 8) {
      repeated = [...repeated, ...locationProfiles];
    }
    return repeated;
  }, [locationProfiles]);

  // 방송이 적으면(LIVE_MARQUEE_MIN개 미만) 같은 방송을 반복하지 않고 한 번씩만 고정 표시
  const isLiveMarquee = liveRooms.length >= LIVE_MARQUEE_MIN;

  // 방송 카드 한 장 (흐르는 목록·고정 목록 공통)
  const renderLiveCard = (room, key) => (
    <article
      key={key}
      className={`${styles.flowCard} ${styles.liveCard}`}
      onClick={() => navi('/live')}
    >
      <div className={styles.liveThumbnailBox}>
        {room.thumbnailUrl ? (
          <img src={room.thumbnailUrl} alt={room.title} className={styles.liveThumbnail} />
        ) : (
          <div className={styles.liveThumbnailFallback}>
            <svg viewBox="0 0 24 24" fill="currentColor" className={styles.liveCameraSvg}>
              <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z" />
            </svg>
            <span>LIVE</span>
          </div>
        )}
        <div className={styles.liveOverlayShade} />

        <div className={styles.liveBadgeRow}>
          <span className={styles.liveBadge}>LIVE</span>
          <span className={styles.viewerBadge}>
            👁 {(room.viewerCount || 0).toLocaleString()}명
          </span>
        </div>

        {room.category && (
          <span className={styles.liveCategoryBadge}>{room.category}</span>
        )}
      </div>

      <div className={styles.liveInfoBox}>
        <h3 className={styles.liveTitle}>{room.title}</h3>
        <p className={styles.liveHostNick}>{room.hostNickname}</p>
      </div>
    </article>
  );

  return (
    <div className={styles.page}>
      {/* 1. 히어로: 몽글몽글 구름 느낌의 Silhouette 워드마크 (프로필 카드 제거) */}
      <section className={styles.hero}>
        <div className={styles.heroStage}>
          <div className={styles.wordmarkWrap}>
            <h1 className={styles.heroWordmark}>Silhouette</h1>
          </div>
        </div>
      </section>

      {/* 상단 메뉴 */}
      <div className={styles.topNav}>
        <MainNav />
      </div>

      {/* 메인 콘텐츠 영역: 매칭 버튼 + 내 주변 매칭 + 라이브 방송 */}
      <div className={styles.mainColumns}>
        <main className={styles.leftMainCol} ref={leftColRef}>
          {/* 2. 매칭 버튼 (블라인드 / 이상형) */}
          <section className={styles.matchingSection}>
            <div className={styles.matchingGrid}>
              <MatchLoaderButton label="BLIND MATCHING" variant="blind" onClick={handleBlindMatching} />
              <MatchLoaderButton label="IDEAL MATCHING" variant="ideal" onClick={handleIdealStart} />
            </div>

            {/* 이상형 매칭 잔여 매칭권 (하루 무료 + 구매 매칭권) */}
            {idealTicket && (
              <div className={styles.ticketBar}>
                <span className={styles.ticketBarTitle}>💗 이상형 매칭권</span>
                <span className={styles.ticketChip}>
                  오늘 무료 <strong>{idealTicket.dailyRemaining}</strong> / {idealTicket.dailyLimit}회
                </span>
                <span className={styles.ticketChip}>
                  구매 매칭권 <strong>{idealTicket.paidTickets}</strong>장
                </span>
                <span className={styles.ticketHint}>매칭이 성사될 때 무료 횟수부터 차감돼요 · 매일 0시 초기화</span>
                <button type="button" className={styles.ticketBuyBtn} onClick={() => navi('/ticket')}>
                  매칭권 구매
                </button>
              </div>
            )}
          </section>

          {/* 3. 내 주변 가까운 매칭 (물 흐르듯 연속 롤링 마퀴) */}
          <section className={styles.flowSection}>
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>NEARBY DISCOVERY</span>
                <h2 className={styles.sectionTitle}>내 주변 가까운 매칭</h2>
                <p className={styles.sectionSub}>
                  {myRegion
                    ? `회원님의 거주지(${myRegion}) 기준 같은 동네 우선 추천`
                    : '회원정보에 주소를 등록하면 가까운 이웃을 먼저 추천해드려요'}
                </p>
              </div>

              <button
                type="button"
                className={styles.shuffleBtn}
                onClick={handleShuffleLocation}
                disabled={isLocationLoading}
                title="다른 추천 프로필 보기"
              >
                {isLocationLoading ? '불러오는 중...' : '새로운 이웃 추천'}
              </button>
            </div>

            {!isLocationLoading && locationProfiles.length === 0 && (
              <p className={styles.locEmpty}>
                아직 추천할 회원이 없어요. 잠시 후 다시 확인해보세요!
              </p>
            )}

            {locationProfiles.length > 0 && (
              <MarqueeSlider paused={isMarqueeStopped}>
                  {/* 원본 리스트 */}
                  <div className={styles.marqueeGroup}>
                    {marqueeLocationList.map((item, idx) => {
                      const seq = Number(item.memberSeq ?? item.member_seq);
                      const photoUrl = nearbyImageUrls[seq] || friendImageUrls[seq] || item.profileImage || item.profile_image;
                      const isFriend = friendSeqSet.has(seq);

                      return (
                        <article
                          key={`loc-1-${seq}-${idx}`}
                          className={styles.flowCard}
                          onClick={() => handleOpenProfile(item, isFriend, seq)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className={styles.flowPhoto}>
                            {photoUrl ? (
                              <img
                                key={photoUrl}
                                src={photoUrl}
                                alt={item.nickname}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  if (e.currentTarget.nextElementSibling) {
                                    e.currentTarget.nextElementSibling.style.display = 'flex';
                                  }
                                }}
                              />
                            ) : null}

                            <div
                              className={styles.flowPhotoFallback}
                              style={{ display: photoUrl ? 'none' : 'flex' }}
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor" className={styles.flowFallbackSvg}>
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                              </svg>
                              <span className={styles.flowFallbackInitial}>
                                {(item.nickname || '?').slice(0, 1)}
                              </span>
                            </div>

                            <div className={styles.flowShade} />

                            <div className={styles.flowBadges}>
                              {/* 다른 지역(3) 회원은 근처가 아니므로 태그 없이 표시 */}
                              {(item.nearRank === 1 || item.nearRank === 2) && (
                                <span className={styles.flowBadgeHoney}>
                                  {item.nearRank === 1 ? '같은 동네' : '같은 지역'}
                                </span>
                              )}
                              {item.mbti && <span className={styles.flowBadgeDark}>{item.mbti}</span>}
                            </div>

                            <div className={styles.flowName}>
                              <h3>
                                {item.nickname}, <span>{item.age}세</span>
                              </h3>
                              <p>{item.region || '지역 미입력'}</p>
                            </div>
                          </div>

                          <div className={styles.flowBody}>
                            <p className={styles.flowIntro}>
                              {item.introduction || '아직 자기소개를 작성하지 않았어요.'}
                            </p>

                            <div className={styles.flowBtnRow}>
                              {isFriend ? (
                                <button
                                  type="button"
                                  className={styles.flowPrimaryBtn}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenProfile(item, isFriend, seq);
                                  }}
                                >
                                  프로필 보기
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className={styles.flowPrimaryBtn}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSendFriendRequest(seq);
                                    }}
                                  >
                                    친구 요청
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.flowSecondaryBtn}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenProfile(item, isFriend, seq);
                                    }}
                                  >
                                    프로필 보기
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* 끊김 방지 복제본 리스트 */}
                  <div className={styles.marqueeGroup} aria-hidden="true">
                    {marqueeLocationList.map((item, idx) => {
                      const seq = Number(item.memberSeq ?? item.member_seq);
                      const photoUrl = nearbyImageUrls[seq] || friendImageUrls[seq] || item.profileImage || item.profile_image;
                      const isFriend = friendSeqSet.has(seq);

                      return (
                        <article
                          key={`loc-2-${seq}-${idx}`}
                          className={styles.flowCard}
                          onClick={() => handleOpenProfile(item, isFriend, seq)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className={styles.flowPhoto}>
                            {photoUrl ? (
                              <img
                                key={photoUrl}
                                src={photoUrl}
                                alt={item.nickname}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  if (e.currentTarget.nextElementSibling) {
                                    e.currentTarget.nextElementSibling.style.display = 'flex';
                                  }
                                }}
                              />
                            ) : null}

                            <div
                              className={styles.flowPhotoFallback}
                              style={{ display: photoUrl ? 'none' : 'flex' }}
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor" className={styles.flowFallbackSvg}>
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                              </svg>
                              <span className={styles.flowFallbackInitial}>
                                {(item.nickname || '?').slice(0, 1)}
                              </span>
                            </div>

                            <div className={styles.flowShade} />

                            <div className={styles.flowBadges}>
                              {/* 다른 지역(3) 회원은 근처가 아니므로 태그 없이 표시 */}
                              {(item.nearRank === 1 || item.nearRank === 2) && (
                                <span className={styles.flowBadgeHoney}>
                                  {item.nearRank === 1 ? '같은 동네' : '같은 지역'}
                                </span>
                              )}
                              {item.mbti && <span className={styles.flowBadgeDark}>{item.mbti}</span>}
                            </div>

                            <div className={styles.flowName}>
                              <h3>
                                {item.nickname}, <span>{item.age}세</span>
                              </h3>
                              <p>{item.region || '지역 미입력'}</p>
                            </div>
                          </div>

                          <div className={styles.flowBody}>
                            <p className={styles.flowIntro}>
                              {item.introduction || '아직 자기소개를 작성하지 않았어요.'}
                            </p>

                            <div className={styles.flowBtnRow}>
                              {isFriend ? (
                                <button
                                  type="button"
                                  className={styles.flowPrimaryBtn}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenProfile(item, isFriend, seq);
                                  }}
                                >
                                  프로필 보기
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className={styles.flowPrimaryBtn}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSendFriendRequest(seq);
                                    }}
                                  >
                                    친구 요청
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.flowSecondaryBtn}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenProfile(item, isFriend, seq);
                                    }}
                                  >
                                    프로필 보기
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
              </MarqueeSlider>
            )}
          </section>

          {/* 4. 실시간 라이브 방송 리스트 */}
          <section className={styles.flowSection}>
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>REAL-TIME LIVE</span>
                <h2 className={styles.sectionTitle}>지금 방송 중</h2>
                <p className={styles.sectionSub}>실시간으로 대화하고 함께 즐기는 라이브 방송</p>
              </div>

              <button
                type="button"
                className={styles.shuffleBtn}
                onClick={() => navi('/live')}
                title="라이브 로비 바로가기"
              >
                라이브 전체보기
              </button>
            </div>

            {!isLiveLoading && liveRooms.length === 0 && (
              <div className={styles.liveEmptyCard}>
                <span className={styles.liveEmptyIcon} role="img" aria-label="방송 안테나">
                  📡
                </span>
                <h3 className={styles.liveEmptyTitle}>지금 방송 중인 라이브가 없어요</h3>
                <p className={styles.liveEmptyDesc}>첫 번째 방송의 주인공이 되어보세요!</p>
                <button
                  type="button"
                  className={styles.liveEmptyBtn}
                  onClick={() => navi('/live')}
                >
                  라이브 보러가기
                </button>
              </div>
            )}

            {/* 방송이 적을 때: 반복 없이 한 번씩만 고정 표시 */}
            {liveRooms.length > 0 && !isLiveMarquee && (
              <div className={styles.liveStaticRow}>
                {liveRooms.map((room) => renderLiveCard(room, `live-${room.liveRoomSeq}`))}
              </div>
            )}

            {/* 방송이 많을 때: 흐르는 목록 (원본 + 끊김 방지 복제본) */}
            {isLiveMarquee && (
              <MarqueeSlider paused={isMarqueeStopped}>
                <div className={styles.marqueeGroup}>
                  {liveRooms.map((room) => renderLiveCard(room, `live-1-${room.liveRoomSeq}`))}
                </div>
                <div className={styles.marqueeGroup} aria-hidden="true">
                  {liveRooms.map((room) => renderLiveCard(room, `live-2-${room.liveRoomSeq}`))}
                </div>
              </MarqueeSlider>
            )}
          </section>
        </main>

        {/* 오른쪽 열: 친구 · 채팅 Sticky 사이드바 (PC 데스크톱) */}
        <aside className={styles.rightSidebarCol} ref={sideColRef}>
          <div
            className={styles.sidebarStickyCard}
            style={{ transform: `translateX(${sidebarShift}px)` }}
          >
            {!sidebarChatRoomId && (
              <div className={styles.sidebarStickyHeader}>
                <div className={styles.friendHeaderLeft}>
                  <div className={styles.friendHeaderAvatar}>💬</div>
                  <div>
                    <h4 className={styles.friendHeaderTitle}>친구 · 채팅</h4>
                    <span className={styles.friendHeaderStatus}>
                      친구 {friendList.length}명 · 채팅방 {myRoomList.length}개
                    </span>
                  </div>
                </div>
              </div>
            )}

            <FriendChatBody
              hidden={Boolean(sidebarChatRoomId)}
              onOpenProfile={setProfileTargetSeq}
              onOpenRoom={setSidebarChatRoomId}
            />

            {sidebarChatRoomId && (
              <Chatting
                key={`home-chat-${sidebarChatRoomId}`}
                embedded
                roomId={sidebarChatRoomId}
                onBack={async () => {
                  await refreshRooms();
                  setSidebarChatRoomId(null);
                }}
              />
            )}
          </div>
        </aside>
      </div>

      {/* 친구 · 채팅 플로팅 버튼과 AI 챗봇은 모든 페이지 공통이라 레이아웃(FloatingDock)에서 띄움 */}

      {/* 비친구용 간단 프로필 미리보기 모달 */}
      {previewProfile && (
        <div className={styles.modalOverlay} onClick={() => setPreviewProfile(null)}>
          <div className={styles.previewModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.previewModalHeader}>
              <h3 className={styles.previewModalTitle}>프로필 미리보기</h3>
              <button
                type="button"
                className={styles.previewCloseBtn}
                onClick={() => setPreviewProfile(null)}
              >
                ✕
              </button>
            </div>

            <div className={styles.previewPhotoBox}>
              {nearbyImageUrls[Number(previewProfile.memberSeq ?? previewProfile.member_seq)] ||
                friendImageUrls[Number(previewProfile.memberSeq ?? previewProfile.member_seq)] ||
                previewProfile.profileImage ? (
                <img
                  src={
                    nearbyImageUrls[Number(previewProfile.memberSeq ?? previewProfile.member_seq)] ||
                    friendImageUrls[Number(previewProfile.memberSeq ?? previewProfile.member_seq)] ||
                    previewProfile.profileImage
                  }
                  alt={previewProfile.nickname}
                  className={styles.previewPhotoImg}
                />
              ) : (
                <div className={styles.previewPhotoFallback}>
                  <svg viewBox="0 0 24 24" fill="currentColor" className={styles.previewSilhouetteSvg}>
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                  <span className={styles.previewInitial}>
                    {(previewProfile.nickname || '?').slice(0, 1)}
                  </span>
                </div>
              )}
            </div>

            <div className={styles.previewBody}>
              <div className={styles.previewNameLine}>
                <h4>
                  {previewProfile.nickname}, <span>{previewProfile.age}세</span>
                </h4>
                <span className={styles.previewRegionBadge}>
                  {previewProfile.region || '지역 미입력'}
                </span>
              </div>

              <div className={styles.previewTagLine}>
                {previewProfile.mbti && (
                  <span className={styles.previewTagBadge}>{previewProfile.mbti}</span>
                )}
                {previewProfile.job && (
                  <span className={styles.previewTagBadge}>{previewProfile.job}</span>
                )}
              </div>

              <div className={styles.previewIntroArea}>
                <span className={styles.previewIntroTitle}>자기소개</span>
                <p className={styles.previewIntroContent}>
                  {previewProfile.introduction || '아직 자기소개를 작성하지 않았어요.'}
                </p>
              </div>

              <button
                type="button"
                className={styles.previewActionBtn}
                onClick={() => {
                  handleSendFriendRequest(
                    Number(previewProfile.memberSeq ?? previewProfile.member_seq)
                  );
                }}
              >
                친구 요청 보내기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 기존 친구 프로필 팝업 (친구일 때만 열림) */}
      {profileTargetSeq && (
        <MemberProfileModal
          memberSeq={profileTargetSeq}
          onClose={() => setProfileTargetSeq(null)}
        />
      )}

      {/* 매칭 1일 제한 및 이용권 확인 / 결제 유도 모달 */}
      {matchLimitModal.isOpen && (
        <div className={styles.ticketModalOverlay} onClick={handleCloseMatchLimitModal}>
          <div className={styles.ticketModal} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.ticketCloseBtn}
              onClick={handleCloseMatchLimitModal}
              title="닫기"
            >
              ✕
            </button>

            <div className={styles.ticketModalHeader}>
              <div
                className={`${styles.ticketIconWrap} ${
                  matchLimitModal.type === 'USE_TICKET' ? styles.ticketIconAmber : styles.ticketIconCrimson
                }`}
              >
                {matchLimitModal.type === 'USE_TICKET' ? '🎟️' : '💳'}
              </div>
              <h3 className={styles.ticketModalTitle}>
                {matchLimitModal.type === 'USE_TICKET'
                  ? '무료 매칭 소진 · 이용권 사용'
                  : '무료 매칭 소진 · 이용권 필요'}
              </h3>
              <p className={styles.ticketModalDesc}>
                {matchLimitModal.type === 'USE_TICKET' ? (
                  <>
                    오늘 제공된 <strong>무료 매칭({matchLimitModal.dailyMatchLimit}회)</strong>을 모두 소진했습니다.
                    <br />
                    보유 중인 <strong>이용권 1장</strong>을 사용하여 {matchLimitModal.target === 'BLIND' ? '블라인드' : '이상형'} 매칭을 진행하시겠습니까?
                  </>
                ) : (
                  <>
                    오늘 제공된 <strong>무료 매칭({matchLimitModal.dailyMatchLimit}회)</strong>을 모두 소진했습니다.
                    <br />
                    현재 보유 중인 이용권이 없습니다. 이용권을 충전(결제)하시겠습니까?
                  </>
                )}
              </p>
            </div>

            <div className={styles.ticketInfoBox}>
              <div className={styles.ticketInfoRow}>
                <span className={styles.ticketInfoLabel}>1일 무료 매칭 한도</span>
                <span className={styles.ticketInfoValue}>{matchLimitModal.dailyMatchLimit}회</span>
              </div>
              <div className={styles.ticketInfoRow}>
                <span className={styles.ticketInfoLabel}>오늘 진행한 매칭</span>
                <span className={styles.ticketInfoValue}>{matchLimitModal.todayMatchCount}회</span>
              </div>
              <div className={styles.ticketInfoRow}>
                <span className={styles.ticketInfoLabel}>보유 중인 이용권</span>
                {matchLimitModal.type === 'USE_TICKET' ? (
                  <span className={`${styles.ticketInfoValue} ${styles.ticketHighlight}`}>
                    {matchLimitModal.ticketBalance}장 (사용 후 {matchLimitModal.ticketBalance - 1}장)
                  </span>
                ) : (
                  <span className={`${styles.ticketInfoValue} ${styles.ticketEmptyWarning}`}>
                    0장 (보유 이용권 없음)
                  </span>
                )}
              </div>
            </div>

            <div className={styles.ticketBtnGroup}>
              <button
                type="button"
                className={styles.ticketBtnSecondary}
                onClick={handleCloseMatchLimitModal}
              >
                {matchLimitModal.type === 'USE_TICKET' ? '취소' : '닫기'}
              </button>

              {matchLimitModal.type === 'USE_TICKET' ? (
                <button
                  type="button"
                  className={styles.ticketBtnPrimary}
                  onClick={() => {
                    setMatchLimitModal((prev) => ({ ...prev, isOpen: false }));
                    executeBlindMatch();
                  }}
                >
                  매칭 시작하기 (성사 시 1장 사용)
                </button>
              ) : (
                <button
                  type="button"
                  className={`${styles.ticketBtnPrimary} ${styles.ticketBtnPay}`}
                  onClick={handleGoToTicketPage}
                >
                  이용권 충전(결제)하기
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 이상형 매칭 전 빈 프로필 항목 안내 모달 */}
      {emptyProfileModal.isOpen && (
        <div className={styles.ticketModalOverlay} onClick={handleCloseEmptyProfile}>
          <div className={styles.ticketModal} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.ticketCloseBtn}
              onClick={handleCloseEmptyProfile}
              title="닫기"
            >
              ✕
            </button>

            <div className={styles.ticketModalHeader}>
              <div className={`${styles.ticketIconWrap} ${styles.ticketIconAmber}`}>📝</div>
              <h3 className={styles.ticketModalTitle}>비어 있는 프로필 항목이 있어요</h3>
              <p className={styles.ticketModalDesc}>
                상대가 이 항목에 이상형 조건을 걸었다면 <strong>조건에 맞지 않는 것으로 계산</strong>되어
                매칭 점수가 낮아질 수 있어요.
                <br />
                그래도 이상형 매칭을 시작하시겠습니까?
              </p>
            </div>

            <div className={styles.ticketInfoBox}>
              {emptyProfileModal.items.map((item) => (
                <div key={item} className={styles.ticketInfoRow}>
                  <span className={styles.ticketInfoLabel}>{item}</span>
                  <span className={`${styles.ticketInfoValue} ${styles.ticketEmptyWarning}`}>미입력</span>
                </div>
              ))}
            </div>

            <div className={styles.ticketBtnGroup}>
              <button type="button" className={styles.ticketBtnSecondary} onClick={handleGoToMyPage}>
                프로필 입력하기
              </button>
              <button type="button" className={styles.ticketBtnPrimary} onClick={handleConfirmEmptyProfile}>
                그대로 매칭 시작
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 긴급 점검 공지 안내 모달 */}
      {showMaintenanceModal && (
        <div className={styles.maintModalOverlay} onClick={handleCloseMaintenanceModal}>
          <div className={styles.maintModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.maintHeader}>
              <div className={styles.maintIconWrap}>
                🚨
              </div>
              <span className={styles.maintBadge}>SYSTEM NOTICE · 긴급 점검</span>
              <h3 className={styles.maintTitle}>블라인드 매칭 시스템 긴급 점검 안내</h3>
            </div>

            <div className={styles.maintBody}>
              <p className={styles.maintNoticeText}>
                현재 시스템 안정화 및 점검을 위해 <strong>블라인드 매칭 시스템 긴급 점검 모드가 작동 중</strong>이므로, <strong>매칭 시스템을 이용할 수 없습니다.</strong>
              </p>

              <div className={styles.maintCallout}>
                <div className={styles.maintCalloutRow}>
                  <span className={styles.maintCalloutLabel}>⛔ 점검 대상:</span>
                  <span className={styles.maintCalloutValOff}>블라인드 매칭 대기열 및 1:1 익명 매칭</span>
                </div>
                <div className={styles.maintCalloutRow}>
                  <span className={styles.maintCalloutLabel}>✅ 정상 이용 가능:</span>
                  <span className={styles.maintCalloutValOn}>친구 1:1 채팅, 커뮤니티 게시판, 연애 심리테스트, 실시간 라이브</span>
                </div>
              </div>
            </div>

            <div className={styles.maintFooter}>
              <label className={styles.maintCheckboxLabel}>
                <input
                  type="checkbox"
                  checked={dontShowMaintenanceToday}
                  onChange={(e) => setDontShowMaintenanceToday(e.target.checked)}
                />
                현재 접속 세션 동안 다시 보지 않기
              </label>

              <button
                type="button"
                className={styles.maintBtnConfirm}
                onClick={handleCloseMaintenanceModal}
              >
                확인 및 닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Home;