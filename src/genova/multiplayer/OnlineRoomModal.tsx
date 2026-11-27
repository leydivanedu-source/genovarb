import React, { useState } from 'react';
import { X, Wifi, Users, Crown, LogOut, Loader2, Copy } from 'lucide-react';
import type { OnlineRoom } from './useOnlineRoom';
import { normalizeRoomCode } from './useOnlineRoom';

interface OnlineRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: OnlineRoom;
}

const inputClass =
  'w-full min-h-[46px] px-4 rounded-xl bg-white dark:bg-[#081726] border border-[#3B82B5]/30 dark:border-[#87CEEB]/30 text-[#123B5D] dark:text-white text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5]';
const primaryBtn =
  'w-full min-h-[46px] px-4 rounded-xl bg-[#87CEEB] hover:bg-[#75C4E7] text-[#123B5D] font-extrabold text-sm tracking-wide disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors';
const secondaryBtn =
  'w-full min-h-[46px] px-4 rounded-xl bg-white/80 hover:bg-white dark:bg-[#123B5D]/65 dark:hover:bg-[#1A4D78] text-[#123B5D] dark:text-white border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors';

export const OnlineRoomModal: React.FC<OnlineRoomModalProps> = ({ isOpen, onClose, room }) => {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const trimmed = name.trim();
  const connecting = room.status === 'connecting';
  const connected = room.status === 'connected';

  const copyCode = async () => {
    if (!room.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-room-title"
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm animate-fadeIn"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="px-5 py-4 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-[#87CEEB]/25 text-[#123B5D] dark:text-[#87CEEB] shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <h2 id="online-room-title" className="font-display text-lg font-extrabold text-[#123B5D] dark:text-white truncate">
              Jogar online
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar jogar online"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82B5] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {!connected && (
            <>
              <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                Cada pessoa joga no próprio celular ou computador. Uma pessoa cria a sala e as outras entram com o código.
              </p>
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#123B5D] dark:text-white">
                Seu nome
                <input
                  className={inputClass}
                  value={name}
                  maxLength={20}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Ana"
                />
              </label>
              <button
                type="button"
                className={primaryBtn}
                disabled={!trimmed || connecting}
                onClick={() => room.createRoom(trimmed)}
              >
                Criar sala
              </button>
              <div className="flex items-center gap-3 text-[11px] text-[#3B82B5] dark:text-[#93C5DF]">
                <span className="h-px flex-1 bg-[#3B82B5]/20" /> ou entre numa sala <span className="h-px flex-1 bg-[#3B82B5]/20" />
              </div>
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#123B5D] dark:text-white">
                Código da sala
                <input
                  className={`${inputClass} font-mono tracking-[0.3em] uppercase`}
                  value={joinCode}
                  inputMode="text"
                  autoCapitalize="characters"
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  placeholder="ABC123"
                />
              </label>
              <button
                type="button"
                className={secondaryBtn}
                disabled={!trimmed || joinCode.length !== 6 || connecting}
                onClick={() => room.joinRoom(joinCode, trimmed)}
              >
                Entrar na sala
              </button>
              {connecting && (
                <p className="flex items-center gap-2 text-xs text-[#3B82B5] dark:text-[#93C5DF]">
                  <Loader2 className="w-4 h-4 animate-spin" /> Conectando…
                </p>
              )}
              {room.errorMessage && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-300">
                  {room.errorMessage}
                </p>
              )}
            </>
          )}

          {connected && (
            <>
              <div className="rounded-2xl bg-[#87CEEB]/15 dark:bg-[#123B5D]/65 border border-[#3B82B5]/30 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">Código da sala</p>
                <button
                  type="button"
                  onClick={copyCode}
                  className="mt-1 inline-flex items-center gap-2 font-mono text-3xl font-extrabold tracking-[0.25em] text-[#123B5D] dark:text-white cursor-pointer"
                  aria-label="Copiar código da sala"
                >
                  {room.code}
                  <Copy className="w-4 h-4 opacity-60" />
                </button>
                <p className="mt-1 text-[11px] text-[#28567B] dark:text-[#A9D1E8]">
                  {copied ? 'Código copiado!' : 'Passe este código para quem vai jogar.'}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-2 text-xs font-bold text-[#123B5D] dark:text-white mb-2">
                  <Users className="w-4 h-4" /> Na sala ({room.members.length})
                </p>
                <ol className="flex flex-col gap-1.5">
                  {room.members.map((m, i) => (
                    <li
                      key={m.deviceId}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/70 text-sm text-[#123B5D] dark:text-white"
                    >
                      <span className="font-mono text-xs text-[#3B82B5] w-5">{i + 1}.</span>
                      <span className="min-w-0 truncate font-semibold">{m.name}</span>
                      {i === 0 && <Crown className="w-4 h-4 text-amber-500 shrink-0" aria-label="Anfitrião" />}
                      {m.deviceId === room.deviceId && (
                        <span className="ml-auto text-[11px] text-[#3B82B5] dark:text-[#93C5DF] shrink-0">você</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>

              <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                {room.role === 'host'
                  ? 'Quando todos entrarem, feche esta janela e toque em NOVA PARTIDA. O jogador 1 fica com o 1º aparelho da lista, o jogador 2 com o 2º, e assim por diante. Jogadores a mais ficam com você.'
                  : 'Aguarde o anfitrião começar a partida. Você jogará na sua vez, pelo seu aparelho.'}
              </p>

              <button type="button" className={secondaryBtn} onClick={room.leaveRoom}>
                <span className="inline-flex items-center gap-2"><LogOut className="w-4 h-4" /> Sair da sala</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
