import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function SiswaTabGuard({ children }) {
  const location = useLocation();
  const [showWarning, setShowWarning] = useState(false);
  const lastViolationTimeRef = useRef(0);
  const pendingAckRef = useRef(false);

  // Hanya pantau saat siswa sedang mengerjakan soal Pretest atau Posttest (/siswa/ujian)
  const isGuardedRoute = location.pathname.startsWith('/siswa/ujian');

  // Reset status peringatan setiap kali keluar dari halaman pengerjaan ujian
  useEffect(() => {
    if (!isGuardedRoute) {
      setShowWarning(false);
      pendingAckRef.current = false;
      sessionStorage.removeItem('siswa_warn_count');
    }
  }, [isGuardedRoute]);

  // Matikan peringatan begitu ujian sudah disubmit (mis. saat dialog "Jawaban Terkirim" tampil)
  useEffect(() => {
    const handleClear = () => {
      setShowWarning(false);
      pendingAckRef.current = false;
      sessionStorage.removeItem('siswa_warn_count');
    };
    window.addEventListener('anti-cheat-clear', handleClear);
    return () => window.removeEventListener('anti-cheat-clear', handleClear);
  }, []);

  const handleViolation = useCallback(() => {
    if (!isGuardedRoute) return;
    if (sessionStorage.getItem('ujian_submitted') === 'true') return;

    const now = Date.now();
    // Debounce 1.5 detik agar event ganda (blur + visibilitychange) dalam satu kali pindah tidak terhitung 2 kali
    if (now - lastViolationTimeRef.current < 1500) {
      return;
    }
    lastViolationTimeRef.current = now;

    const currentCount = parseInt(sessionStorage.getItem('siswa_warn_count') || '0', 10) + 1;
    sessionStorage.setItem('siswa_warn_count', currentCount.toString());
    console.warn(`[Anti-Cheat Ujian] Pelanggaran ke-${currentCount} pada: ${location.pathname}`);

    if (currentCount >= 2) {
      // Pelanggaran ke-2 saat ujian: simpan jawaban otomatis lalu keluarkan siswa
      pendingAckRef.current = false;
      setShowWarning(false);
      window.dispatchEvent(new CustomEvent('anti-cheat-force-submit'));
    } else {
      // Pelanggaran ke-1: Tampilkan modal peringatan 1x
      pendingAckRef.current = true;
      setShowWarning(true);
    }
  }, [isGuardedRoute, location.pathname]);

  useEffect(() => {
    if (!isGuardedRoute) return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleViolation();
      } else if (pendingAckRef.current) {
        setShowWarning(true);
      }
    };

    const onBlur = () => {
      handleViolation();
    };

    const onFocus = () => {
      if (pendingAckRef.current) {
        setShowWarning(true);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [isGuardedRoute, handleViolation]);

  const handleAcknowledge = () => {
    pendingAckRef.current = false;
    setShowWarning(false);
  };

  return (
    <>
      {children}

      {/* Modal Peringatan 1x khusus saat mengerjakan Pretest & Posttest */}
      {isGuardedRoute && showWarning && (
        <div
          className="m-overlay"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 999999,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="m-modal nv-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="guard-warn-title"
            aria-describedby="guard-warn-desc"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '380px',
              width: '100%',
              background: '#ffffff',
              borderRadius: '24px',
              padding: '28px 22px',
              textAlign: 'center',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              animation: 'm-slideUp 0.3s ease',
            }}
          >
            <div className="nv-dialog-icon" style={{ background: '#FEE2E2', color: '#DC2626' }}>
              <ShieldAlert size={28} strokeWidth={2} />
            </div>
            <h3 id="guard-warn-title" style={{ color: '#DC2626', fontSize: '18px', fontWeight: 800, margin: '0 0 8px' }}>
              Peringatan Ujian!
            </h3>
            <p id="guard-warn-desc" style={{ fontSize: '13px', lineHeight: 1.5, color: '#4B5563', margin: '0 0 10px' }}>
              Sistem mendeteksi Anda <strong>berpindah atau keluar dari tab web Si Iklim Muda</strong> saat mengerjakan ujian.
            </p>
            <div
              style={{
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                borderRadius: '10px',
                padding: '12px 14px',
                margin: '10px 0 16px',
                fontSize: '12.5px',
                color: '#991B1B',
                textAlign: 'left',
                lineHeight: 1.5,
              }}
            >
              ⚠️ <strong>Peringatan (1/1):</strong>
              <br />
              Harap <strong>tidak keluar dari tab web Si Iklim Muda</strong> selama pengerjaan soal Pretest maupun Posttest.
              <br />
              Jika Anda keluar dari tab web sekali lagi, jawaban Anda akan <strong>langsung dikirim otomatis</strong> dan Anda harus scan barcode ulang untuk masuk kembali!
            </div>
            <button
              type="button"
              className="nv-btn"
              autoFocus
              onClick={handleAcknowledge}
              style={{
                background: '#DC2626',
                color: '#ffffff',
                width: '100%',
                padding: '12px',
                borderRadius: '10px',
                fontWeight: 700,
              }}
            >
              Saya Mengerti, Lanjutkan
            </button>
          </div>
        </div>
      )}
    </>
  );
}

