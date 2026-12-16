import React, { useRef, useState, useEffect } from 'react';
import { Volume2, VolumeX, ArrowRight, Play } from 'lucide-react';
import { sounds } from '../audio/soundEffects';
import genovaLogoAsset from '@/assets/genova-logo.png.asset.json';
import creditsThemeAsset from '@/assets/credits-theme.mp3.asset.json';
import { DiscontinuationNotice } from './DiscontinuationNotice';

export const DEVELOPERS = [
  'Gabriel Florido Correia',
  'Guilherme Marinho Nogueira Camara',
  'Jhennifer Regina Maciel da Silva',
  'João Lucas Martins Melo da Costa',
  'Kevin Gomes Ribeiro Cantanhede',
  'Leydivan Calheira da Silva Vieira',
  'Marcos Kalleby da Silva Rodrigues Pereira',
];
const FADE_OUT_MS = 900;
const CREDITS_DURATION_MS = 10_000;
// Credits soundtrack ("Intro" — The xx), served from the project's media storage.
const CREDITS_AUDIO_SRC = creditsThemeAsset.url;

interface OpeningVideoSplashProps {
  isOpen: boolean;
  isMenuActive?: boolean;
  onComplete: () => void;
}

// Sequência da abertura: vídeo -> créditos -> aviso de descontinuação -> menu.
type SplashPhase = 'video' | 'credits' | 'notice';

