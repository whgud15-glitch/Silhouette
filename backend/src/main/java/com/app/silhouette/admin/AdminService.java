package com.app.silhouette.admin;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import com.app.silhouette.blind.BlindChatService;
import com.app.silhouette.commons.AuthMemberService;
import com.app.silhouette.mypage.MyPageService;
import com.app.silhouette.profile.ProfileDAO;
import com.app.silhouette.profile.ProfileImageDTO;
import com.app.silhouette.profile.ProfileService;

@Service
public class AdminService {

	private final AdminDAO adminDao;
	private final SightEngineService sightEngineService;
	private final AuthMemberService authMemberService;
	private final ProfileDAO profileDao;
	private final ProfileService profileService;
	private final BlindChatService blindChatService;
	private final MyPageService myPageService;
	private final BannedWordFilter bannedWordFilter;

	public AdminService(AdminDAO adminDao, SightEngineService sightEngineService, AuthMemberService authMemberService,
			ProfileDAO profileDao, ProfileService profileService, BlindChatService blindChatService,
			MyPageService myPageService, BannedWordFilter bannedWordFilter) {
		this.adminDao = adminDao;
		this.sightEngineService = sightEngineService;
		this.authMemberService = authMemberService;
		this.profileDao = profileDao;
		this.profileService = profileService;
		this.blindChatService = blindChatService;
		this.myPageService = myPageService;
		this.bannedWordFilter = bannedWordFilter;
	}

	@Transactional(readOnly = true)
	public List<AdminMemberDTO> getMemberList(String authorization) {
		authMemberService.adminMember(authorization);
		return adminDao.selectAllMembers();
	}

	@Transactional
	public void addBlacklist(String authorization, AdminMemberDTO adminMemberDto) {
		com.app.silhouette.commons.AuthMemberDTO admin = authMemberService.adminMember(authorization);
		if (admin != null) {
			adminMemberDto.setAdminSeq(admin.getMemberSeq());
		}
		adminDao.insertBlacklist(adminMemberDto);
		adminDao.updateMemberStatus(adminMemberDto.getMemberSeq(), "SUSPENDED");
	}

	@Transactional
	public void releaseBlacklist(String authorization, Long memberSeq) {
		com.app.silhouette.commons.AuthMemberDTO admin = authMemberService.adminMember(authorization);
		Long adminSeq = admin != null ? admin.getMemberSeq() : null;
		adminDao.releaseBlacklist(memberSeq, adminSeq);
		adminDao.updateMemberStatus(memberSeq, "ACTIVE");
	}

	@Transactional
	public void deleteMember(String authorization, Long memberSeq) {
		authMemberService.adminMember(authorization);
		myPageService.deleteMemberBoardAndBeautyTestData(memberSeq);
		adminDao.deleteMember(memberSeq);
	}

	@Transactional(readOnly = true)
	public List<BannedWordDTO> getBannedWords(String authorization) {
		authMemberService.adminMember(authorization);
		return adminDao.selectAllBannedWords();
	}

	@Transactional
	public void addBannedWord(String authorization, BannedWordDTO bannedWordDto) {
		authMemberService.adminMember(authorization);
		adminDao.insertBannedWord(bannedWordDto);
		reloadBannedWordsAfterCommit();
	}

	@Transactional
	public void removeBannedWord(String authorization, Long bannedWordSeq) {
		authMemberService.adminMember(authorization);
		adminDao.deleteBannedWord(bannedWordSeq);
		reloadBannedWordsAfterCommit();
	}

