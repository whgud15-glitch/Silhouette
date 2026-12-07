import React, { useState, useEffect } from 'react';
import styles from './MatchQueueOverlay.module.css';

// SVG 아이콘 모음 (의존성 없는 인라인 벡터)
const IconSilhouetteLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8.2" r="3.8" />
    <path d="M5.2 19.6c1.4-3.8 12.2-3.8 13.6 0" strokeLinecap="round" />
  </svg>
);

const IconSilhouetteAvatar = ({ size = 26, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="8.5" r="3.5" fill="currentColor" />
    <path d="M5.8 19.2c1.3-3.4 3.5-4.8 6.2-4.8s4.9 1.4 6.2 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconMinimize = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4 14 10 14 10 20" />
    <polyline points="20 10 14 10 14 4" />
    <line x1="14" x2="21" y1="10" y2="3" />
    <line x1="3" x2="10" y1="21" y2="14" />
  </svg>
);

const IconClose = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" x2="6" y1="6" y2="18" />
    <line x1="6" x2="18" y1="6" y2="18" />
  </svg>
);

const IconDice = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="4" />
    <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    <circle cx="16" cy="8" r="1.2" fill="currentColor" />
    <circle cx="8" cy="16" r="1.2" fill="currentColor" />
    <circle cx="16" cy="16" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
  </svg>
);

const IconSparkles = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.364-6.364l-2.121 2.121M8.757 15.243l-2.121 2.121m12.728 0l-2.121-2.121M8.757 8.757L6.636 6.636" />
  </svg>
);

// 크로스페이드 상태 문구 목록
const BLIND_MESSAGES = [
  '당신과 대화할 실루엣을 찾고 있어요',
  '100% 랜덤으로 새로운 인연을 연결하는 중...',
  '익명 속에서 시작되는 10분의 대화',
  '곧 매칭이 완료됩니다'
];

const IDEAL_MESSAGES = [
  '당신의 취향과 가치관에 맞는 인연을 탐색 중이에요',
  'AI 이상형 알고리즘으로 TOP 후보를 정밀 분석 중...',
  '가장 설레는 대화 상대를 매칭하고 있어요',
  '곧 최적의 이상형 매칭이 완료됩니다'
];

