import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import styles from './postdetail.module.css';
import Client from '../../api/client';
import useAuthStore from '../../stores/useAuthStore';
import ReportButton from './reportbutton';   // 🚨 신고 버튼 (게시글 · 댓글 공통)
import MemberAvatar from '../profile/memberavater';   // 동그란 프로필 사진
import MemberProfileModal from '../memberProfileModal/memberProfileModal';   // 친구 추가 프로필 팝업
import toast from '../../utils/toast';

/* =========================================================
   실루엣 게시글 상세 컴포넌트 (PostDetail) - 담당: 권형석
   - 경로: /post/detail/:id  (자유 · 익명 게시판 공용)
   - B001 게시글 상세 조회 (조회수 증가, 본문)
   - 추천 토글 (1인 1회)
   - 🔖 북마크 토글 (토큰 방식, 마이페이지에서 목록 확인)
   - 작성자 사진 · 닉네임 클릭 → 프로필 팝업 (친구 추가)
   - 댓글 / 대댓글 등록 · 수정 · 삭제
   - 본인 글 수정 · 삭제
   - 익명게시판 글: 글 작성자 · 댓글 작성자 모두 '익명' 표시 (사진 · 프로필 팝업 없음)
   - 🚨 게시글 · 댓글 신고 (남의 글·댓글에만, 익명 게시판 포함)
   ========================================================= */

const MAX_COMMENT = 1000;
const ANON_NAME = '익명';

// "2026-11-19T15:30:12.123" → "2026-11-19 15:30"
const formatDate = (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
        const [y, m, d, hh = 0, mm = 0] = value;
        const p = (n) => String(n).padStart(2, '0');
        return `${y}-${p(m)}-${p(d)} ${p(hh)}:${p(mm)}`;
    }
    return String(value).replace('T', ' ').slice(0, 16);
};

// 한글 입력 중(조합 중) Enter는 무시 → 댓글 두 번 등록 방지
const isEnter = (e) => e.key === 'Enter' && !e.nativeEvent.isComposing;

