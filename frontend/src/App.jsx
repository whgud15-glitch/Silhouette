import { Routes, Route, Navigate } from 'react-router-dom';

import Home from './pages/home/home';
import Login from './pages/login/login';
import Signup from './pages/signup/signup';
import Layout from './pages/layout/layout';
import MyPage from './pages/home/mypage/mypage';
import Post from './pages/post/post';
import PostList from './pages/post/postlist';
import PostDetail from './pages/post/postdetail';
import PostWrite from './pages/post/postwrite';
import NoticeDetail from './pages/post/noticedetail';   // 공지사항 상세
import FaqWrite from './pages/post/faqwrite';           // FAQ 작성·수정 (관리자)
import QnaWrite from './pages/post/qnawrite';           // Q&A 작성·수정
import QnaDetail from './pages/post/qnadetail';         // Q&A 상세
import Live from './pages/live/live';
import LiveAdmin from './pages/live/liveAdmin';
import AdminMain from './pages/admin/adminmain';        // 🛡️ 관리자 회원 · 금칙어 · 사진 심사 (A001)
import AdminReport from './pages/admin/adminreport';    // 🛡️ 관리자 신고 · 블랙리스트
import AdminDashboard from './pages/admin/adminDashboard';   // 📊 관리자 메인 통계 대시보드
import Chatting from './pages/chatting/chatting';
import Event from './pages/event/event';
import Profile from './pages/profile/profile';
import FoodTest from './pages/event/foodTest';
import BeautyTest from './pages/event/beautytest';
import LoveValueTest from './pages/event/loveValueTest';
import MBTITest from './pages/event/MBTITest';
import Ticket from './pages/ticket/ticket';


import Onboarding from './pages/onboarding/onboarding';
import BlindChatting from './pages/blindChatting/blindChatting';
import RequireAuth from './components/RequireAuth';
import { Toaster } from 'sonner';
import './utils/toast';


function App() {
  return (
    <>
      <Toaster position="top-center" richColors closeButton />
      <Routes>
        {/* 상단 헤더 및 공통 레이아웃 */}
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/event" element={<Event />} />
        <Route path="/event/food-test" element={<FoodTest />} />

        <Route path="/profile" element={<Profile />} />
        <Route path="/event/beauty-test" element={<BeautyTest />} />
        <Route path="/event/love-value-test" element={<LoveValueTest />} />
        <Route path="/event/mbti-test" element={<MBTITest />} />
        {/* <Route path="/profile" element={<Profile />} /> */}



        {/* 게시판 (Post) 라우트 */}
        <Route path="/post" element={<Post />}>
          <Route index element={<Navigate to="free" replace />} />

          {/* 목록 */}
          <Route path="free" element={<PostList boardType="free" />} />
          <Route path="anon" element={<PostList boardType="anon" />} />
          <Route path="notice" element={<PostList boardType="notice" />} />
          <Route path="faq" element={<PostList boardType="faq" />} />
          <Route path="qna" element={<PostList boardType="qna" />} />

          {/* 로그인 필수: 작성 / 수정 / 게시글 상세 (토큰 검사 후 미인증 시 /login 이동) */}
          <Route element={<RequireAuth />}>
            {/* 작성 / 수정 */}
            <Route path="free/write" element={<PostWrite writeType="free" />} />
            <Route path="free/edit/:id" element={<PostWrite writeType="free" />} />
            <Route path="anon/write" element={<PostWrite writeType="anon" />} />
            <Route path="anon/edit/:id" element={<PostWrite writeType="anon" />} />
            <Route path="notice/write" element={<PostWrite writeType="notice" />} />
            <Route path="notice/edit/:id" element={<PostWrite writeType="notice" />} />   {/* 공지 수정 */}
            <Route path="faq/write" element={<FaqWrite />} />                             {/* FAQ 작성 */}
            <Route path="faq/edit/:id" element={<FaqWrite />} />                          {/* FAQ 수정 */}
            <Route path="qna/write" element={<QnaWrite />} />                             {/* Q&A 작성 */}
            <Route path="qna/edit/:id" element={<QnaWrite />} />                          {/* Q&A 수정 */}
            <Route path="write/:type" element={<PostWrite />} />

            {/* 상세 */}
            <Route path="detail/:id" element={<PostDetail />} />            {/* 자유 · 익명 */}
          </Route>

          <Route path="notice/:id" element={<NoticeDetail />} />          {/* 공지사항 */}
          <Route path="qna/:id" element={<QnaDetail />} />                {/* Q&A */}
          {/* FAQ는 상세 페이지 없음 (목록에서 펼쳐서 봄) */}
        </Route>

        <Route path="/board/*" element={<Navigate to="/post/free" replace />} />
        <Route path="/live" element={<Live />} />

       <Route path="/admin/manage" element={<AdminMain />} />             {/* 🛡️ 회원 · 금칙어 · 사진 심사 */}

        <Route path="/admin" element={<AdminDashboard />} />               {/* 📊 관리자 메인 통계 대시보드 */}

        <Route path="/admin/live" element={<LiveAdmin />} />
        <Route path="/admin/reports" element={<AdminReport />} />          {/* 🛡️ 관리자 신고 · 블랙리스트 */}
        <Route path="/mypage" element={<MyPage />} />
        <Route path="/ticket" element={<Ticket />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/chatting/:roomId" element={<Chatting />} />
        {/* 채팅방 목록 페이지는 홈으로 통합됨 — 예전 주소는 홈으로 이동 */}
        <Route path="/chattingRoomList" element={<Navigate to="/" replace />} />

        {/* 블라인드 (blind) 라우트 */}
        <Route path='/chat/:roomSeq' element={<BlindChatting />} />
      </Route>

      {/* 온보딩: 상단 바 없이 단독 화면 */}
      <Route path="/onboarding" element={<Onboarding />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}

export default App;