export default function MatchQueueOverlay({
  isBlindMatching,
  isIdealMatching,
  matchSeconds = 0,
  waitingBlindUsers = 24,
  waitingIdealUsers = 18,
  isMinimized: controlledMinimized,
  onChangeMinimized,
  dockMode = 'home',
  onCancel
}) {
  // 모달 상태: false(기본 팝업 모달 열림) | true(우측 하단 미니 플로팅 알약으로 최소화)
  const [localMinimized, setLocalMinimized] = useState(false);
  const isMinimized =
    typeof controlledMinimized === 'boolean' ? controlledMinimized : localMinimized;
  const setIsMinimized = (next) => {
    if (onChangeMinimized) {
      onChangeMinimized(next);
    } else {
      setLocalMinimized(next);
    }
  };
  const [statusMsgIndex, setStatusMsgIndex] = useState(0);
  const [toastText, setToastText] = useState('');
  const [isTickPulsing, setIsTickPulsing] = useState(false);

  // 이상형 매칭 가중치 칩 상태
  const [boostChips, setBoostChips] = useState({
    values: true,
    region: true,
    tempo: false,
    nonsmoke: false
  });

  const showToast = (msg) => {
    setToastText(msg);
    setTimeout(() => setToastText(''), 2400);
  };

  // 초 변경 시 미세 펄스
  useEffect(() => {
    setIsTickPulsing(true);
    const pulseTimer = setTimeout(() => setIsTickPulsing(false), 850);
    return () => clearTimeout(pulseTimer);
  }, [matchSeconds]);

  // 3.2초 주기 상태 문구 크로스페이드
  useEffect(() => {
    const list = isIdealMatching ? IDEAL_MESSAGES : BLIND_MESSAGES;
    const msgTimer = setInterval(() => {
      setStatusMsgIndex((prev) => (prev + 1) % list.length);
    }, 3200);
    return () => clearInterval(msgTimer);
  }, [isIdealMatching]);

  // ESC 키 누르면 플로팅 알약으로 최소화
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isMinimized) {
        setIsMinimized(true);
        showToast('우측 하단에서 매칭 큐가 계속 진행됩니다.');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMinimized]);

  // 분/초 포맷팅
  const minutes = Math.floor(matchSeconds / 60);
  const seconds = matchSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  // 대기 인원
  const currentWaitingCount = isIdealMatching ? waitingIdealUsers : waitingBlindUsers;

  // 상태 메시지 텍스트
  const currentMessages = isIdealMatching ? IDEAL_MESSAGES : BLIND_MESSAGES;
  const currentStatusMsg = currentMessages[statusMsgIndex] || currentMessages[0];

  // 가중치 칩 토글
  const toggleChip = (key, label) => {
    setBoostChips((prev) => {
      const next = !prev[key];
      if (next) showToast(`✓ '${label}' 가중치 반영`);
      return { ...prev, [key]: next };
    });
  };

  return (
    <>
      {/* ========================================================= */}
      {/* 1. 메인 팝업 모달 오버레이 (최소화 상태가 아닐 때 렌더링)      */}
      {/* ========================================================= */}
      {!isMinimized && (
        <div
          className={styles.overlay}
          onClick={(e) => {
            // 배경(백드롭) 클릭 시 둘러보기 플로팅 알약으로 축소
            if (e.target === e.currentTarget) {
              setIsMinimized(true);
              showToast('우측 하단에서 매칭 큐가 계속 진행됩니다.');
            }
          }}
        >
          <div
            className={`${styles.modalBox} ${isIdealMatching ? styles.idealModalBox : ''}`}
            role="dialog"
            aria-modal="true"
          >
            {/* 상단 미세 로즈 핑크 하이라이트 라인 */}
            <div className={styles.modalHighlightLine} />

            <div className={`${styles.modalContent} ${isIdealMatching ? styles.idealModalContent : ''}`}>
              {/* 상단 미니멀 헤더 */}
              <header className={`${styles.headerBar} ${isIdealMatching ? styles.headerBarIdeal : ''}`}>
                <div className={styles.headerBrand}>
                  <div className={styles.brandIconWrap}>
                    <IconSilhouetteLogo />
                  </div>
                  <div className={styles.brandTextCol}>
                    <span className={styles.brandTitle}>SILHOUETTE</span>
                    <span className={styles.brandSub}>
                      {isIdealMatching ? 'AI 1:1 이상형 매칭' : '1:1 블라인드 매칭'}
                    </span>
                  </div>
                </div>

                <div className={styles.headerRightGroup}>
                  {/* 실시간 대기 인원 필 */}
                  <div className={styles.waitingPill}>
                    <span className={styles.pingDotWrap}>
                      <span className={styles.pingDotOuter} />
                      <span className={styles.pingDotInner} />
                    </span>
                    <span className={styles.waitingText}>
                      대기 중 · <strong className={styles.waitingStrong}>{currentWaitingCount}</strong>명
                    </span>
                  </div>

                  {/* 최소화 버튼 */}
                  <button
                    type="button"
                    className={styles.headerIconBtn}
                    onClick={() => {
                      setIsMinimized(true);
                      showToast('우측 하단에서 매칭 큐가 계속 진행됩니다.');
                    }}
                    title="대기 창 최소화 (둘러보기)"
                    aria-label="대기 창 최소화"
                  >
                    <IconMinimize size={14} />
                  </button>

                  {/* 닫기 (매칭 취소) 버튼 */}
                  <button
                    type="button"
                    className={styles.headerIconBtn}
                    onClick={onCancel}
                    title="매칭 취소"
                    aria-label="매칭 취소"
                  >
                    <IconClose size={13} />
                  </button>
                </div>
              </header>

              {/* 매칭 종류 배지 */}
              <div className={`${styles.queueBadgeWrap} ${isIdealMatching ? styles.queueBadgeWrapIdeal : ''}`}>
                <span className={styles.queueBadge}>
                  <span className={styles.badgePulseDot} />
                  {isIdealMatching ? 'AI IDEAL MATCHING QUEUE' : 'BLIND MATCHING QUEUE'}
                </span>
              </div>

              {/* 중앙 오비탈 레이더 & 3겹 리플 파동 애니메이션 */}
              <div className={`${styles.radarStage} ${isIdealMatching ? styles.radarStageIdeal : ''}`}>
                {/* 확장 리플 파동 3겹 */}
                <div className={styles.radarRipple} />
                <div className={`${styles.radarRipple} ${styles.radarRippleDelay1}`} />
                <div className={`${styles.radarRipple} ${styles.radarRippleDelay2}`} />

                {/* 고정 동심원 궤도 */}
                <div className={styles.orbitRingOuter} />
                <div className={styles.orbitRingMid} />
                <div className={styles.orbitRingInner} />

                {/* 회전 스윕 원호 */}
                <div className={styles.orbitSweep} />

                {/* 외곽 궤도 익명 노드 (시계 방향) */}
                <div className={styles.orbitCw}>
                  <div className={styles.outerAvatarNode}>
                    <IconSilhouetteAvatar size={isIdealMatching ? 11 : 13} />
                  </div>
                  <div className={styles.outerRoseDot} />
                </div>

                {/* 중간 궤도 익명 노드 (반시계 방향) */}
                <div className={styles.orbitCcw}>
                  <div className={styles.midRoseDot} />
                  <div className={styles.midEspressoDot} />
                </div>

                {/* 중앙 소프트 로즈 글로우 실루엣 코어 */}
                <div className={styles.centerCore}>
                  <div className={styles.centerCoreAvatar}>
                    <IconSilhouetteAvatar size={isIdealMatching ? 18 : 24} />
                  </div>
                </div>
              </div>

              {/* 대형 대기 시간 카운터 박스 */}
              <div className={`${styles.timerCard} ${isIdealMatching ? styles.timerCardIdeal : ''}`}>
                <div className={styles.timerLabelRow}>
                  <span className={`${styles.timerTickDot} ${isTickPulsing ? styles.tickPulse : ''}`} />
                  <span className={styles.timerLabelText}>대기 시간</span>
                </div>

                <div className={`${styles.timerDigits} ${styles.tabularNums}`}>
                  <span>{mm}</span>
                  <span className={styles.timerColon}>:</span>
                  <span>{ss}</span>
                </div>

                <p className={`${styles.timerKoreanLabel} ${styles.tabularNums}`}>
                  {minutes}분 {ss}초 경과
                </p>
              </div>

              {/* 이상형 매칭일 경우 실시간 가중치 칩 및 스텝 표시 */}
              {isIdealMatching && (
                <>
                  <div className={styles.idealChipRow}>
                    <button
                      type="button"
                      className={`${styles.idealChip} ${boostChips.values ? styles.idealChipActive : ''}`}
                      onClick={() => toggleChip('values', '가치관 90%↑')}
                    >
                      {boostChips.values ? '✦ 가치관 90%↑' : '+ 가치관 90%↑'}
                    </button>
                    <button
                      type="button"
                      className={`${styles.idealChip} ${boostChips.region ? styles.idealChipActive : ''}`}
                      onClick={() => toggleChip('region', '같은 생활권')}
                    >
                      {boostChips.region ? '✦ 같은 생활권' : '+ 같은 생활권'}
                    </button>
                    <button
                      type="button"
                      className={`${styles.idealChip} ${boostChips.tempo ? styles.idealChipActive : ''}`}
                      onClick={() => toggleChip('tempo', '빠른 답장 템포')}
                    >
                      {boostChips.tempo ? '✦ 빠른 답장 템포' : '+ 빠른 답장 템포'}
                    </button>
                    <button
                      type="button"
                      className={`${styles.idealChip} ${boostChips.nonsmoke ? styles.idealChipActive : ''}`}
                      onClick={() => toggleChip('nonsmoke', '비흡연 선호')}
                    >
                      {boostChips.nonsmoke ? '✦ 비흡연 선호' : '+ 비흡연 선호'}
                    </button>
                  </div>

                  <div className={styles.stepTrack}>
                    <span className={styles.stepTrackActive}>● 후보 리스팅</span>
                    <span>→</span>
                    <span className={matchSeconds >= 2 ? styles.stepTrackActive : ''}>
                      {matchSeconds >= 2 ? '●' : '○'} 순위 분석
                    </span>
                    <span>→</span>
                    <span className={matchSeconds >= 4 ? styles.stepTrackActive : ''}>
                      {matchSeconds >= 4 ? '●' : '○'} TOP 1 선발
                    </span>
                  </div>
                </>
              )}

              {/* 크로스페이드 상태 메시지 */}
              <div className={`${styles.statusMessageWrap} ${isIdealMatching ? styles.statusMessageWrapIdeal : ''}`}>
                <p key={statusMsgIndex} className={styles.statusMessageText}>
                  {currentStatusMsg}
                </p>
                <p className={styles.statusMessageSub}>
                  브라우저를 닫으면 대기열에서 자동으로 안전하게 정리됩니다
                </p>
              </div>

              {/* 슬림 로딩 쉬머 바 */}
              <div className={`${styles.shimmerBarWrap} ${isIdealMatching ? styles.shimmerBarWrapIdeal : ''}`}>
                <div className={styles.shimmerBarFill} />
              </div>

              {/* 하단 액션 버튼 (둘러보며 대기하기 & 매칭 취소) */}
              <div className={`${styles.actionBtnsRow} ${isIdealMatching ? styles.actionBtnsRowIdeal : ''}`}>
                <button
                  type="button"
                  className={styles.btnSecondaryPill}
                  onClick={() => {
                    setIsMinimized(true);
                    showToast('우측 하단에서 매칭 큐가 계속 진행됩니다.');
                  }}
                >
                  <IconMinimize size={13} />
                  <span>둘러보며 대기하기</span>
                </button>

                <button
                  type="button"
                  className={styles.btnCancelOutline}
                  onClick={onCancel}
                >
                  매칭 취소
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. 백그라운드 둘러보기 플로팅 미니 알약 (isMinimized 일 때 노출) */}
      {/* ========================================================= */}
      {isMinimized && (
        <div
          className={`${styles.floatingPill} ${
            dockMode === 'other'
              ? styles.floatingPillAboveFriend
              : dockMode === 'home'
              ? styles.floatingPillAboveAi
              : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <button
            type="button"
            className={styles.floatingPillBody}
            onClick={() => setIsMinimized(false)}
            title="클릭하여 대기 화면 열기"
          >
            <span className={styles.floatingSpinIconBox}>
              {isIdealMatching ? <IconSparkles size={16} /> : <IconDice size={16} />}
            </span>
            <div className={styles.floatingPillTexts}>
              <p className={styles.floatingPillTitle}>
                {isIdealMatching ? 'AI 이상형 매칭 분석 중' : '100% 랜덤 매칭 뽑는 중'}
              </p>
              <p className={styles.floatingPillSub}>
                경과 <strong className={styles.tabularNums}>{mm}:{ss}</strong> · 클릭해 열기
              </p>
            </div>
          </button>

          <button
            type="button"
            className={styles.floatingCloseBtn}
            onClick={onCancel}
            title="매칭 취소"
            aria-label="매칭 취소"
          >
            <IconClose size={12} />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. 토스트 알림                                             */}
      {/* ========================================================= */}
      {toastText && (
        <div className={styles.toastWrap} role="alert">
          <span className={styles.toastDot} />
          <span>{toastText}</span>
        </div>
      )}
    </>
  );
}