function PostDetail() {
    const { id } = useParams();   // 주소의 글 번호 (/post/detail/5 → "5")
    const navigate = useNavigate();
    const { id: loginId, token, logout } = useAuthStore();
    const activeToken = token && sessionStorage.getItem('token') ? token : null;

    // 서버에서 받아올 데이터
    const [post, setPost] = useState(null);
    const [loadedId, setLoadedId] = useState(null);
    const [files, setFiles] = useState([]);
    const [comments, setComments] = useState([]);
    const [hasLiked, setHasLiked] = useState(false);
    const loading = loadedId !== id;

    // 댓글 화면 상태
    const [commentText, setCommentText] = useState('');      // 새 댓글 입력
    const [replyToId, setReplyToId] = useState(null);        // 답글 입력창이 열린 부모 댓글 번호
    const [replyText, setReplyText] = useState('');          // 답글 입력
    const [editingId, setEditingId] = useState(null);        // 수정 중인 댓글 번호
    const [editText, setEditText] = useState('');            // 수정 입력
    const [submitting, setSubmitting] = useState(false);     // 중복 클릭 방지

    // 프로필 팝업 · 북마크 · 첨부파일 펼치기 상태
    const [profileMemberSeq, setProfileMemberSeq] = useState(null);   // 팝업에 띄울 회원 번호 (null이면 닫힘)
    const [bookmarked, setBookmarked] = useState(false);              // 내가 북마크한 글인지
    const [bookmarkBusy, setBookmarkBusy] = useState(false);          // 북마크 중복 클릭 방지
    const [expandedFilesPostId, setExpandedFilesPostId] = useState(null);   // 첨부파일 모두보기 펼친 글 번호
    const showAllFiles = expandedFilesPostId === id;

    // 익명게시판 글인지 (CATEGORY가 아니라 BOARD_TYPE으로 판단)
    const isAnonPost = post?.boardType === 'ANON';

    // 이 글이 속한 게시판 주소 (목록 · 수정 이동용)
    const boardPath = isAnonPost ? '/post/anon' : '/post/free';

    // 내 글인지: 서버가 mine을 주면 그 값, 아니면 아이디 비교 (서버 수정 전 호환)
    const isMine = !!loginId && (post?.mine ?? post?.loginId === loginId);

    // 내 댓글인지: 서버가 mine을 주면 그 값, 아니면 아이디 비교
    const isMyComment = (c) =>
        !!loginId && c.isDeleted !== 'Y' && (c.mine ?? c.loginId === loginId);

    // 글쓴이가 단 댓글인지: 서버가 writer를 주면 그 값, 아니면 아이디 비교
    const isWriterComment = (c) =>
        c.writer ?? (!!post?.loginId && c.loginId === post.loginId);

    // 화면에 보일 이름 (익명게시판이면 무조건 '익명')
    const postWriterName = isAnonPost ? ANON_NAME : post?.writerName;
    const commentWriterName = (c) => (isAnonPost ? ANON_NAME : c.writerName);

    // 게시글이 수정된 적 있는지 (등록 시각과 수정 시각이 다르면)
    const postEdited = post && post.updatedAt && formatDate(post.updatedAt) !== formatDate(post.createdAt);

    /* ===================== 데이터 불러오기 ===================== */

    // 처음 들어올 때와 댓글 등록/수정/삭제 후에 다시 불러오기 위해 함수로 분리
    const loadComments = () => {
        if (!activeToken) return;
        Client.get(`/api/posts/${id}/comments`, { params: { loginId } })
            .then((res) => setComments(res.data))
            .catch((err) => {
                if (err.response?.status === 401) {
                    logout();
                    toast.warning('로그인이 필요한 서비스입니다.', { id: 'require-auth' });
                    navigate('/login', { replace: true });
                    return;
                }
                console.error(err);
            });
    };

    useEffect(() => {
        if (!activeToken) {
            if (token) logout();
            toast.warning('로그인이 필요한 서비스입니다.', { id: 'require-auth' });
            navigate('/login', { replace: true });
            return;
        }

        let cancelled = false;

        const handleUnauthorized = () => {
            if (cancelled) return;
            logout();
            toast.warning('로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.', { id: 'require-auth' });
            navigate('/login', { replace: true });
        };

        Client.get(`/api/posts/${id}`, { params: { loginId } })
            .then((res) => { if (!cancelled) setPost(res.data); })
            .catch((err) => {
                if (cancelled) return;
                if (err.response?.status === 401) {
                    handleUnauthorized();
                    return;
                }
                console.error(err);
                setPost(null);
            })
            .finally(() => { if (!cancelled) setLoadedId(id); });

        Client.get(`/api/posts/${id}/files`)
            .then((res) => { if (!cancelled) setFiles(res.data); })
            .catch((err) => {
                if (cancelled) return;
                if (err.response?.status === 401) {
                    handleUnauthorized();
                    return;
                }
                console.error(err);
            });

        loadComments();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, loginId, activeToken]);

    // 내가 추천했는지
    useEffect(() => {
        if (!activeToken || !loginId) return;
        Client.get(`/api/posts/${id}/recommend`, { params: { loginId } })
            .then((res) => setHasLiked(res.data.liked))
            .catch((err) => console.error(err));
    }, [id, loginId, activeToken]);

    // 🔖 내가 북마크했는지 (토큰 방식 → loginId 안 보냄)
    useEffect(() => {
        if (!activeToken) return;
        Client.get(`/api/bookmarks/posts/${id}`)
            .then((res) => setBookmarked(res.data.bookmarked))
            .catch((err) => console.error(err));
    }, [id, activeToken]);

    /* ===================== 공통 ===================== */

    // 로그인 안 했으면 알림 후 로그인 페이지로
    const requireLogin = (message) => {
        if (activeToken) return true;
        toast.warning(message, { id: 'require-auth' });
        navigate('/login', { replace: true });
        return false;
    };

    // 작성자 프로필 팝업 열기 (익명 글은 열지 않음)
    const openProfile = (memberSeq) => {
        if (isAnonPost || !memberSeq) return;
        if (!requireLogin('로그인한 회원만 프로필을 볼 수 있습니다.')) return;
        setProfileMemberSeq(memberSeq);
    };

    const closeProfile = () => setProfileMemberSeq(null);

    // 서버 에러 상태코드별 안내
    const handleError = (err, fallback) => {
        console.error(err);
        const status = err.response?.status;
        if (status === 401) {
            logout();
            toast.error('로그인 정보가 없습니다. 다시 로그인해 주세요.', { id: 'require-auth' });
            navigate('/login', { replace: true });
        } else if (status === 403) {
            toast.error('본인이 작성한 댓글만 수정/삭제할 수 있습니다.');
        } else if (status === 404) {
            toast.error('이미 삭제되었거나 존재하지 않는 댓글/게시글입니다.');
            loadComments();
        } else if (status === 400) {
            toast.warning(`댓글은 1~${MAX_COMMENT}자로 입력해 주세요.`);
        } else {
            toast.error(fallback);
        }
    };

    // 댓글 수 화면 반영 (+1 / -1)
    const changeCommentCount = (diff) => {
        setPost((prev) => prev && ({
            ...prev,
            commentCount: Math.max(0, (prev.commentCount || 0) + diff),
        }));
    };

    /* ===================== 댓글 등록 ===================== */
    const handleAddComment = async () => {
        if (!requireLogin('로그인한 회원만 댓글을 작성할 수 있습니다.')) return;
        const content = commentText.trim();
        if (!content) {
            toast.warning('댓글 내용을 입력해 주세요.');
            return;
        }
        if (submitting) return;
        setSubmitting(true);
        try {
            await Client.post(`/api/posts/${id}/comments`, { loginId, content });
            toast.success('댓글이 등록되었습니다.');
            setCommentText('');
            loadComments();
            changeCommentCount(1);
        } catch (err) {
            handleError(err, '댓글 등록에 실패했습니다.');
        } finally {
            setSubmitting(false);
        }
    };

    /* ===================== 대댓글(답글) 등록 ===================== */
    const toggleReply = (parentSeq) => {
        if (!requireLogin('로그인한 회원만 답글을 작성할 수 있습니다.')) return;
        setEditingId(null);
        setReplyText('');
        setReplyToId(replyToId === parentSeq ? null : parentSeq);
    };

    const handleAddReply = async (parentSeq) => {
        if (!requireLogin('로그인한 회원만 답글을 작성할 수 있습니다.')) return;
        const content = replyText.trim();
        if (!content) {
            toast.warning('답글 내용을 입력해 주세요.');
            return;
        }
        if (submitting) return;
        setSubmitting(true);
        try {
            await Client.post(`/api/posts/${id}/comments`, {
                loginId,
                content,
                parentPostCommentSeq: parentSeq,
            });
            toast.success('답글이 등록되었습니다.');
            setReplyText('');
            setReplyToId(null);
            loadComments();
            changeCommentCount(1);
        } catch (err) {
            handleError(err, '답글 등록에 실패했습니다.');
        } finally {
            setSubmitting(false);
        }
    };

    /* ===================== 댓글 · 대댓글 수정 ===================== */
    const startEdit = (comment) => {
        setReplyToId(null);
        setEditingId(comment.postCommentSeq);
        setEditText(comment.content);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditText('');
    };

    const handleUpdateComment = async (comment) => {
        if (!requireLogin('로그인한 회원만 수정할 수 있습니다.')) return;
        const content = editText.trim();
        if (!content) {
            toast.warning('수정할 내용을 입력해 주세요.');
            return;
        }
        if (content === comment.content) {
            cancelEdit();
            return;
        }
        if (submitting) return;
        setSubmitting(true);
        try {
            await Client.put(`/api/posts/${id}/comments/${comment.postCommentSeq}`, { loginId, content });
            toast.success('댓글이 수정되었습니다.');
            cancelEdit();
            loadComments();
        } catch (err) {
            handleError(err, '댓글 수정에 실패했습니다.');
        } finally {
            setSubmitting(false);
        }
    };

    /* ===================== 댓글 · 대댓글 삭제 ===================== */
    const handleDeleteComment = async (comment) => {
        if (!requireLogin('로그인한 회원만 삭제할 수 있습니다.')) return;
        const isReply = comment.parentPostCommentSeq != null;
        if (!window.confirm(isReply ? '답글을 삭제하시겠습니까?' : '댓글을 삭제하시겠습니까?')) return;
        try {
            await Client.delete(`/api/posts/${id}/comments/${comment.postCommentSeq}`, {
                params: { loginId },
            });
            toast.success(isReply ? '답글이 삭제되었습니다.' : '댓글이 삭제되었습니다.');
            if (editingId === comment.postCommentSeq) cancelEdit();
            if (replyToId === comment.postCommentSeq) setReplyToId(null);
            loadComments();
            changeCommentCount(-1);
        } catch (err) {
            handleError(err, '댓글 삭제에 실패했습니다.');
        }
    };

    /* ===================== 게시글 수정 / 삭제 / 추천 / 북마크 / 다운로드 ===================== */

    // 게시글 수정 화면으로 이동 (익명 글이면 익명게시판 수정 화면)
    const handleEditPost = () => {
        if (!requireLogin('로그인한 회원만 수정할 수 있습니다.')) return;
        navigate(`${boardPath}/edit/${id}`);
    };

    const handleDeletePost = async () => {
        if (!requireLogin('로그인한 회원만 삭제가능합니다.')) return;
        if (!window.confirm('게시글을 삭제하시겠습니까?')) return;
        try {
            await Client.delete(`/api/posts/${id}`, { params: { loginId } });
            toast.success('게시글이 삭제되었습니다.');
            navigate(boardPath);   // 원래 게시판 목록으로
        } catch (err) {
            console.error(err);
            toast.error('게시글을 삭제할 수 없습니다.');
        }
    };

    const handleToggleLike = async () => {
        if (!requireLogin('로그인한 회원만 추천할 수 있습니다.')) return;
        try {
            const res = await Client.post(`/api/posts/${id}/recommend`, null, { params: { loginId } });
            setHasLiked(res.data.liked);
            setPost((prev) => ({ ...prev, recommendCount: res.data.recommendCount }));
            if (res.data.liked) {
                toast.success('게시글을 추천했습니다!');
            } else {
                toast.info('추천을 취소했습니다.');
            }
        } catch (err) {
            console.error(err);
            toast.error('추천 처리에 실패했습니다.');
        }
    };

    // 🔖 북마크 토글 (누르면 저장, 다시 누르면 취소)
    const handleToggleBookmark = async () => {
        if (!requireLogin('로그인한 회원만 북마크할 수 있습니다.')) return;
        if (bookmarkBusy) return;
        setBookmarkBusy(true);
        try {
            const res = await Client.post(`/api/bookmarks/posts/${id}`);
            setBookmarked(res.data.bookmarked);
            if (res.data.bookmarked) {
                toast.success('북마크에 저장되었습니다!');
            } else {
                toast.info('북마크가 해제되었습니다.');
            }
        } catch (err) {
            console.error(err);
            const status = err.response?.status;
            if (status === 401) {
                logout();
                toast.error('로그인 정보가 없습니다. 다시 로그인해 주세요.', { id: 'require-auth' });
                navigate('/login', { replace: true });
            } else if (status === 404) {
                toast.error('삭제되었거나 존재하지 않는 게시글입니다.');
            } else {
                toast.error('북마크 처리에 실패했습니다.');
            }
        } finally {
            setBookmarkBusy(false);
        }
    };

    const handleDownLoad = async (file) => {
        if (!requireLogin('로그인한 회원만 다운로드할 수 있습니다.')) return;
        try {
            // 서버에 파일 요청 (파일 덩어리로 받기)
            const res = await Client.get(`/api/posts/files/${file.postFileSeq}/download`, {
                params: { loginId },
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = file.originalName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            toast.success(`'${file.originalName}' 다운로드를 시작합니다.`);
        } catch (err) {
            console.error(err);
            toast.error('다운로드에 실패했습니다.');
        }
    };

    /* ===================== 댓글 하나 그리기 (댓글 / 대댓글 공용) ===================== */
    const renderComment = (comment, isReply = false) => {
        const deleted = comment.isDeleted === 'Y';
        const mine = isMyComment(comment);
        const editing = editingId === comment.postCommentSeq;
        const edited = !deleted && comment.updatedAt && comment.updatedAt !== comment.createdAt;

        return (
            <div
                className={[
                    styles.commentItem,
                    isReply ? styles.replyItem : '',
                    deleted ? styles.deletedComment : '',
                ].join(' ')}
            >
                {!deleted && (
                    <div className={styles.commentAuthorBar}>
                        <div className={styles.commentAuthorGroup}>
                            <span className={styles.commentAuthor}>
                                {/* 익명게시판이면 '익명' */}
                                {isReply && '↳ '}{commentWriterName(comment)}
                            </span>
                            {mine && <span className={styles.myBadge}>내 댓글</span>}
                            {/* 글쓴이 댓글 표시 (익명게시판에서도 '작성자'인지는 보여줌) */}
                            {isWriterComment(comment) && (
                                <span className={styles.myBadge}>작성자</span>
                            )}
                        </div>
                        <span className={styles.commentDate}>
                            {formatDate(comment.createdAt)}
                            {edited && <span className={styles.editedMark}>(수정됨)</span>}
                        </span>
                    </div>
                )}

                {editing ? (
                    <div className={styles.editForm}>
                        <textarea
                            className={styles.editTextarea}
                            value={editText}
                            maxLength={MAX_COMMENT}
                            autoFocus
                            onChange={(e) => setEditText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Escape' && cancelEdit()}
                        />
                        <div className={styles.editButtons}>
                            <span className={styles.editCount}>{editText.length}/{MAX_COMMENT}자</span>
                            <button type="button" className={styles.editCancelBtn} onClick={cancelEdit}>
                                취소
                            </button>
                            <button
                                type="button"
                                className={styles.editSaveBtn}
                                disabled={submitting}
                                onClick={() => handleUpdateComment(comment)}
                            >
                                수정 완료
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className={styles.commentBody}>{comment.content}</div>
                )}

                {!deleted && !editing && (
                    <div className={styles.commentActions}>
                        {/* 대댓글은 1단계까지만 → 부모 댓글에만 답글 버튼 */}
                        {!isReply && (
                            <button
                                type="button"
                                className={styles.commentActionLink}
                                onClick={() => toggleReply(comment.postCommentSeq)}
                            >
                                {replyToId === comment.postCommentSeq ? '답글 취소' : '답글 달기'}
                            </button>
                        )}
                        {mine && (
                            <>
                                <button
                                    type="button"
                                    className={styles.commentActionLink}
                                    onClick={() => startEdit(comment)}
                                >
                                    수정
                                </button>
                                <button
                                    type="button"
                                    className={`${styles.commentActionLink} ${styles.commentActionDanger}`}
                                    onClick={() => handleDeleteComment(comment)}
                                >
                                    삭제
                                </button>
                            </>
                        )}
                        {/* 🚨 남의 댓글 · 답글 신고 (익명 게시판 포함) */}
                        {!mine && (
                            <ReportButton
                                targetType="COMMENT"
                                targetSeq={comment.postCommentSeq}
                                small
                            />
                        )}
                    </div>
                )}
            </div>
        );
    };

    /* ===================== 화면 ===================== */

    if (!activeToken) {
        return null;
    }

    if (loading) {
        return (
            <div className={styles.detailCard}>
                <div className={styles.emptyState}>
                    <span>게시글을 불러오는 중...</span>
                </div>
            </div>
        );
    }

    // 글이 없을 때
    if (!post) {
        return (
            <div className={styles.detailCard}>
                <div className={styles.emptyState}>
                    <i className="fa-regular fa-circle-question"></i>
                    <span>게시글을 찾을 수 없거나 이미 삭제되었습니다.</span>
                    <Link to="/post/free" className={`${styles.backToListBtn} ${styles.emptyBackBtn}`}>
                        게시판 목록으로 돌아가기
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.detailCard}>
            {/* 헤더 */}
            <div className={styles.detailHeader}>
                {/* 왼쪽: 카테고리 · 제목 · 작성자 정보 */}
                <div>
                    {/* 익명게시판이면 '🎭 익명 게시판' 배지 */}
                    <span className={styles.categoryBadge}>
                        {isAnonPost ? '🎭 익명 게시판' : post.category}
                    </span>
                    <h1 className={styles.detailTitle}>{post.title}</h1>
                    <div className={styles.detailMeta}>
                        <span className={styles.writerBox}>
                            {/* 익명 글이면 사진 없음 + 클릭 안 됨 */}
                            <MemberAvatar
                                fileUrl={isAnonPost ? null : post.profileImageUrl}
                                size={28}
                                alt={`${postWriterName} 프로필 사진`}
                                onClick={isAnonPost ? undefined : () => openProfile(post.memberSeq)}
                            />
                            작성자: {isAnonPost ? (
                                <strong>{postWriterName}</strong>
                            ) : (
                                <strong
                                    className={styles.writerLink}
                                    onClick={() => openProfile(post.memberSeq)}
                                    title="프로필 보기"
                                >
                                    {postWriterName}
                                </strong>
                            )}
                        </span>
                        <span>·</span>
                        <span>
                            등록일시: <strong>{formatDate(post.createdAt)}</strong>
                            {postEdited && <span className={styles.editedMark}>(수정됨)</span>}
                        </span>
                        <span>·</span>
                        <span>조회수: <strong>{post.viewCount}</strong></span>
                        <span>·</span>
                        <span>추천수: <strong className={styles.recommendStrong}>{post.recommendCount}</strong></span>
                    </div>
                </div>

                    {/* 오른쪽 위: ⭐ 북마크 + 목록으로 (가로 한 줄) */}
                <div className={styles.headerActions}>
                   <button
                        type="button"
                        className={`${styles.bookmarkBtn} ${bookmarked ? styles.bookmarkBtnActive : ''}`}
                        onClick={handleToggleBookmark}
                        disabled={bookmarkBusy}
                        title={bookmarked ? '북마크 취소' : '북마크'}
                        aria-label={bookmarked ? '북마크 취소' : '북마크'}
                    >
                        {/* 노란 책갈피 (북마크하면 꽉 참) */}
                        <svg viewBox="0 0 24 24" className={styles.bookmarkIcon} aria-hidden="true">
                            <path d="M6 2.5h12a1 1 0 0 1 1 1V21.5l-7-4.5-7 4.5V3.5a1 1 0 0 1 1-1z" />
                        </svg>
                    </button>

                    <Link to={boardPath} className={styles.backToListBtn}>
                        <i className="fa-solid fa-arrow-left"></i> 목록으로
                    </Link>
                </div>
            </div>

            {/* 본문 */}
            <div className={styles.detailContent}>{post.content}</div>

            {/* 추천 버튼 */}
            <div className={styles.likeSection}>
                <button
                    type="button"
                    className={`${styles.likeBtn} ${hasLiked ? styles.likeBtnActive : ''}`}
                    onClick={handleToggleLike}
                >
                    <i className="fa-solid fa-heart"></i>
                    <span>추천 {post.recommendCount}</span>
                </button>
            </div>

            {/* 첨부파일 목록 (추천 버튼 아래, 기존 목록으로 이동 위치) */}
            {files.length > 0 && (
                <div className={styles.attachedFileBox}>
                    <div className={styles.attachedFileHeader}>
                        <strong>
                            <i className="fa-solid fa-paperclip"></i> 첨부파일 {files.length}개
                        </strong>
                        {files.length >= 2 && (
                            <button
                                type="button"
                                className={styles.attachedFileToggleBtn}
                                onClick={() => setExpandedFilesPostId(showAllFiles ? null : id)}
                            >
                                {showAllFiles ? (
                                    <>접기 <i className="fa-solid fa-chevron-up"></i></>
                                ) : (
                                    <>모두보기 (+{files.length - 1}) <i className="fa-solid fa-chevron-down"></i></>
                                )}
                            </button>
                        )}
                    </div>
                    {(showAllFiles ? files : files.slice(0, 1)).map((f) => (
                        <div key={f.postFileSeq} className={styles.attachedFileRow}>
                            <i className={f.fileType === 'IMAGE' ? 'fa-regular fa-image' : 'fa-regular fa-file-pdf'}></i>
                            <a
                                href="#"
                                className={styles.attachedFileLink}
                                onClick={(e) => { e.preventDefault(); handleDownLoad(f); }}
                                title="클릭하면 다운로드됩니다"
                            >
                                {f.originalName}
                            </a>
                            <span className={styles.attachedFileSize}>({Math.ceil(f.fileSize / 1024)}KB)</span>
                        </div>
                    ))}
                </div>
            )}

            {/* 댓글 영역 */}
            <div className={styles.commentSection}>
                <div className={styles.commentTitle}>
                    <i className="fa-regular fa-comment-dots"></i>
                    <span>댓글 {post.commentCount || 0}</span>
                    {/* 익명 안내 */}
                    {isAnonPost && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginLeft: 8 }}>
                            🎭 이 게시판의 댓글은 모두 익명으로 표시됩니다
                        </span>
                    )}
                </div>

                <div className={styles.commentList}>
                    {comments.length > 0 ? (
                        comments.map((comment) => (
                            <div key={comment.postCommentSeq} className={styles.commentList}>
                                {/* 부모 댓글 */}
                                {renderComment(comment)}

                                {/* 대댓글 목록 */}
                                {comment.replies?.map((reply) => (
                                    <div key={reply.postCommentSeq}>{renderComment(reply, true)}</div>
                                ))}

                                {/* 대댓글 입력창 */}
                                {replyToId === comment.postCommentSeq && (
                                    <div className={`${styles.commentForm} ${styles.replyForm}`}>
                                        <input
                                            type="text"
                                            className={styles.commentInput}
                                            placeholder={`${commentWriterName(comment)}님에게 답글을 작성하세요...`}
                                            value={replyText}
                                            maxLength={MAX_COMMENT}
                                            autoFocus
                                            onChange={(e) => setReplyText(e.target.value)}
                                            onKeyDown={(e) => isEnter(e) && handleAddReply(comment.postCommentSeq)}
                                        />
                                        <button
                                            type="button"
                                            className={styles.commentSubmitBtn}
                                            disabled={submitting}
                                            onClick={() => handleAddReply(comment.postCommentSeq)}
                                        >
                                            답글 등록
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className={styles.commentEmpty}>
                            등록된 댓글이 없습니다. 첫 번째 댓글을 남겨보세요!
                        </div>
                    )}
                </div>

                {/* 새 댓글 작성 */}
                <div className={styles.commentForm}>
                    <input
                        type="text"
                        className={styles.commentInput}
                        placeholder={
                            !token ? '로그인 후 댓글을 작성할 수 있습니다'
                                : isAnonPost ? '🎭 익명으로 댓글이 등록됩니다'
                                : '매너 있고 따뜻한 댓글을 남겨주세요'
                        }
                        value={commentText}
                        maxLength={MAX_COMMENT}
                        onChange={(e) => setCommentText(e.target.value)}
                        onKeyDown={(e) => isEnter(e) && handleAddComment()}
                    />
                    <button
                        type="button"
                        className={styles.commentSubmitBtn}
                        disabled={submitting}
                        onClick={handleAddComment}
                    >
                        댓글 등록
                    </button>
                </div>
            </div>

            {/* 하단 버튼 (댓글 영역 아래) */}
            <div className={styles.detailActionButtons}>
                <Link to={boardPath} className={styles.backToListBtn}>
                    <i className="fa-solid fa-list"></i> 목록으로 이동
                </Link>

                {/* 본인 글: 수정 + 삭제 / 남의 글: 🚨 신고 */}
                {isMine ? (
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className={styles.backToListBtn} onClick={handleEditPost}>
                            <i className="fa-solid fa-pen"></i> 게시글 수정
                        </button>
                        <button type="button" className={styles.deletePostBtn} onClick={handleDeletePost}>
                            <i className="fa-solid fa-trash-can"></i> 게시글 삭제
                        </button>
                    </div>
                ) : (
                    <ReportButton targetType="POST" targetSeq={post.postSeq ?? Number(id)} />
                )}
            </div>

            {/* 작성자 프로필 팝업 (친구 추가) */}
            {profileMemberSeq && (
                <MemberProfileModal memberSeq={profileMemberSeq} onClose={closeProfile} />
            )}
        </div>
    );
}

export default PostDetail;