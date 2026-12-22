import { useEffect, useRef } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

const SPLASH_DURATION_MS = 7000;

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  };

  useEffect(() => {
    const vid = videoRef.current;

    const tryPlayWithSound = () => {
      if (!vid) return;
      vid.muted = false;
      vid.volume = 1;
      vid.play().catch(() => {
        // Fallback when browser blocks unmuted autoplay on cold load:
        // play immediately muted so video never stalls, and unlock sound on first tap
        vid.muted = true;
        vid.play().catch(() => {});
      });
    };

    tryPlayWithSound();

    const unlockSound = () => {
      if (!vid) return;
      if (vid.muted) {
        vid.muted = false;
        vid.volume = 1;
        vid.play().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlockSound, { once: true });
    window.addEventListener('keydown', unlockSound, { once: true });

    // Safety fallback so the app always opens right after the 7s video
    const safety = window.setTimeout(() => {
      finishOnce();
    }, SPLASH_DURATION_MS + 200);

    return () => {
      window.removeEventListener('pointerdown', unlockSound);
      window.removeEventListener('keydown', unlockSound);
      window.clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-[#04070F] overflow-hidden">
      <video
        ref={videoRef}
        src="/assets/aistudio/brayfin-abertura-tempestade_eb9309d3.mp4"
        autoPlay
        playsInline
        preload="auto"
        onEnded={finishOnce}
        onError={finishOnce}
        className="w-full h-full object-cover bg-[#04070F]"
      />

      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 bg-gradient-to-t from-[#04070F]/90 via-[#04070F]/40 to-transparent px-6 pt-16 pb-10 flex items-center justify-center"
        style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}
      >
        <p className="text-sm font-semibold tracking-widest text-white uppercase animate-pulse">
          Carregando...
        </p>
      </div>
    </div>
  );
}
