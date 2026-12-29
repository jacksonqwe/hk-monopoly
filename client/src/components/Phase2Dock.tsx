import React from 'react';
import { Gavel, TrendingUp, Trophy } from 'lucide-react';

export type Phase2ModalId = 'stocks' | 'casino' | 'auction';

interface Phase2DockProps {
  activeModal: Phase2ModalId | null;
  hasLiveAuction: boolean;
  canUseCasino: boolean;
  onOpenModal: (modal: Phase2ModalId) => void;
}

const PHASE2_MODULES: { id: Phase2ModalId; label: string; icon: typeof TrendingUp }[] = [
  { id: 'stocks', label: '港股市場', icon: TrendingUp },
  { id: 'casino', label: '馬會娛樂', icon: Trophy },
  { id: 'auction', label: '拍賣廳', icon: Gavel },
];

export const Phase2Dock: React.FC<Phase2DockProps> = ({
  activeModal,
  hasLiveAuction,
  canUseCasino,
  onOpenModal,
}) => {
  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0A201A]/85 border border-[#C5A059]/60 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.48)]">
        {PHASE2_MODULES.map(({ id, label, icon: Icon }) => {
          const isSelected = activeModal === id;
          const showAuctionPulse = id === 'auction' && hasLiveAuction;
          const showCasinoReady = id === 'casino' && canUseCasino;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onOpenModal(id)}
              className={`group relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#C5A059] text-[#1E1B18] font-bold shadow-sm'
                  : showAuctionPulse
                    ? 'bg-[#C5A059]/20 text-[#F5DFA8] border border-[#C5A059]/70 font-semibold'
                    : 'text-[#F4EFE6]/85 hover:text-[#E5C989] hover:bg-[#C5A059]/12'
              }`}
              title={label}
            >
              <Icon
                className={`w-3.5 h-3.5 ${
                  isSelected ? 'text-[#1E1B18]' : 'text-[#C5A059]'
                }`}
                strokeWidth={1.9}
              />
              <span className="font-serif-hk tracking-wide">{label}</span>

              {showAuctionPulse && (
                <span className="relative flex h-2 w-2 ml-0.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E5C989] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C5A059]" />
                </span>
              )}

              {showCasinoReady && !isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] ml-0.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