	private void reloadBannedWordsAfterCommit() {
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					bannedWordFilter.reload();
				}
			});
		} else {
			bannedWordFilter.reload();
		}
	}

	public String filterText(String content) {
		return bannedWordFilter.filter(content);
	}

	@Transactional
	public List<PhotoReviewDTO> getPhotoReviews(String authorization, String status) {
		authMemberService.adminMember(authorization);
		return adminDao.selectPhotoReviews(status);
	}

	@Transactional
	public Map<String, Object> analyzePhotoFile(String authorization, MultipartFile file) {
		authMemberService.adminMember(authorization);
		double aiScore = sightEngineService.detectAiGeneratedScore(file);
		boolean isAiSuspect = aiScore >= 70.0;

		Map<String, Object> result = new HashMap<>();
		result.put("aiScore", aiScore);
		result.put("isAiSuspect", isAiSuspect);
		result.put("verdict", isAiSuspect ? "AI 생성 의심 사진 (반려 권장)" : "실제 인물 사진 정상 범위");
		return result;
	}

	@Transactional
	public PhotoReviewDTO recheckPhotoReviewByAi(String authorization, Long photoReviewSeq) {
		authMemberService.adminMember(authorization);
		PhotoReviewDTO photo = adminDao.selectPhotoReviewBySeq(photoReviewSeq);
		if (photo == null) {
			throw new IllegalArgumentException("존재하지 않는 심사 대상 사진입니다");
		}

		double aiScore = 0.0;
		if (photo.getMemberSeq() != null) {
			Long imgSeq = null;
			if (photo.getPhotoUrl() != null && photo.getPhotoUrl().contains("/image/")) {
				try {
					String seqPart = photo.getPhotoUrl().substring(photo.getPhotoUrl().lastIndexOf("/") + 1);
					imgSeq = Long.parseLong(seqPart);
				} catch (Exception ignored) {}
			}
			ProfileImageDTO targetImage = null;
			if (imgSeq != null) {
				try {
					targetImage = profileService.selectProfileImageOne(imgSeq);
				} catch (Exception ignored) {}
			}
			if (targetImage == null) {
				List<ProfileImageDTO> images = profileDao.selectProfileImages(photo.getMemberSeq());
				if (images != null && !images.isEmpty()) {
					targetImage = images.get(0);
				}
			}
			if (targetImage != null) {
				byte[] imageBytes = profileService.readImageBytes(targetImage.getStoredName());
				aiScore = sightEngineService.detectAiGeneratedScore(imageBytes, targetImage.getOriginalName());
			}
		}

		String isAiSuspect = aiScore >= 70.0 ? "Y" : "N";

		adminDao.updatePhotoAiScore(photoReviewSeq, aiScore, isAiSuspect);
		photo.setAiScore(aiScore);
		photo.setIsAiSuspect(isAiSuspect);
		return photo;
	}

	@Transactional
	public void decidePhotoReview(String authorization, PhotoReviewDTO photoReviewDto) {
		authMemberService.adminMember(authorization);
		adminDao.updatePhotoReviewDecision(photoReviewDto);

		// 심사 승인/반려 시 해당 회원의 PROFILE_IMAGE 상태도 함께 동기화 (심사된 사진 1장 우선)
		PhotoReviewDTO photo = adminDao.selectPhotoReviewBySeq(photoReviewDto.getPhotoReviewSeq());
		if (photo != null && photo.getMemberSeq() != null) {
			Long profileImageSeq = null;
			if (photo.getPhotoUrl() != null && photo.getPhotoUrl().contains("/api/profile/image/")) {
				try {
					String seqStr = photo.getPhotoUrl().substring(photo.getPhotoUrl().lastIndexOf("/") + 1);
					profileImageSeq = Long.parseLong(seqStr);
				} catch (NumberFormatException ignored) {}
			}
			adminDao.updateProfileImageStatus(photo.getMemberSeq(), profileImageSeq, photoReviewDto.getStatus());
		}
	}

	@Transactional(readOnly = true)
	public BlindConfigDTO getBlindConfig(String authorization) {
		authMemberService.adminMember(authorization);
		return new BlindConfigDTO(
				blindChatService.getTimeLimitMin(),
				blindChatService.getVoteSeconds(),
				blindChatService.getDailyMatchLimit(),
				blindChatService.getIdealDailyLimit(),
				blindChatService.isMatchingEnabled()
		);
	}

	@Transactional
	public BlindConfigDTO updateBlindConfig(String authorization, BlindConfigDTO dto) {
		authMemberService.adminMember(authorization);
		if (dto.getTimeLimitMin() <= 0 || dto.getVoteSeconds() <= 0 || dto.getDailyMatchLimit() < 0 || dto.getIdealDailyLimit() < 0) {
			throw new IllegalArgumentException("제한 시간과 투표 시간은 1 이상이어야 하고, 무료 매칭 제한 횟수는 0 이상이어야 합니다.");
		}
		blindChatService.setTimeLimitMin(dto.getTimeLimitMin());
		blindChatService.setVoteSeconds(dto.getVoteSeconds());
		blindChatService.setDailyMatchLimit(dto.getDailyMatchLimit());
		blindChatService.setIdealDailyLimit(dto.getIdealDailyLimit());
		blindChatService.setMatchingEnabled(dto.isMatchingEnabled());
		blindChatService.persistBlindConfig();
		return new BlindConfigDTO(
				blindChatService.getTimeLimitMin(),
				blindChatService.getVoteSeconds(),
				blindChatService.getDailyMatchLimit(),
				blindChatService.getIdealDailyLimit(),
				blindChatService.isMatchingEnabled()
		);
	}
}