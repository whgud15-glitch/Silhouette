package com.app.silhouette.admin;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;

import org.junit.jupiter.api.Test;

class BannedWordFilterTest {

	private BannedWordDTO word(String text, String replacement, String useYn) {
		BannedWordDTO dto = new BannedWordDTO();
		dto.setWord(text);
		dto.setReplacement(replacement);
		dto.setUseYn(useYn);
		return dto;
	}

	@Test
	void cachesAndFiltersLongerWordsFirstAndBypassChars() {
		AdminDAO dao = mock(AdminDAO.class);
		when(dao.selectAllBannedWords()).thenReturn(List.of(
				word("씨발", "***", "Y"),
				word("씨발아", "***", "Y"),
				word("비활성", "***", "N")
		));

		BannedWordFilter filter = new BannedWordFilter(dao);
		filter.reload();

		// 긴 단어('씨발아')가 짧은 단어('씨발')보다 먼저 치환되어 '아'가 남지 않아야 함
		assertEquals("야 *** 진짜", filter.filter("야 씨발아 진짜"));
		// 공백/특수문자 우회 입력도 차단
		assertEquals("야 *** 진짜", filter.filter("야 씨.발_아 진짜"));
		// USE_YN = 'N' 은 치환되지 않아야 함
		assertEquals("비활성 단어", filter.filter("비활성 단어"));
		// 캐시 사용으로 DB는 reload 시 1회만 조회되어야 함
		verify(dao, times(1)).selectAllBannedWords();
	}
}
