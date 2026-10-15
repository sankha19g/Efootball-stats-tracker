import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getPlaystyleInfo, getOffensivePlaystyle, getDefensivePlaystyle } from '../data/playstyles';

export const PlaystylePopup = ({ 
    player,
    offensivePlaystyle,
    defensivePlaystyle,
    playstyleName, 
    type = 'offensive', 
    onClose 
}) => {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Resolve offensive and defensive styles
    const offStyle = offensivePlaystyle || (player ? getOffensivePlaystyle(player) : (type === 'offensive' ? playstyleName : null));
    const defStyle = defensivePlaystyle || (player ? getDefensivePlaystyle(player) : (type === 'defensive' ? playstyleName : null));

    const isRealStyle = (s) => {
        if (!s) return false;
        const str = String(s).trim().toLowerCase();
        return str !== '' && str !== 'none' && str !== 'basic';
    };

    const hasOff = isRealStyle(offStyle);
    const hasDef = isRealStyle(defStyle);

    let stylesToShow = [];

    if (hasOff && hasDef) {
        // Dual Playstyles (even if same name like Box-to-Box in both):
        // Left is attack playstyle info, right is defence style info
        stylesToShow = [
            { name: offStyle, type: 'offensive' },
            { name: defStyle, type: 'defensive' }
        ];
    } else if (hasOff) {
        // Only 1 playstyle (attack)
        stylesToShow = [
            { name: offStyle, type: 'offensive' }
        ];
    } else if (hasDef) {
        // Only 1 playstyle (defence)
        stylesToShow = [
            { name: defStyle, type: 'defensive' }
        ];
    } else {
        // Fallback for players with only Basic/None or direct single style
        const fallbackName = offStyle || defStyle || playstyleName || 'Basic';
        stylesToShow = [
            { name: fallbackName, type: type || 'offensive' }
        ];
    }

    if (stylesToShow.length === 0) return null;

    const isDual = stylesToShow.length === 2;

    const popupContent = (
        <div 
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto"
            onClick={onClose}
        >
            <div 
                className={`relative w-full ${isDual ? 'max-w-3xl lg:max-w-4xl' : 'max-w-md'} my-auto animate-slide-up`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close Button top-right */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute -top-3 -right-3 sm:-top-3.5 sm:-right-3.5 z-30 w-8 h-8 rounded-full bg-[#181920] hover:bg-white/20 border border-white/20 text-white/80 hover:text-white flex items-center justify-center transition-all cursor-pointer text-sm shadow-2xl focus:outline-none"
                    title="Close (Esc)"
                >
                    ✕
                </button>

                {/* Boxes Container: side by side (desktop) / up and down (phone) */}
                <div className={`grid grid-cols-1 ${isDual ? 'md:grid-cols-2' : ''} gap-4 w-full`}>
                    {stylesToShow.map((item, idx) => {
                        const info = getPlaystyleInfo(item.name, item.type);
                        const isOffensive = item.type === 'offensive';
                        const isDefensive = item.type === 'defensive';
                        const isBasic = info.name === 'Basic' || info.name === 'None';

                        const accentColor = isBasic ? '#94a3b8' : (isOffensive ? '#ff2a5f' : '#00e5ff');
                        const badgeBg = isBasic 
                            ? 'bg-slate-500/10 border-slate-400/30 text-slate-300' 
                            : (isOffensive 
                                ? 'bg-[#ff2a5f]/15 border-[#ff2a5f] text-[#ff2a5f] shadow-[0_0_15px_rgba(255,42,95,0.3)]' 
                                : 'bg-[#00e5ff]/15 border-[#00e5ff] text-[#00e5ff] shadow-[0_0_15px_rgba(0,229,255,0.3)]');

                        return (
                            <div 
                                key={`${item.type}-${item.name}-${idx}`}
                                className="relative flex flex-col justify-between w-full bg-[#0f1015]/95 border border-white/15 rounded-2xl p-5 sm:p-6 overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
                                style={{
                                    boxShadow: `0 0 35px ${isOffensive ? 'rgba(255,42,95,0.15)' : isDefensive ? 'rgba(0,229,255,0.15)' : 'rgba(255,255,255,0.05)'}`
                                }}
                            >
                                {/* Top glow ambient effect */}
                                <div 
                                    className="absolute -top-20 -left-20 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-25"
                                    style={{ background: accentColor }}
                                />

                                {/* Header */}
                                <div className="flex items-start gap-3.5 border-b border-white/10 pb-4 relative z-10">
                                    {/* Playstyle Icon Badge */}
                                    <div className={`w-9 h-9 rounded-lg border-2 flex items-center justify-center shrink-0 transition-transform ${badgeBg}`}>
                                        {isOffensive ? (
                                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M12 4l-7 7h4v8h6v-8h4l-7-7z" />
                                            </svg>
                                        ) : isDefensive ? (
                                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M12 20l7-7h-4V5H9v8H5l7 7z" />
                                            </svg>
                                        ) : (
                                            <span className="text-sm font-black">⚙️</span>
                                        )}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span 
                                                className="text-[9px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded"
                                                style={{
                                                    background: `${accentColor}20`,
                                                    color: accentColor,
                                                    border: `1px solid ${accentColor}40`
                                                }}
                                            >
                                                {isOffensive ? 'Offensive Playstyle' : isDefensive ? 'Defensive Playstyle' : 'Standard Style'}
                                            </span>
                                            {info.subtitle && (
                                                <span className="text-[10px] font-bold text-white/40 italic">
                                                    ({info.subtitle})
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="text-xl font-black text-white uppercase tracking-tight mt-1 font-inter truncate">
                                            {info.name}
                                        </h3>
                                    </div>
                                </div>

                                {/* Description Body */}
                                <div className="mt-4 flex-1 flex flex-col relative z-10">
                                    <div className="bg-black/40 border border-white/5 rounded-xl p-4 flex-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-white/30 block mb-1.5 font-inter">
                                            Tactical Overview
                                        </span>
                                        <p className="text-[13px] leading-relaxed text-white/90 font-medium font-inter">
                                            {info.description}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    return createPortal(popupContent, document.body);
};
