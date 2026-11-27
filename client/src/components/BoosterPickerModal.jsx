import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import SECOND_BOOSTERS from '../data/secondBoosters.json';

const formatModalStatPills = (stats) => {
    if (!stats) return null;
    return Object.entries(stats).map(([k, v]) => {
        const label = k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        return (
            <span
                key={k}
                className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded bg-[#252838] border border-white/5 text-white/80"
            >
                {label} +{v}
            </span>
        );
    });
};

/**
 * Reusable Slot 2 Craft Booster selector modal (29 +1 boosters + optional card default).
 */
const BoosterPickerModal = ({
    isOpen,
    onClose,
    defaultBooster2 = null,
    selectedSecondBoosterId = null,
    onSelectBooster
}) => {
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (!isOpen) setSearchQuery('');
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const filteredBoosters = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return SECOND_BOOSTERS;
        return SECOND_BOOSTERS.filter(b => {
            const nameMatch = b.name.toLowerCase().includes(q) || b.baseName.toLowerCase().includes(q);
            const statMatch = Object.keys(b.stats || {}).some(st =>
                st.replace(/_/g, ' ').toLowerCase().includes(q)
            );
            return nameMatch || statMatch;
        });
    }, [searchQuery]);

    if (!isOpen || typeof document === 'undefined') return null;

    return createPortal(
        <div
            onClick={onClose}
            className="fixed inset-0 z-[350] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#12141c] border border-white/15 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
            >
                <div className="flex items-start justify-between p-4 pb-3 border-b border-white/10 bg-[#161824]">
                    <div className="flex flex-col">
                        <h3 className="text-base font-black text-white tracking-wide">Select Booster</h3>
                        <span className="text-xs text-white/40 font-mono">Slot 2</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                        ✕
                    </button>
                </div>

                <div className="p-4 pb-2 bg-[#12141c]">
                    <div className="flex items-center gap-2.5 bg-[#181b26] border border-white/10 focus-within:border-ef-accent/60 rounded-xl px-3 py-2.5 transition-colors">
                        <span className="text-xs text-white/40">🔍</span>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search boosters..."
                            autoFocus
                            className="w-full bg-transparent text-sm text-white placeholder-white/40 outline-none font-medium"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="text-white/40 hover:text-white text-xs px-1 cursor-pointer"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 pt-2 flex flex-col gap-2.5 custom-scrollbar">
                    {defaultBooster2 && (!searchQuery || defaultBooster2.name.toLowerCase().includes(searchQuery.toLowerCase())) && (
                        <button
                            type="button"
                            onClick={() => {
                                onSelectBooster('default');
                                onClose();
                            }}
                            className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                                selectedSecondBoosterId === 'default'
                                    ? 'bg-amber-500/15 border-amber-500/60 shadow-lg'
                                    : 'bg-[#1b1e2a] hover:bg-[#222636] border-white/5 hover:border-white/20'
                            }`}
                        >
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-sm font-black text-amber-400">
                                    ⭐ {defaultBooster2.name} (Card Default)
                                </span>
                                {selectedSecondBoosterId === 'default' && (
                                    <span className="text-[11px] font-mono font-bold text-amber-300">
                                        ✓ Selected
                                    </span>
                                )}
                            </div>
                            {defaultBooster2.stats && (
                                <div className="flex flex-wrap gap-1.5">
                                    {formatModalStatPills(defaultBooster2.stats)}
                                </div>
                            )}
                        </button>
                    )}

                    <div className="flex items-center gap-2 my-1 px-1">
                        <div className="h-[1px] flex-1 bg-white/10"></div>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-white/40">
                            Crafting Boosters (+1) • {filteredBoosters.length} Available
                        </span>
                        <div className="h-[1px] flex-1 bg-white/10"></div>
                    </div>

                    {filteredBoosters.length === 0 ? (
                        <div className="p-8 text-center text-sm text-white/40 font-mono">
                            No boosters matching "{searchQuery}"
                        </div>
                    ) : (
                        filteredBoosters.map(b => {
                            const isSelected = selectedSecondBoosterId === String(b.id);
                            return (
                                <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => {
                                        onSelectBooster(String(b.id));
                                        onClose();
                                    }}
                                    className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                                        isSelected
                                            ? 'bg-ef-accent/15 border-ef-accent shadow-lg'
                                            : 'bg-[#1b1e2a] hover:bg-[#222636] border-white/5 hover:border-white/20'
                                    }`}
                                >
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="text-sm font-black text-white">
                                            {b.name}
                                        </span>
                                        {isSelected && (
                                            <span className="text-[11px] font-mono font-bold text-ef-accent">
                                                ✓ Selected
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {formatModalStatPills(b.stats)}
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default BoosterPickerModal;
