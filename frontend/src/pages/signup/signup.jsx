
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Client from '../../api/client';
import { INITIAL_TERMS } from '../../mockData';
import styles from './signup.module.css';
import toast from '../../utils/toast';

// 만 19세 이상만 가입 가능 (오늘 날짜 기준 만 19세가 되는 최대 생년월일 YYYY-MM-DD)
const getMaxAdultDate = () => {
  const today = new Date();
  const year = today.getFullYear() - 19;
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function Signup() {
  const navigate = useNavigate();
  const maxAdultDate = useMemo(() => getMaxAdultDate(), []);

  // 현재 스텝 상태
  const [currentStep, setCurrentStep] = useState(1);

  // 회원가입 입력 폼
  const [formData, setFormData] = useState({
    loginId: '',
    password: '',
    passwordConfirm: '',
    name: '',
    nickname: '',
    phone: '',
    email: '',
    gender: 'FEMALE',
    birthDate: '',
    zipcode: '',
    address1: '',
    address2: ''
  });

  // 유효성 에러 및 피드백 상태
  const [errors, setErrors] = useState({});
  const [idCheckStatus, setIdCheckStatus] = useState(null);
  const [idCheckMessage, setIdCheckMessage] = useState('');
  const [nicknameCheckStatus, setNicknameCheckStatus] = useState(null);
  const [nicknameCheckMessage, setNicknameCheckMessage] = useState('');

  // 휴대폰 본인인증 (Solapi SMS) 상태
  const [phoneAuthCode, setPhoneAuthCode] = useState('');
  const [isPhoneSending, setIsPhoneSending] = useState(false);
  const [isPhoneCodeSent, setIsPhoneCodeSent] = useState(false);
  const [isPhoneVerifying, setIsPhoneVerifying] = useState(false);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [phoneAuthStatus, setPhoneAuthStatus] = useState(null);
  const [phoneAuthMessage, setPhoneAuthMessage] = useState('');
  const [phoneTimer, setPhoneTimer] = useState(0);

  useEffect(() => {
    if (!isPhoneCodeSent || isPhoneVerified || phoneTimer <= 0) return;
    const interval = setInterval(() => {
      setPhoneTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPhoneCodeSent, isPhoneVerified, phoneTimer]);

  // 비밀번호 확인 상태
  const [pwConfirmMessage, setPwConfirmMessage] = useState('');
  const [isPwMatched, setIsPwMatched] = useState(false);

  // 약관 동의 상태
  const [agreedTerms, setAgreedTerms] = useState({
    1: false,
    2: false,
    3: false
  });

  const [expandedTerm, setExpandedTerm] = useState(null);

  // 회원가입 완료 데이터
  const [completedMember, setCompletedMember] = useState(null);

  // 정규식
  const regexId = /^(?=.*[a-z])(?=.*\d)[a-z0-9]{8,20}$/;

  const regexPassword =
    /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*()_+[\]{};':"\\|,.<>/?~`-]).{8,20}$/;

  const regexEmail =
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  const regexName = /^[가-힣]{2,10}$/;
  const regexNickname = /^[a-zA-Z0-9가-힣]{2,20}$/;
  const regexPhone = /^\d{3}-\d{3,4}-\d{4}$/;

  // 특정 필드 에러 제거 헬퍼
  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // 입력값 변경
  const handleChange = (e) => {
    const { name, value } = e.target;

    // 휴대폰 번호 자동 하이픈
    if (name === 'phone') {
      const numbers = value.replace(/[^0-9]/g, '');
      let formattedPhone = numbers;

      if (numbers.length > 3 && numbers.length <= 7) {
        formattedPhone =
          `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
      } else if (numbers.length > 7) {
        formattedPhone =
          `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7, 11)}`;
      }

      setFormData((prev) => ({
        ...prev,
        [name]: formattedPhone
      }));

      if (regexPhone.test(formattedPhone)) {
        clearFieldError('phone');
      }

      setIsPhoneCodeSent(false);
      setIsPhoneVerified(false);
      setPhoneAuthCode('');
      setPhoneAuthStatus(null);
      setPhoneAuthMessage('');
      setPhoneTimer(0);

      return;
    }

    // 아이디 변경 시 중복검사 초기화 및 형식 충족 시 에러 제거
    if (name === 'loginId') {
      setIdCheckStatus(null);
      setIdCheckMessage('');
      if (regexId.test(value)) {
        clearFieldError('loginId');
      }
    }

    // 닉네임 변경 시 중복검사 초기화 및 형식 충족 시 에러 제거
    if (name === 'nickname') {
      setNicknameCheckStatus(null);
      setNicknameCheckMessage('');
      const trimmed = value.trim();
      if (
        trimmed &&
        regexNickname.test(value) &&
        !value.toLowerCase().includes('admin') &&
        !value.includes('관리자')
      ) {
        clearFieldError('nickname');
      }
    }

    // 비밀번호 변경 시 비밀번호 확인 상태 초기화 및 형식 충족 시 에러 제거
    if (name === 'password' || name === 'passwordConfirm') {
      setPwConfirmMessage('');
      setIsPwMatched(false);
      if (name === 'password' && regexPassword.test(value)) {
        clearFieldError('password');
      }
    }

    // 성명 형식 충족 시 에러 제거
    if (name === 'name' && regexName.test(value)) {
      clearFieldError('name');
    }

    // 이메일 형식 충족 시 에러 제거
    if (name === 'email' && regexEmail.test(value)) {
      clearFieldError('email');
    }

    // 생년월일 변경 시 만 19세 이상 성인 여부 실시간 검증
    if (name === 'birthDate') {
      if (value && value > maxAdultDate) {
        setErrors((prev) => ({
          ...prev,
          birthDate: '만 19세 이상의 성인만 가입할 수 있습니다.'
        }));
      } else if (value) {
        clearFieldError('birthDate');
      }
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // 비밀번호 확인
  const handlePasswordConfirmKeyUp = (e) => {
    const currentConfirmVal = e.target.value;

    if (!currentConfirmVal) {
      setPwConfirmMessage('');
      setIsPwMatched(false);
      return;
    }

    if (
      formData.password &&
      currentConfirmVal === formData.password
    ) {
      setPwConfirmMessage('비밀번호가 확인되었습니다.');
      setIsPwMatched(true);
    } else {
      setPwConfirmMessage('비밀번호가 틀립니다.');
      setIsPwMatched(false);
    }
  };

  // 아이디 중복 확인
  const handleCheckIdDuplicate = async () => {
    if (!formData.loginId.trim()) {
      setIdCheckStatus('INVALID');
      setIdCheckMessage('아이디를 먼저 입력해 주세요.');
      return;
    }

    if (!regexId.test(formData.loginId)) {
      setIdCheckStatus('INVALID');
      setIdCheckMessage(
        '아이디는 영문 소문자와 숫자를 각각 1개 이상 포함한 8~20자리여야 합니다.'
      );
      return;
    }

    try {
      const resp = await Client.get(
        '/members/idCheck',
        {
          params: {
            loginId: formData.loginId
          }
        }
      );

      if (resp.data === true) {
        setIdCheckStatus('SUCCESS');
        setIdCheckMessage('사용 가능한 아이디입니다.');
        clearFieldError('loginId');
        toast.success('사용 가능한 아이디입니다.');
      } else {
        setIdCheckStatus('DUPLICATE');
        setIdCheckMessage('이미 사용 중인 아이디입니다.');
        toast.error('이미 사용 중인 아이디입니다.');
      }

    } catch (error) {
      console.log(error);
      setIdCheckStatus('INVALID');
      setIdCheckMessage('아이디 중복 확인에 실패했습니다.');
      toast.error('아이디 중복 확인에 실패했습니다.');
    }
  };

  // 닉네임 중복 확인
  const handleCheckNicknameDuplicate = async () => {
    const nick = formData.nickname.trim();
    if (!nick) {
      setNicknameCheckStatus('INVALID');
      setNicknameCheckMessage('닉네임을 먼저 입력해 주세요.');
      toast.warning('닉네임을 먼저 입력해 주세요.');
      return;
    }

    if (!regexNickname.test(nick)) {
      setNicknameCheckStatus('INVALID');
      setNicknameCheckMessage(
        '닉네임은 영문, 숫자, 한글로 2~20자리 입력해 주세요.'
      );
      toast.warning('닉네임은 영문, 숫자, 한글로 2~20자리 입력해 주세요.');
      return;
    }

    if (nick.toLowerCase().includes('admin') || nick.includes('관리자')) {
      setNicknameCheckStatus('INVALID');
      setNicknameCheckMessage("닉네임에 'admin' 또는 '관리자'는 포함할 수 없습니다.");
      toast.error("닉네임에 'admin' 또는 '관리자'는 포함할 수 없습니다.");
      return;
    }

    try {
      const resp = await Client.get(
        '/members/nicknameCheck',
        {
          params: {
            nickname: nick,
          },
        }
      );

      if (resp.data === true) {
        setNicknameCheckStatus('SUCCESS');
        setNicknameCheckMessage('사용 가능한 닉네임입니다.');
        clearFieldError('nickname');
        toast.success('사용 가능한 닉네임입니다.');
      } else {
        setNicknameCheckStatus('DUPLICATE');
        setNicknameCheckMessage('이미 사용 중인 닉네임입니다.');
        toast.error('이미 사용 중인 닉네임입니다.');
      }

    } catch (error) {
      console.log(error);
      setNicknameCheckStatus('INVALID');
      setNicknameCheckMessage('닉네임 중복 확인에 실패했습니다.');
      toast.error('닉네임 중복 확인에 실패했습니다.');
    }
  };

  // 휴대폰 본인인증 (Solapi SMS 발송)
  const handlePhoneAuth = async () => {
    if (!regexPhone.test(formData.phone)) {
      setPhoneAuthStatus('ERROR');
      setPhoneAuthMessage('핸드폰 번호를 010-XXXX-XXXX 양식으로 먼저 입력해 주세요.');
      toast.warning('핸드폰 번호를 010-XXXX-XXXX 양식으로 먼저 입력해 주세요.');
      return;
    }

    try {
      setIsPhoneSending(true);
      setPhoneAuthStatus(null);
      setPhoneAuthMessage('');

      const resp = await Client.post('/members/phone/send', {
        phone: formData.phone
      });

      setIsPhoneCodeSent(true);
      setIsPhoneVerified(false);
      setPhoneAuthCode('');
      setPhoneTimer(180);
      setPhoneAuthStatus('SENT');
      const msg = resp.data?.message || '인증번호가 발송되었습니다.';
      setPhoneAuthMessage(msg);
      toast.success(msg);
    } catch (error) {
      const errMsg = error.response?.data?.message || '인증번호 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.';
      setPhoneAuthStatus('ERROR');
      setPhoneAuthMessage(errMsg);
      toast.error(errMsg);
    } finally {
      setIsPhoneSending(false);
    }
  };

  // 휴대폰 인증번호 검증
  const handleVerifyPhoneCode = async () => {
    if (!phoneAuthCode.trim() || phoneAuthCode.trim().length !== 6) {
      setPhoneAuthStatus('ERROR');
      setPhoneAuthMessage('6자리 인증번호를 입력해 주세요.');
      toast.warning('6자리 인증번호를 입력해 주세요.');
      return;
    }

    try {
      setIsPhoneVerifying(true);
      const resp = await Client.post('/members/phone/verify', {
        phone: formData.phone,
        code: phoneAuthCode.trim()
      });

      setIsPhoneVerified(true);
      setPhoneTimer(0);
      setPhoneAuthStatus('SUCCESS');
      const successMsg = resp.data?.message || '휴대폰 본인인증이 완료되었습니다.';
      setPhoneAuthMessage(successMsg);
      toast.success(successMsg);
      setErrors((prev) => ({ ...prev, phone: undefined }));
    } catch (error) {
      setIsPhoneVerified(false);
      setPhoneAuthStatus('ERROR');
      const errMsg = error.response?.data?.message || '인증번호 확인에 실패했습니다.';
      setPhoneAuthMessage(errMsg);
      toast.error(errMsg);
    } finally {
      setIsPhoneVerifying(false);
    }
  };

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? `0${s}` : s}`;
  };

  // 카카오 우편번호 검색
  const handleOpenKakaoPostcode = () => {
    const Postcode =
      window.daum?.Postcode || window.kakao?.Postcode;

    if (!Postcode) {
      const script = document.createElement('script');

      script.src =
        'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

      script.onload = () => {
        const LoadedPostcode =
          window.daum?.Postcode || window.kakao?.Postcode;

        if (LoadedPostcode) {
          executePostcode(LoadedPostcode);
        }
      };

      document.head.appendChild(script);
      return;
    }

    executePostcode(Postcode);
  };

  const executePostcode = (PostcodeConstructor) => {
    new PostcodeConstructor({
      oncomplete: function (data) {
        let fullAddress = data.address;
        let extraAddress = '';

        if (data.addressType === 'R') {
          if (
            data.bname !== '' &&
            /[동|로|가]$/g.test(data.bname)
          ) {
            extraAddress += data.bname;
          }

          if (
            data.buildingName !== '' &&
            data.apartment === 'Y'
          ) {
            extraAddress +=
              extraAddress !== ''
                ? `, ${data.buildingName}`
                : data.buildingName;
          }

          if (extraAddress !== '') {
            extraAddress = ` (${extraAddress})`;
          }

          fullAddress += extraAddress;
        }

        setFormData((prev) => ({
          ...prev,
          zipcode: data.zonecode,
          address1: fullAddress,
          address2: ''
        }));

        setErrors((prev) => ({
          ...prev,
          address: null
        }));

        setTimeout(() => {
          const addr2Input =
            document.getElementById('address2');

          if (addr2Input) {
            addr2Input.focus();
          }
        }, 100);
      }
    }).open();
  };

  // 1단계 유효성 검사
  const handleStep1Next = (e) => {
    e.preventDefault();

    const newErrors = {};

    if (!regexId.test(formData.loginId)) {
      newErrors.loginId =
        '영문 소문자 + 숫자 포함 8~20자리로 입력해 주세요.';
    } else if (idCheckStatus !== 'SUCCESS') {
      newErrors.loginId =
        '아이디 중복 검사를 진행해 주세요.';
    }

    if (!regexPassword.test(formData.password)) {
      newErrors.password =
        '영문 대소문자, 숫자, 특수기호 포함 8~20자리여야 합니다.';
    }

    if (!formData.passwordConfirm) {
      newErrors.passwordConfirm =
        '비밀번호 확인을 입력해 주세요.';
    } else if (
      formData.password !== formData.passwordConfirm
    ) {
      newErrors.passwordConfirm =
        '비밀번호가 틀립니다.';
    }

    if (!regexName.test(formData.name)) {
      newErrors.name =
        '이름은 한글 2~10자리로 입력해 주세요.';
    }

    if (!formData.nickname.trim()) {
      newErrors.nickname = '닉네임을 입력해 주세요.';
    } else if (!regexNickname.test(formData.nickname)) {
      newErrors.nickname =
        '닉네임은 영문, 숫자, 한글로 2~20자리 입력해 주세요.';
    } else if (
      formData.nickname.toLowerCase().includes('admin') ||
      formData.nickname.includes('관리자')
    ) {
      newErrors.nickname = "닉네임에 'admin' 또는 '관리자'는 포함할 수 없습니다.";
    } else if (nicknameCheckStatus !== 'SUCCESS') {
      newErrors.nickname = '닉네임 중복 검사를 진행해 주세요.';
    }

    if (!regexEmail.test(formData.email)) {
      newErrors.email =
        '올바른 이메일 양식을 입력해 주세요.';
    }

    if (!regexPhone.test(formData.phone)) {
      newErrors.phone =
        '핸드폰 번호를 010-XXXX-XXXX 양식으로 입력해 주세요.';
    } else if (!isPhoneVerified) {
      newErrors.phone =
        '휴대폰 본인인증을 완료해 주세요.';
    }

    if (!formData.birthDate) {
      newErrors.birthDate =
        '생년월일을 선택해 주세요.';
    } else if (formData.birthDate > maxAdultDate) {
      newErrors.birthDate =
        '만 19세 이상의 성인만 가입할 수 있습니다.';
    }

    if (!formData.zipcode || !formData.address1) {
      newErrors.address =
        '우편번호 검색을 통해 주소를 입력해 주세요.';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      setCurrentStep(2);
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };

  // 약관 동의
  const handleToggleTerm = (seq) => {
    setAgreedTerms((prev) => ({
      ...prev,
      [seq]: !prev[seq]
    }));
  };

  // 전체 약관 동의
  const handleToggleAllTerms = () => {
    const allChecked =
      Object.values(agreedTerms).every(Boolean);

    const updated = {};

    INITIAL_TERMS.forEach((term) => {
      updated[term.termsSeq] = !allChecked;
    });

    setAgreedTerms(updated);
  };

  // 회원가입 최종 제출
  const handleFinalSubmit = async (e) => {
    e.preventDefault();

    const requiredTerms = INITIAL_TERMS.filter(
      (t) => t.requiredYn === 'Y'
    );

    const allRequiredAgreed = requiredTerms.every(
      (t) => agreedTerms[t.termsSeq]
    );

    if (!allRequiredAgreed) {
      toast.warning(
        '필수 약관 및 개인정보 동의 항목에 모두 체크해 주셔야 가입이 가능합니다.'
      );
      return;
    }

    // 아이디 중복검사 여부 재확인
    if (idCheckStatus !== 'SUCCESS') {
      toast.warning('아이디 중복 검사를 진행해 주세요.');
      setCurrentStep(1);
      return;
    }

    // 닉네임 중복검사 여부 재확인
    if (nicknameCheckStatus !== 'SUCCESS') {
      toast.warning('닉네임 중복 검사를 진행해 주세요.');
      setCurrentStep(1);
      return;
    }

    // 휴대폰 본인인증 여부 재확인
    if (!isPhoneVerified) {
      toast.warning('휴대폰 본인인증을 완료해 주세요.');
      setCurrentStep(1);
      return;
    }

    try {
     const resp = await Client.post(
  '/members/signup',
  {
    member_Seq: null,
    login_Id: formData.loginId,
    password: formData.password,
    name: formData.name,
    nickname: formData.nickname,
    phone: formData.phone,
    email: formData.email,
    gender: formData.gender,
    birth_Date: formData.birthDate,
    zipcode: formData.zipcode,
    address1: formData.address1,
    address2: formData.address2 || '상세주소 없음',
    role: null,
    member_Status: null,
    created_At: null
  }
);

      const newMember = {
        ...formData,
        memberStatus: 'ACTIVE'
      };

      setCompletedMember(newMember);
      setCurrentStep(3);

      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });

      toast.success(resp.data || '회원가입 완료! 실루엣에 오신 것을 환영합니다.');

    } catch (error) {
      console.log(error);

      if (error.response) {
        toast.error(
          error.response.data || '회원가입에 실패했습니다.'
        );
      } else {
        toast.error(
          '서버에 연결할 수 없습니다. 백엔드 실행 상태를 확인해 주세요.'
        );
      }
    }
  };

  // 진행 단계 CSS
  const getProgressClass = () => {
    if (currentStep === 1) {
      return styles.stepProgressStep1;
    }

    if (currentStep === 2) {
      return styles.stepProgressStep2;
    }

    return styles.stepProgressStep3;
  };

  return (
    <div className={styles.card}>

      {/* 단계 표시 */}
      <div className={styles.stepStepper}>
        <div
          className={`${styles.stepProgressBar} ${getProgressClass()}`}
        />

        <div
          className={`${styles.stepItem} ${
            currentStep === 1
              ? styles.active
              : currentStep > 1
                ? styles.completed
                : ''
          }`}
        >
          <div className={styles.stepCircle}>
            {currentStep > 1 ? '✓' : '1'}
          </div>
          <span className={styles.stepLabel}>
            내 정보 적기
          </span>
        </div>

        <div
          className={`${styles.stepItem} ${
            currentStep === 2
              ? styles.active
              : currentStep > 2
                ? styles.completed
                : ''
          }`}
        >
          <div className={styles.stepCircle}>
            {currentStep > 2 ? '✓' : '2'}
          </div>
          <span className={styles.stepLabel}>
            약관동의내용
          </span>
        </div>

        <div
          className={`${styles.stepItem} ${
            currentStep === 3 ? styles.active : ''
          }`}
        >
          <div className={styles.stepCircle}>3</div>
          <span className={styles.stepLabel}>
            회원가입완료
          </span>
        </div>
      </div>

      {/* 1단계 */}
      {currentStep === 1 && (
        <form
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
              e.preventDefault();
            }
          }}
        >
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              실루엣 회원가입
            </h2>
            <p className={styles.cardSubtitle}>
              새로운 인연을 위한 첫 걸음, 회원님의 정보를 입력해 주세요.
            </p>
          </div>

          {/* 아이디 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="loginId"
            >
              아이디 (LOGIN_ID) *
            </label>

            <div className={styles.inputWithButton}>
              <input
                id="loginId"
                name="loginId"
                type="text"
                className={styles.input}
                placeholder="예: silhouette01"
                value={formData.loginId}
                onChange={handleChange}
                autoComplete="username"
              />

              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleCheckIdDuplicate}
              >
                중복검사
              </button>
            </div>

            {idCheckMessage && (
              <div
                className={`${styles.validationMsg} ${
                  idCheckStatus === 'SUCCESS'
                    ? styles.success
                    : styles.error
                }`}
              >
                {idCheckStatus === 'SUCCESS' ? '✓ ' : '⚠️ '}
                {idCheckMessage}
              </div>
            )}

            {errors.loginId && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.loginId}
              </div>
            )}
          </div>

          {/* 비밀번호 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="password"
            >
              비밀번호 (PASSWORD) *
            </label>

            <input
              id="password"
              name="password"
              type="password"
              className={styles.input}
              placeholder="대소문자, 숫자, 특수문자 조합"
              value={formData.password}
              onChange={handleChange}
              autoComplete="new-password"
            />

            {errors.password && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.password}
              </div>
            )}
          </div>

          {/* 비밀번호 확인 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="passwordConfirm"
            >
              비밀번호 확인 *
            </label>

            <input
              id="passwordConfirm"
              name="passwordConfirm"
              type="password"
              className={styles.input}
              placeholder="비밀번호를 한번 더 입력해 주세요"
              value={formData.passwordConfirm}
              onChange={handleChange}
              onKeyUp={handlePasswordConfirmKeyUp}
              autoComplete="new-password"
            />

            {pwConfirmMessage && (
              <div
                className={`${styles.validationMsg} ${
                  isPwMatched
                    ? styles.success
                    : styles.error
                }`}
              >
                {isPwMatched ? '✓ ' : '⚠️ '}
                {pwConfirmMessage}
              </div>
            )}

            {errors.passwordConfirm && !pwConfirmMessage && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.passwordConfirm}
              </div>
            )}
          </div>

          {/* 성명 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="name"
            >
              성명 *
            </label>

            <input
              id="name"
              name="name"
              type="text"
              className={styles.input}
              placeholder="홍길동"
              value={formData.name}
              onChange={handleChange}
            />

            {errors.name && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.name}
              </div>
            )}
          </div>

          {/* 닉네임 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="nickname"
            >
              닉네임 (NICKNAME) *
            </label>

            <div className={styles.inputWithButton}>
              <input
                id="nickname"
                name="nickname"
                type="text"
                className={styles.input}
                placeholder="영문, 숫자, 한글 2~20자리"
                value={formData.nickname}
                onChange={handleChange}
              />

              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleCheckNicknameDuplicate}
              >
                중복검사
              </button>
            </div>

            {nicknameCheckMessage && (
              <div
                className={`${styles.validationMsg} ${
                  nicknameCheckStatus === 'SUCCESS'
                    ? styles.success
                    : styles.error
                }`}
              >
                {nicknameCheckStatus === 'SUCCESS' ? '✓ ' : '⚠️ '}
                {nicknameCheckMessage}
              </div>
            )}

            {errors.nickname && !nicknameCheckMessage && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.nickname}
              </div>
            )}
          </div>

          {/* 성별과 생년월일 */}
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label
                className={styles.formLabel}
                htmlFor="gender"
              >
                성별 *
              </label>

              <select
                id="gender"
                name="gender"
                className={styles.select}
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="FEMALE">여성 (Female)</option>
                <option value="MALE">남성 (Male)</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label
                className={styles.formLabel}
                htmlFor="birthDate"
              >
                생년월일 (만 19세 이상) *
              </label>

              <input
                id="birthDate"
                name="birthDate"
                type="date"
                className={styles.input}
                value={formData.birthDate}
                onChange={handleChange}
                max={maxAdultDate}
                min="1920-01-01"
              />

              {errors.birthDate && (
                <div className={`${styles.validationMsg} ${styles.error}`}>
                  ⚠️ {errors.birthDate}
                </div>
              )}
            </div>
          </div>

          {/* 휴대폰 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="phone"
            >
              휴대폰 번호 *
            </label>

            <div className={styles.inputWithButton}>
              <input
                id="phone"
                name="phone"
                type="tel"
                maxLength={13}
                className={styles.input}
                placeholder="010-1234-5678"
                value={formData.phone}
                onChange={handleChange}
                disabled={isPhoneVerified}
              />

              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handlePhoneAuth}
                disabled={isPhoneSending || isPhoneVerified}
              >
                {isPhoneVerified
                  ? '인증완료'
                  : isPhoneSending
                    ? '발송 중...'
                    : isPhoneCodeSent
                      ? '재전송'
                      : '본인확인 인증'}
              </button>
            </div>

            {isPhoneCodeSent && !isPhoneVerified && (
              <div className={styles.inputWithButton} style={{ marginTop: '8px' }}>
                <input
                  type="text"
                  maxLength={6}
                  className={styles.input}
                  placeholder={`인증번호 6자리 입력 (${formatTimer(phoneTimer)})`}
                  value={phoneAuthCode}
                  onChange={(e) => setPhoneAuthCode(e.target.value.replace(/[^0-9]/g, ''))}
                />
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleVerifyPhoneCode}
                  disabled={isPhoneVerifying || phoneTimer === 0}
                >
                  {isPhoneVerifying ? '확인 중...' : '인증 확인'}
                </button>
              </div>
            )}

            {phoneAuthMessage && (
              <div
                className={`${styles.validationMsg} ${
                  phoneAuthStatus === 'ERROR' ? styles.error : styles.success
                }`}
              >
                {phoneAuthStatus === 'ERROR' ? '⚠️ ' : '✔ '}
                {phoneAuthMessage}
              </div>
            )}

            {errors.phone && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.phone}
              </div>
            )}
          </div>

          {/* 이메일 */}
          <div className={styles.formGroup}>
            <label
              className={styles.formLabel}
              htmlFor="email"
            >
              이메일 *
            </label>

            <input
              id="email"
              name="email"
              type="email"
              className={styles.input}
              placeholder="example@silhouette.com"
              value={formData.email}
              onChange={handleChange}
            />

            {errors.email && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.email}
              </div>
            )}
          </div>

          {/* 주소 */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>
              주소 *
            </label>

            <div className={styles.addressSearchGroup}>
              <input
                type="text"
                name="zipcode"
                className={`${styles.input} ${styles.zipcodeInput}`}
                placeholder="우편번호"
                value={formData.zipcode}
                onClick={handleOpenKakaoPostcode}
                readOnly
              />

              <input
                type="text"
                name="address1"
                className={`${styles.input} ${styles.address1Input}`}
                placeholder="주소 검색을 클릭해 주세요"
                value={formData.address1}
                onClick={handleOpenKakaoPostcode}
                readOnly
              />

              <button
                type="button"
                className={`${styles.btnSecondary} ${styles.searchBtn}`}
                onClick={handleOpenKakaoPostcode}
              >
                🔍 주소 검색
              </button>
            </div>

            <input
              id="address2"
              type="text"
              name="address2"
              className={styles.input}
              placeholder="상세주소를 입력해 주세요"
              value={formData.address2}
              onChange={handleChange}
            />

            {errors.address && (
              <div className={`${styles.validationMsg} ${styles.error}`}>
                ⚠️ {errors.address}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`${styles.btnPrimary} ${styles.submitBtn}`}
            onClick={handleStep1Next}
          >
            다음: 약관 동의하기 ➔
          </button>

          <div className={styles.backBtnWrapper}>
            <button
              type="button"
              className={styles.btnOutline}
              onClick={() => navigate('/login')}
            >
              로그인 화면으로 돌아가기
            </button>
          </div>
        </form>
      )}

      {/* 2단계 */}
      {currentStep === 2 && (
        <form onSubmit={handleFinalSubmit}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              이용약관 및 개인정보 동의
            </h2>

            <p className={styles.cardSubtitle}>
              안전하고 진정성 있는 만남을 위해 약관을 확인해 주세요.
            </p>
          </div>

          {/* 전체 동의 */}
          <div className={styles.allAgreeCard}>
            <div className={styles.termsHeaderRow}>
              <label className={styles.termsCheckboxWrap}>
                <input
                  type="checkbox"
                  checked={Object.values(agreedTerms).every(Boolean)}
                  onChange={handleToggleAllTerms}
                />

                <span className={`${styles.termsTitleText} ${styles.allAgreeTitle}`}>
                  실루엣 모든 약관 및 개인정보 수집에 전체 동의합니다
                </span>
              </label>
            </div>
          </div>

          {/* 약관 목록 */}
          {INITIAL_TERMS.map((term) => (
            <div
              key={term.termsSeq}
              className={styles.termsCard}
            >
              <div className={styles.termsHeaderRow}>
                <label className={styles.termsCheckboxWrap}>
                  <input
                    type="checkbox"
                    checked={!!agreedTerms[term.termsSeq]}
                    onChange={() => handleToggleTerm(term.termsSeq)}
                  />

                  <span className={styles.termsTitleText}>
                    {term.title}

                    <span
                      className={`${styles.termsTag} ${
                        term.requiredYn === 'Y'
                          ? styles.termsTagReq
                          : styles.termsTagOpt
                      }`}
                    >
                      {term.requiredYn === 'Y' ? '필수' : '선택'}
                    </span>
                  </span>
                </label>

                <button
                  type="button"
                  className={styles.termsViewBtn}
                  onClick={() =>
                    setExpandedTerm(
                      expandedTerm === term.termsSeq
                        ? null
                        : term.termsSeq
                    )
                  }
                >
                  {expandedTerm === term.termsSeq
                    ? '닫기 ▲'
                    : '전문보기 ▼'}
                </button>
              </div>

              {expandedTerm === term.termsSeq && (
                <div className={styles.termsContentBox}>
                  <div className={styles.termsMeta}>
                    버전: {term.version} | 시행일: {term.effectiveAt}
                  </div>

                  {term.content}
                </div>
              )}
            </div>
          ))}

          <div className={styles.termsButtonGroup}>
            <button
              type="button"
              className={`${styles.btnOutline} ${styles.prevStepBtn}`}
              onClick={() => setCurrentStep(1)}
            >
              ⬅ 이전 단계
            </button>

            <button
              type="submit"
              className={`${styles.btnPrimary} ${styles.nextStepBtn}`}
            >
              동의하고 회원가입 완료 💖
            </button>
          </div>
        </form>
      )}

      {/* 3단계 */}
      {currentStep === 3 && completedMember && (
        <div className={styles.successBanner}>
          <div className={styles.successIconWrap}>
            🎉
          </div>

          <h2 className={`${styles.cardTitle} ${styles.successTitle}`}>
            실루엣 회원가입이 완료되었습니다!
          </h2>

          <p className={`${styles.cardSubtitle} ${styles.successSubtitle}`}>
            {completedMember.name}님, 당신만을 위한 특별한 인연이 기다리고 있습니다.
          </p>

          <div className={styles.summaryCard}>
            <div className={styles.summaryCardTitle}>
              ✓ 등록된 계정 요약
            </div>

            <div className={styles.summaryCardContent}>
              <div>
                • <strong>아이디:</strong> {completedMember.loginId}
              </div>

              <div>
                • <strong>성명 / 닉네임:</strong> {completedMember.name} ({completedMember.nickname})
              </div>

              <div>
                • <strong>연락처:</strong> {completedMember.phone}
              </div>

              <div>
                • <strong>이메일:</strong> {completedMember.email}
              </div>

              <div>
                • <strong>주소:</strong> [{completedMember.zipcode}] {completedMember.address1} {completedMember.address2}
              </div>

              <div>
                • <strong>회원상태:</strong> {completedMember.memberStatus} (정상)
              </div>
            </div>
          </div>

          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => navigate('/login')}
          >
            로그인하러 가기 ➔
          </button>
        </div>
      )}
    </div>
  );
}

export default Signup;
