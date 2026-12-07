package com.app.silhouette.admin;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// BANNED_WORD 금칙어를 메모리에 캐싱하고 긴 단어부터 치환하는 공용 필터
// (AdminService → BlindChatService 순환 참조를 피하기 위해 AdminDAO만 의존하는 별도 컴포넌트로 분리)
@Component
public class BannedWordFilter {

	private static final Logger log = LoggerFactory.getLogger(BannedWordFilter.class);
	private static final String DEFAULT_REPLACEMENT = "***";

	private record Rule(Pattern pattern, String quotedReplacement) {
	}

	private final AdminDAO adminDao;
	private volatile List<Rule> cachedRules;

	public BannedWordFilter(AdminDAO adminDao) {
		this.adminDao = adminDao;
	}

	@EventListener(ApplicationReadyEvent.class)
	public void init() {
		reload();
	}

	// 관리자 추가·삭제 시 즉시 reload() 되며, DB 직접 수정분 반영을 위해 5분마다 주기적 갱신
	@Scheduled(fixedDelay = 300_000, initialDelay = 300_000)
	public void reload() {
		try {
			List<BannedWordDTO> words = adminDao.selectAllBannedWords();
			if (words == null || words.isEmpty()) {
				cachedRules = List.of();
				return;
			}

			List<BannedWordDTO> activeWords = new ArrayList<>();
			for (BannedWordDTO bw : words) {
				if (bw != null && "Y".equals(bw.getUseYn()) && bw.getWord() != null && !bw.getWord().isBlank()) {
					activeWords.add(bw);
				}
			}

			// 긴 단어 우선 정렬 (예: '느금마' → '느금', '씨발아' → '씨발' 순으로 매칭)
			activeWords.sort(Comparator.comparingInt((BannedWordDTO bw) -> bw.getWord().trim().length()).reversed());

			List<Rule> compiled = new ArrayList<>(activeWords.size());
			for (BannedWordDTO bw : activeWords) {
				String trimmedWord = bw.getWord().trim();
				List<String> quotedChars = new ArrayList<>();
				trimmedWord.codePoints().forEach(cp -> quotedChars.add(Pattern.quote(new String(Character.toChars(cp)))));
				if (quotedChars.isEmpty()) {
					continue;
				}
				// 공백 또는 특수문자(., _, -, ~ 등)를 섞어 우회하는 입력 방지
				String flexibleRegex = String.join("[\\s._~-]*", quotedChars);
				Pattern pattern = Pattern.compile(flexibleRegex, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
				String replacement = (bw.getReplacement() != null && !bw.getReplacement().isBlank())
						? bw.getReplacement()
						: DEFAULT_REPLACEMENT;
				compiled.add(new Rule(pattern, Matcher.quoteReplacement(replacement)));
			}
			cachedRules = List.copyOf(compiled);
		} catch (Exception e) {
			log.warn("금칙어 캐시 갱신 실패 (기존 목록 유지): {}", e.getMessage());
			if (cachedRules == null) {
				cachedRules = List.of();
			}
		}
	}

	public String filter(String content) {
		if (content == null || content.isBlank()) {
			return content;
		}
		List<Rule> rules = cachedRules;
		if (rules == null) {
			reload();
			rules = cachedRules;
		}
		if (rules == null || rules.isEmpty()) {
			return content;
		}
		String filtered = content;
		for (Rule rule : rules) {
			filtered = rule.pattern().matcher(filtered).replaceAll(rule.quotedReplacement());
		}
		return filtered;
	}
}
