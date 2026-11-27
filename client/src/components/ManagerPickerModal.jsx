import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, User } from 'lucide-react';

/**
 * Reusable eFHUB-style Manager Chooser grid modal with "No Manager" option.
 */
const ManagerPickerModal = ({
    isOpen,
    onClose,
    managersList = [],
    selectedManagerId = '',
    onSelectManager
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

    const filteredManagers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return managersList;
        return managersList.filter(m => m.name && m.name.toLowerCase().includes(q));
    }, [managersList, searchQuery]);

    if (!isOpen || typeof document === 'undefined') return null;

    return createPortal(
        <div
            onClick={onClose}
            className="fixed inset-0 z-[350] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xl bg-[#141620] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
            >
                <div className="flex items-center justify-between p-4 border-b border-white/10 bg-[#161824]">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                            <User size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-white tracking-wide">Select Manager</h3>
                            <p className="text-[10px] text-white/40">
                                Choose a manager to apply playstyle proficiency & boosters
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-3 border-b border-white/5 bg-[#12141c]">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={13} />
                        <input
                            type="text"
                            placeholder="Search manager name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-[#1b1e2a] border border-white/10 rounded-xl pl-8 pr-8 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-400 transition-colors"
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                            >
                                <X size={12} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="p-4 overflow-y-auto flex-1 bg-[#10121a]">
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-y-5 gap-x-3 justify-items-center">
                        {!searchQuery && (
                            <div
                                onClick={() => {
                                    onSelectManager('');
                                    onClose();
                                }}
                                className="flex flex-col items-center cursor-pointer group w-[74px] sm:w-[84px]"
                            >
                                <div className={`relative w-full aspect-[4/5] rounded-2xl border-2 transition-all group-hover:scale-105 shadow-md flex flex-col items-center justify-center ${
                                    !selectedManagerId
                                        ? 'border-cyan-400 ring-2 ring-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.4)] bg-cyan-500/10'
                                        : 'border-dashed border-white/20 bg-white/[0.03] group-hover:border-cyan-400/70 group-hover:bg-white/[0.06]'
                                }`}>
                                    <span className="text-2xl filter drop-shadow">🚫</span>
                                    <span className="text-[9px] font-bold text-white/40 uppercase tracking-wider mt-1">Manual</span>
                                    {!selectedManagerId && (
                                        <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
                                    )}
                                </div>
                                <span className={`text-[11px] font-bold truncate w-full text-center mt-2.5 ${
                                    !selectedManagerId ? 'text-cyan-400 font-black' : 'text-white/70 group-hover:text-white'
                                }`}>
                                    No Manager
                                </span>
                            </div>
                        )}

                        {filteredManagers.map((m) => {
                            const isSelected = selectedManagerId === m.id;
                            const maxRating = m.playstyles
                                ? Math.max(0, ...Object.values(m.playstyles).map(Number))
                                : 0;

                            return (
                                <div
                                    key={m.id}
                                    onClick={() => {
                                        onSelectManager(m.id);
                                        onClose();
                                    }}
                                    className="flex flex-col items-center cursor-pointer group w-[74px] sm:w-[84px]"
                                >
                                    <div className={`relative w-full aspect-[4/5] rounded-2xl border-2 transition-all group-hover:scale-105 shadow-md bg-[#181b26] ${
                                        isSelected
                                            ? 'border-cyan-400 ring-2 ring-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.4)]'
                                            : 'border-[#b8c2cc] group-hover:border-cyan-400'
                                    }`}>
                                        <div className="w-full h-full rounded-[14px] overflow-hidden bg-[#1c2030] flex items-center justify-center">
                                            {m.image ? (
                                                <img
                                                    src={m.image}
                                                    alt={m.name}
                                                    className="w-full h-full object-cover object-top"
                                                    onError={(e) => {
                                                        e.target.style.display = 'none';
                                                        e.target.parentElement.classList.add('flex', 'items-center', 'justify-center');
                                                    }}
                                                />
                                            ) : (
                                                <span className="text-2xl">👔</span>
                                            )}
                                        </div>

                                        {maxRating > 0 && (
                                            <div className="absolute -top-1 -right-1 bg-[#00ff87] text-black font-black text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-bl-lg rounded-tr-xl font-mono leading-none shadow-md z-10">
                                                {maxRating}
                                            </div>
                                        )}
                                    </div>

                                    <span
                                        title={m.name}
                                        className={`text-[11px] font-bold truncate w-full text-center mt-2.5 transition-colors ${
                                            isSelected ? 'text-cyan-400 font-black' : 'text-white/90 group-hover:text-white'
                                        }`}
                                    >
                                        {m.name}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {filteredManagers.length === 0 && (
                        <div className="py-12 text-center text-xs text-white/40 font-mono">
                            No managers matching "{searchQuery}"
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ManagerPickerModal;