export const OpeningVideoSplash: React.FC<OpeningVideoSplashProps> = ({
  isOpen,
  isMenuActive = true,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() => sounds.getMuted());
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const fadeTimerRef = useRef<number | null>(null);
  // Fade the splash out smoothly, then hand over to the start menu.
  const finishWithFade = () => {
    if (fadeTimerRef.current !== null) return;
    setIsFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null;
      onComplete();
    }, FADE_OUT_MS);
  };
  const [needUserInteraction, setNeedUserInteraction] = useState<boolean>(false);
  const [phase, setPhase] = useState<SplashPhase>('video');
  const creditsAudioRef = useRef<HTMLAudioElement | null>(null);
  const [creditsMusicBlocked, setCreditsMusicBlocked] = useState<boolean>(false);
  // True once the player themselves pressed the mute button (as opposed to the
  // browser forcing the opening video muted for autoplay).
  const muteChosenByUser = useRef<boolean>(false);
  // When the player asks for it, the track starts over by itself once it ends.
  const [autoRestart, setAutoRestart] = useState<boolean>(() => sounds.getAutoRestart());

  // Keep one audio element across credits and menu; stop it only on game entry
  // or when replaying the opening. The loop follows the player's auto-restart choice.
  useEffect(() => {
    const audio = creditsAudioRef.current;
    if (!audio) return;
    if (!isMenuActive || isOpen) {
      audio.pause();
      return;
    }
    if (!sounds.getMuted() && audio.paused) {
      audio.muted = false;
      audio
        .play()
        .then(() => setCreditsMusicBlocked(false))
        .catch(() => setCreditsMusicBlocked(true));
    }
  }, [isMenuActive, isOpen]);

  useEffect(() => sounds.subscribeMuted((muted) => {
    const audio = creditsAudioRef.current;
    if (audio) {
      audio.muted = muted;
      const canPlayNow = (!isOpen && isMenuActive) || (isOpen && phase !== 'video');
      if (!muted && canPlayNow && audio.paused) {
        audio
          .play()
          .then(() => setCreditsMusicBlocked(false))
          .catch(() => setCreditsMusicBlocked(true));
      }
    }
    setIsMuted(muted);
  }), [isOpen, isMenuActive, phase]);

  useEffect(() => sounds.subscribeAutoRestart((nextAutoRestart) => {
    setAutoRestart(nextAutoRestart);
  }), []);

  useEffect(() => () => { creditsAudioRef.current?.pause(); }, []);

  useEffect(() => {
    const canPlayNow = (!isOpen && isMenuActive) || (isOpen && phase !== 'video');
    if (!creditsMusicBlocked || !canPlayNow) return;
    const retry = () => {
      const audio = creditsAudioRef.current;
      if (!audio || sounds.getMuted()) return;
      audio.muted = false;
      audio
        .play()
        .then(() => setCreditsMusicBlocked(false))
        .catch(() => {});
    };
    document.addEventListener('pointerdown', retry);
    document.addEventListener('keydown', retry);
    return () => {
      document.removeEventListener('pointerdown', retry);
      document.removeEventListener('keydown', retry);
    };
  }, [creditsMusicBlocked, isOpen, isMenuActive, phase]);

  useEffect(() => {
    if (!isOpen) {
      setPhase('video');
      setIsFadingOut(false);
      if (fadeTimerRef.current !== null) { window.clearTimeout(fadeTimerRef.current); fadeTimerRef.current = null; }
    }
  }, [isOpen]);

  useEffect(() => {
    if (phase !== 'credits') {
      return;
    }
    const audio = creditsAudioRef.current;
    if (audio) {
      audio.currentTime = 0;
      // A browser-blocked autoplay mutes the opening video; that is not the
      // player's choice, so the credits soundtrack starts audible by default.
      const startMuted = muteChosenByUser.current ? isMuted : sounds.getMuted();
      audio.muted = startMuted;
      if (startMuted !== isMuted) setIsMuted(startMuted);
      audio
        .play()
        .then(() => setCreditsMusicBlocked(false))
        .catch(() => setCreditsMusicBlocked(true));
    }
    const timer = window.setTimeout(() => setPhase('notice'), CREDITS_DURATION_MS);
    return () => {
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (isOpen && videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.muted = sounds.getMuted();
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setNeedUserInteraction(false);
          })
          .catch(() => {
            // Se o navegador bloquear o áudio automático sem interação, tenta mudo
            if (videoRef.current) {
              videoRef.current.muted = true;
              setIsMuted(true);
              videoRef.current
                .play()
                .then(() => setNeedUserInteraction(false))
                .catch(() => setNeedUserInteraction(true));
            }
          });
      }
    }
  }, [isOpen]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    sounds.playClick();
    muteChosenByUser.current = true;
    if (videoRef.current) videoRef.current.muted = !isMuted;
    sounds.setMuted(!isMuted);
  };

  const handleStartPlayback = () => {
    if (videoRef.current) {
      videoRef.current.play();
      setNeedUserInteraction(false);
    }
  };

  // Fallback when the browser blocks the credits soundtrack until a click.
  const startCreditsMusic = () => {
    const audio = creditsAudioRef.current;
    if (!audio) return;
    sounds.playClick();
    audio.muted = isMuted;
    audio
      .play()
      .then(() => setCreditsMusicBlocked(false))
      .catch(() => {});
  };

  // Vídeo -> créditos -> aviso -> menu. "Pular" avança uma etapa por vez.
  const handleComplete = () => {
    sounds.playClick();
    if (videoRef.current) {
      videoRef.current.pause();
    }
    if (phase === 'video') {
      setPhase('credits');
      return;
    }
    if (phase === 'credits') {
      setPhase('notice');
      return;
    }
    finishWithFade();
  };

  return (
    <>
    <audio ref={creditsAudioRef} src={CREDITS_AUDIO_SRC} preload="auto" loop={autoRestart} />
    {isOpen && <div className={`fixed inset-0 z-[9999] w-screen h-screen bg-[#081726] overflow-hidden flex flex-col justify-between select-none transition-opacity ease-out ${isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} style={{ transitionDuration: `${FADE_OUT_MS}ms` }}>
      {/* Container de vídeo responsivo com ajuste perfeito para celulares (object-contain sem cortes) */}
      <div className="absolute inset-0 flex items-center justify-center w-full h-full bg-[#081726]">
        <video
          ref={videoRef}
          src="/assets/aistudio/VID-20261107-WA0022_28d277ac.mp4"
          className="w-full h-full object-contain max-w-full max-h-full pointer-events-none"
          onEnded={handleComplete}
          autoPlay
          playsInline
        />
      </div>

      {phase === 'credits' && (
        <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-6 bg-[#081726] px-6 text-center genova-credits-fade">
          <img src={genovaLogoAsset.url} alt="Logo do GENOVA" className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-[0_8px_24px_rgba(59,130,181,0.4)]" />
          <p className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.3em] text-[#87CEEB]">
            Desenvolvido por
          </p>
          <ul className="flex flex-col gap-3 sm:gap-4">
            {DEVELOPERS.map((name, i) => (
              <li
                key={name}
                className="font-display text-lg sm:text-2xl font-bold text-white genova-credits-name"
                style={{ animationDelay: `${0.4 + i * 0.35}s` }}
              >
                {name}
              </li>
            ))}
          </ul>

          {creditsMusicBlocked && (
            <button
              type="button"
              onClick={startCreditsMusic}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#87CEEB] px-4 py-2 text-[#123B5D] font-extrabold text-xs uppercase tracking-[0.14em] shadow-[0_8px_22px_rgba(59,130,181,0.32)] cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tocar música</span>
            </button>
          )}
        </div>
      )}

      {/* Aviso de descontinuação: etapa própria entre os créditos e o menu */}
      {phase === 'notice' && (
        <div className="absolute inset-0 z-[15] flex flex-col items-center justify-center gap-6 bg-[#081726] px-6 text-center genova-credits-fade">
          <img src={genovaLogoAsset.url} alt="Logo do GENOVA" className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-[0_8px_24px_rgba(59,130,181,0.4)]" />
          <DiscontinuationNotice />
          <button
            type="button"
            onClick={handleComplete}
            className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#87CEEB] px-5 py-2.5 text-[#123B5D] font-extrabold text-xs sm:text-sm uppercase tracking-[0.14em] shadow-[0_8px_22px_rgba(59,130,181,0.32)] cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>Continuar</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Barra superior discreta: Marca GENOVA, controle de som e Pular */}
      <div className="relative z-10 w-full p-4 sm:p-6 flex items-center justify-between bg-gradient-to-b from-[#081726]/85 via-[#081726]/40 to-transparent pointer-events-auto">
        <div aria-hidden="true" />

        <div className="flex items-center gap-2">
          {/* Alternar Mudo / Som */}
          <button
            type="button"
            onClick={toggleMute}
            className="p-2.5 rounded-xl bg-[#0D2338]/85 hover:bg-[#123B5D] border border-[#87CEEB]/25 text-white transition-all cursor-pointer shadow-lg backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#87CEEB]"
            title={isMuted ? 'Ativar Som' : 'Mutar Som'}
            aria-label={isMuted ? 'Ativar Som' : 'Mutar Som'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#87CEEB]" />
            )}
          </button>

          {/* Botão de Pular para o Menu */}
          <button
            type="button"
            onClick={handleComplete}
            className="py-2 px-4 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-[0_8px_22px_rgba(59,130,181,0.32)] cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>Pular</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Prompt de clique apenas se o navegador tiver bloqueado a reprodução automática */}
      {needUserInteraction && (
        <div
          onClick={handleStartPlayback}
          className="absolute inset-0 z-20 bg-[#081726]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 cursor-pointer p-4 text-center pointer-events-auto"
        >
          <div className="w-16 h-16 rounded-full bg-[#87CEEB] text-[#123B5D] flex items-center justify-center font-bold shadow-[0_12px_32px_rgba(135,206,235,0.4)] animate-pulse">
            <Play className="w-7 h-7 fill-current ml-0.5" />
          </div>
          <p className="font-display text-white font-bold text-lg">
            Clique para iniciar a Abertura
          </p>
        </div>
      )}

      {/* Slogan de Abertura GENOVA */}
      <div className="relative z-10 w-full p-4 sm:p-6 text-center bg-gradient-to-t from-[#081726]/90 via-[#081726]/40 to-transparent pointer-events-none">
        <p className="font-display text-xs sm:text-sm font-bold tracking-[0.2em] text-[#87CEEB] drop-shadow-md uppercase">
          CONSTRUA. INVISTA. DECIDA.
        </p>
      </div>
    </div>}
    </>
  );
};
