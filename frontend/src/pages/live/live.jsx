import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import '@livekit/components-styles';
import useAuthStore from '../../stores/useAuthStore';
import { getLiveDetail, joinLive, resumeLive, startLive } from '../../api/live';
import { errorMessage } from './liveConstants';
import LiveLobby from './liveLobby';
import LiveRoom from './liveRoom';
import { toast } from '../../utils/toast';

function Live() {
  const id = useAuthStore((state) => state.id);
  const [conn, setConn] = useState(null); // { token, url, liveRoomSeq, myMemberSeq, room }
  const [isHost, setIsHost] = useState(false);

  // 로그인 안 했으면 로그인 페이지로
  if (!id) {
    return <Navigate to="/login" replace />;
  }

  // 방송 시작 (실패 시 throw → 폼에서 메시지 표시)
  const handleStart = async (body) => {
    const { data } = await startLive(body);
    let room = { ...body, liveRoomSeq: data.liveRoomSeq, hostSeq: data.myMemberSeq, hostLoginId: id };
    try {
      room = (await getLiveDetail(data.liveRoomSeq)).data;
    } catch {
      // 상세 조회 실패해도 방송은 진행
    }
    setIsHost(true);
    setConn({ ...data, room });
  };

  const handleWatch = async (liveRoomSeq) => {
    try {
      const { data } = await joinLive(liveRoomSeq);
        setIsHost(false);
      setConn({ ...data, liveRoomSeq: data.room.liveRoomSeq });
    } catch (e) {
      toast.error(errorMessage(e, '방송에 입장하지 못했어요.'));
    }
  };

  // 내 방송 이어하기 (다른 화면에 갔다가 돌아온 방송자)
  const handleResume = async (liveRoomSeq) => {
    try {
      const { data } = await resumeLive(liveRoomSeq);
        setIsHost(true);
      setConn(data);
    } catch (e) {
      toast.error(errorMessage(e, '방송에 다시 들어가지 못했어요.'));
    }
  };

  // 방송 화면을 떠날 때 안내는 페이지 대신 알림(토스트)으로 표시
  // type: success | info | warning | error
  const handleLeave = (text, type = 'info') => {
    setConn(null);
    setIsHost(false);
    if (text) toast[type](text, { id: 'live-leave' });
  };

  if (!conn) {
    return <LiveLobby myId={id} onStart={handleStart} onWatch={handleWatch} onResume={handleResume} />;
  }
  return <LiveRoom key={conn.liveRoomSeq} conn={conn} isHost={isHost} onLeave={handleLeave} />;
}

export default Live;
