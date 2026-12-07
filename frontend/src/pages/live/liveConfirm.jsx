import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './live.module.css';

// 브라우저 confirm/prompt 대신 쓰는 확인 모달 (로그아웃 모달과 같은 모양)
//
// const [confirm, confirmDialog] = useConfirm();
// if (!(await confirm({ title: '강퇴', message: '...', confirmText: '강퇴', danger: true }))) return;
// const reason = await confirm({ title: '강제 종료', input: { placeholder: '사유' } }); // 취소면 null
// ... return <>{confirmDialog}</>;
export function useConfirm() {
  const [dialog, setDialog] = useState(null); // { title, message, confirmText, danger, input }
  const [value, setValue] = useState('');
  const resolveRef = useRef(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        resolveRef.current?.(options.input ? null : false); // 이전 창이 열려 있으면 취소 처리
        resolveRef.current = resolve;
        setValue('');
        setDialog(options);
      }),
    []
  );

  const close = useCallback(
    (ok) => {
      const resolve = resolveRef.current;
      resolveRef.current = null;
      const isPrompt = Boolean(dialog?.input);
      setDialog(null);
      if (!resolve) return;
      if (isPrompt) resolve(ok ? value : null);
      else resolve(ok);
    },
    [dialog, value]
  );

  // 화면을 떠나면 열린 창은 취소로 처리
  useEffect(() => () => resolveRef.current?.(false), []);

  useEffect(() => {
    if (!dialog) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter' && !e.isComposing) close(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, close]);

  const element = dialog
    ? createPortal(
        <div className={styles.confirmBackdrop} onClick={() => close(false)}>
          <div
            className={styles.confirmBox}
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
          >
            <div className={dialog.danger ? styles.confirmIconDanger : styles.confirmIcon}>
              {dialog.icon ?? (dialog.danger ? '!' : '?')}
            </div>
            <h3 className={styles.confirmTitle}>{dialog.title}</h3>
            {dialog.message && <p className={styles.confirmMessage}>{dialog.message}</p>}
            {dialog.input && (
              <input
                className={styles.confirmInput}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={dialog.input.placeholder}
                maxLength={dialog.input.maxLength ?? 200}
                autoFocus
              />
            )}
            <div className={styles.confirmButtons}>
              <button type="button" className={styles.confirmCancel} onClick={() => close(false)}>
                {dialog.cancelText ?? '취소'}
              </button>
              <button
                type="button"
                className={dialog.danger ? styles.confirmDanger : styles.confirmOk}
                onClick={() => close(true)}
                autoFocus={!dialog.input}
              >
                {dialog.confirmText ?? '확인'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return [confirm, element];
}
