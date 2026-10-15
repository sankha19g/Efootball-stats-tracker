import React, { useState, useMemo, useEffect } from 'react';
import {
    POSITION_LIST,
    POSITION_MAP,
    DEFAULT_CATEGORIES,
    STAT_GROUPS,
    allocationCost,
    nextAllocationCost,
    calculateRawOverall,
    calculateOverallRating,
    applyManagerBoost,
    optimizeAllocations,
    getAttributeTier,
    getPlayerModelTier,
    getStatColorClass
} from '../utils/progression';

const getProgressionIcon = (key) => {
    const filenameMap = {
        shooting: 'shooting.png',
        passing: 'passing.png',
        dribbling: 'dribbling.png',
        dexterity: 'dexterity.png',
        lower_body_strength: 'lower-body-strength.png',
        lowerBody: 'lower-body-strength.png',
        aerial_strength: 'aerial-strength.png',
        aerial: 'aerial-strength.png',
        defending: 'defending.png',
        gk_1: 'gk1.png',
        gk1: 'gk1.png',
        gk_2: 'gk2.png',
        gk2: 'gk2.png',
        gk_3: 'gk3.png',
        gk3: 'gk3.png'
    };
    return `https://efhub.com/icons/progression/${filenameMap[key] || (key + '.png')}`;
};

export const PlayerProgressionTab = ({ player }) => {
    // Determine player's primary position index
    const defaultPosIndex = useMemo(() => {
        if (!player) return 12;
        if (typeof player.position === 'number') return player.position;
        return POSITION_MAP[player.position] !== undefined ? POSITION_MAP[player.position] : 12;
    }, [player]);

    const [selectedPosIndex, setSelectedPosIndex] = useState(defaultPosIndex);
    const [mode, setMode] = useState('max'); // 'base' | 'max' | 'boosted'
    const [managerProficiency, setManagerProficiency] = useState(88);
    const [managerPlayingStyle, setManagerPlayingStyle] = useState('Quick Counter - 90');
    
    // Booster active slots
    const [activeBoosterSlots, setActiveBoosterSlots] = useState(() => {
        const slots = { 1: true, 2: false };
        if (player?.boosters && Array.isArray(player.boosters)) {
            player.boosters.forEach(b => {
                if (b.slot) slots[b.slot] = b.active !== false;
            });
        }
        return slots;
    });

    const maxLevel = useMemo(() => {
        if (player?.card_type === 'POTW' || player?.cardType === 'POTW') return 1;
        return Math.max(1, Number(player?.maxLevel) || 1);
    }, [player]);

    const availablePoints = useMemo(() => {
        return (maxLevel - 1) * 2;
    }, [maxLevel]);

    const catDefs = useMemo(() => player?.categories || DEFAULT_CATEGORIES, [player]);
    const catKeys = useMemo(() => {
        return Object.keys(catDefs).filter(k => selectedPosIndex === 0 || !k.startsWith('gk_'));
    }, [catDefs, selectedPosIndex]);

    // Optimal allocations precomputed for max
    const optimalAllocs = useMemo(() => {
        if (availablePoints <= 0 || !player?.baseStats) {
            const empty = {};
            catKeys.forEach(k => empty[k] = 0);
            return empty;
        }
        return optimizeAllocations(player, availablePoints, selectedPosIndex);
    }, [player, availablePoints, selectedPosIndex, catKeys]);

    // Current user allocations
    const [allocations, setAllocations] = useState(() => {
        if (player?.progressionAllocations && Object.keys(player.progressionAllocations).length > 0) {
            return { ...player.progressionAllocations };
        }
        return { ...optimalAllocs };
    });

    // Sync mode changes to allocations
    useEffect(() => {
        if (mode === 'base') {
            const zeroAllocs = {};
            catKeys.forEach(k => zeroAllocs[k] = 0);
            setAllocations(zeroAllocs);
        } else if (mode === 'max' || mode === 'boosted') {
            setAllocations({ ...optimalAllocs });
        }
    }, [mode, optimalAllocs, catKeys]);

    // Calculate total points used
    const usedPoints = useMemo(() => {
        return catKeys.reduce((tot, k) => tot + allocationCost(allocations[k] || 0), 0);
    }, [allocations, catKeys]);

    // Handlers for steppers
    const handleIncrement = (catKey) => {
        const cost = nextAllocationCost(allocations[catKey] || 0);
        if (usedPoints + cost > availablePoints) return;
        setAllocations(prev => ({
            ...prev,
            [catKey]: (prev[catKey] || 0) + 1
        }));
    };

    const handleDecrement = (catKey) => {
        if ((allocations[catKey] || 0) <= 0) return;
        setAllocations(prev => ({
            ...prev,
            [catKey]: Math.max(0, (prev[catKey] || 0) - 1)
        }));
    };

    const handleSmartAuto = () => {
        setAllocations({ ...optimalAllocs });
    };

    const handleReset = () => {
        const zeroAllocs = {};
        catKeys.forEach(k => zeroAllocs[k] = 0);
        setAllocations(zeroAllocs);
    };

    const toggleBooster = (slot) => {
        setActiveBoosterSlots(prev => ({ ...prev, [slot]: !prev[slot] }));
    };

    // Compute dynamic current stats
    const currentStats = useMemo(() => {
        const base = player?.baseStats || {};

        // 1. Calculate trained stats (base + progression allocations)
        const trainedStats = { ...base };
        catKeys.forEach(k => {
            const amt = allocations[k] || 0;
            const targetStats = catDefs[k]?.stats || {};
            Object.keys(targetStats).forEach(st => {
                if (trainedStats[st] !== undefined) {
                    trainedStats[st] = Math.min(99, (trainedStats[st] || 0) + amt);
                }
            });
        });

        // 2. Start stats from trained stats
        const stats = { ...trainedStats };

        // 3. Add player boosters if active (only in max or boosted mode)
        if (mode !== 'base' && player?.boosters && Array.isArray(player.boosters)) {
            player.boosters.forEach(b => {
                if (activeBoosterSlots[b.slot] && b.stats) {
                    Object.keys(b.stats).forEach(st => {
                        if (stats[st] !== undefined) {
                            const add = Number(b.stats[st]) || 0;
                            stats[st] = Math.min(99, stats[st] + add);
                        }
                    });
                }
            });
        }

        // 4. Add manager boost if in 'boosted' mode
        if (mode === 'boosted') {
            const boosted = applyManagerBoost(stats, managerProficiency);
            Object.keys(boosted).forEach(st => {
                stats[st] = boosted[st];
            });
        }

        return stats;
    }, [player, catKeys, catDefs, allocations, mode, activeBoosterSlots, managerProficiency]);

    // Live Overall Rating calculation
    const currentRawOvr = useMemo(() => {
        return calculateRawOverall(currentStats, player?.height, player?.weakFootAccuracy, selectedPosIndex);
    }, [currentStats, player, selectedPosIndex]);

    const currentRoundedOvr = useMemo(() => {
        return Math.floor(currentRawOvr + 0.5);
    }, [currentRawOvr]);

    // Physique & Physics data
    const physique = useMemo(() => {
        if (player?.physique && Object.keys(player.physique).length > 0) return player.physique;
        const s = player?.staticStats || {};
        return {
            armLength: s.arm_length ?? 7,
            shoulderWidth: s.shoulder_width ?? 7,
            neckLength: s.neck_length ?? 7,
            chestMeasurement: s.chest_measurement ?? 5,
            neckSize: s.neck_size ?? 5,
            shoulderHeight: s.shoulder_height ?? 9,
            legLength: s.leg_length ?? 8,
            thighSize: s.thigh_size ?? 6,
            waistSize: s.waist_size ?? 5,
            armSize: s.arm_size ?? 5,
            calfSize: s.calf_size ?? 6
        };
    }, [player]);

    const derivedPhysics = useMemo(() => {
        if (player?.derivedPhysics && Object.keys(player.derivedPhysics).length > 0) return player.derivedPhysics;
        const s = player?.staticStats || {};
        return {
            legCoverageRadius: s.leg_coverage_radius ?? 180.0,
            armCoverageRadius: s.arm_coverage_radius ?? 170.0,
            jumpingHeight: s.jump_height ?? 265.0,
            torsoCollision: s.torso_collision ?? 52.0,
            legLengthHeight: s.leg_length_height ?? (player?.height || 185)
        };
    }, [player]);

    // Fallback if player has no baseStats
    if (!player?.baseStats || Object.keys(player.baseStats).length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center bg-[#111114] border border-white/5 rounded-2xl my-4">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4 text-3xl">
                    ⚡
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-wider mb-2">No Progression Data Available</h3>
                <p className="text-xs text-white/50 max-w-md font-inter mb-4">
                    This player was added from an older database without detailed base attributes. Re-scrape or add a player from the new pesdb database to unlock the full Progression engine, Physique metrics, and live stat calculations!
                </p>
                <div className="px-4 py-2 bg-ef-accent/10 border border-ef-accent/30 rounded-xl text-ef-accent text-xs font-mono font-bold">
                    ID: {player?.id || player?._id || 'N/A'} • {player?.name}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5 text-white font-inter select-none pb-6">
            {/* ─── 1. TOP CONTROL BAR (efhub style) ─── */}
            <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
                {/* Left group: Position selector & Modes */}
                <div className="flex flex-wrap items-center gap-2 md:gap-3">
                    {/* Position Dropdown */}
                    <div className="relative">
                        <select
                            value={selectedPosIndex}
                            onChange={(e) => setSelectedPosIndex(Number(e.target.value))}
                            className="bg-[#1b1c23] hover:bg-[#23242e] border border-white/15 text-white font-black text-xs md:text-sm rounded-xl px-3 py-2 pr-7 cursor-pointer appearance-none transition-all focus:outline-none focus:border-ef-accent"
                        >
                            {POSITION_LIST.map((pos, idx) => (
                                <option key={pos} value={idx} className="bg-[#15161c]">
                                    {pos} {idx === defaultPosIndex ? '(Primary)' : ''}
                                </option>
                            ))}
                        </select>
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-white/40">▼</span>
                    </div>

                    {/* Mode Buttons: BASE | MAX | BOOSTED */}
                    <div className="flex items-center bg-[#181920] p-1 rounded-xl border border-white/10">
                        <button
                            type="button"
                            onClick={() => setMode('base')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                mode === 'base'
                                    ? 'bg-white/20 text-white shadow'
                                    : 'text-white/40 hover:text-white'
                            }`}
                        >
                            BASE
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('max')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                mode === 'max'
                                    ? 'bg-[#b6e22f] text-black shadow-lg font-black'
                                    : 'text-white/40 hover:text-white'
                            }`}
                        >
                            MAX
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('boosted')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                mode === 'boosted'
                                    ? 'bg-gradient-to-r from-ef-accent to-emerald-400 text-black shadow-lg font-black'
                                    : 'text-white/40 hover:text-white'
                            }`}
                        >
                            BOOSTED
                        </button>
                    </div>

                    {/* SMART & RESET action buttons */}
                    {availablePoints > 0 && (
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handleSmartAuto}
                                title="Smart Auto Allocate for Position"
                                className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 text-[11px] font-black tracking-wider uppercase transition-all"
                            >
                                SMART
                            </button>
                            <button
                                type="button"
                                onClick={handleReset}
                                title="Reset all training points"
                                className="px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white border border-white/10 text-[11px] font-bold uppercase transition-all"
                            >
                                ↺
                            </button>
                        </div>
                    )}
                </div>

                {/* Center / Right: Level Cap & Points Counter */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3 text-xs font-mono">
                        <div className="flex flex-col">
                            <span className="text-[9px] uppercase tracking-wider text-white/40 font-inter">Level Cap</span>
                            <span className="text-sm font-black text-white">{maxLevel}</span>
                        </div>
                        <div className="w-[1px] h-6 bg-white/10"></div>
                        <div className="flex flex-col">
                            <span className="text-[9px] uppercase tracking-wider text-white/40 font-inter">Points</span>
                            <span className="text-sm font-black text-ef-accent">
                                {availablePoints - usedPoints} / {availablePoints}
                            </span>
                        </div>
                    </div>

                    {/* Mini Card Rating HUD */}
                    <div className="flex items-center gap-2 bg-[#1b1c23] border border-white/10 rounded-xl p-1.5 pr-3 shadow-inner">
                        {player.image ? (
                            <img src={player.image} alt="" className="w-10 h-10 object-contain rounded-lg filter drop-shadow" />
                        ) : (
                            <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-xs">⚽</div>
                        )}
                        <div className="flex flex-col items-start leading-tight">
                            <div className="flex items-baseline gap-1">
                                <span className="text-xl font-black font-mono text-ef-accent tracking-tight">
                                    {currentRoundedOvr}
                                </span>
                                <span className="text-[10px] font-mono text-white/40">
                                    ({currentRawOvr.toFixed(2)})
                                </span>
                            </div>
                            <span className="text-[9px] font-black uppercase text-white/70 tracking-widest">
                                {POSITION_LIST[selectedPosIndex]}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ─── 2. MAIN WORKSPACE (Left: Steppers & Manager, Right: 3 Attribute Columns) ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* ── LEFT COLUMN (Steppers & Manager) ── */}
                <div className="lg:col-span-4 flex flex-col gap-4">
                    {/* Steppers Box */}
                    <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-col gap-3 shadow-xl">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                            <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                Player Progression
                            </span>
                            {availablePoints === 0 && (
                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/30 font-bold uppercase">
                                    Fixed Level 1 (POTW)
                                </span>
                            )}
                        </div>

                        {availablePoints === 0 ? (
                            <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                                <span className="text-2xl mb-1 block">🏆</span>
                                <div className="text-xs font-black text-white/80">POTW Card (1 Level Only)</div>
                                <div className="text-[10px] text-white/40 mt-1">
                                    POTW players do not use progression points. Their attributes are pre-allocated by Konami.
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2">
                                {catKeys.map(catKey => {
                                    const cat = catDefs[catKey] || {};
                                    const val = allocations[catKey] || 0;
                                    const nextCost = nextAllocationCost(val);
                                    const canInc = usedPoints + nextCost <= availablePoints;
                                    const canDec = val > 0;

                                    return (
                                        <div
                                            key={catKey}
                                            className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 transition-all"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={getProgressionIcon(catKey)}
                                                    alt=""
                                                    className="w-5 h-5 object-contain flex-shrink-0"
                                                />
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-xs font-bold text-white/90 truncate uppercase tracking-tight">
                                                        {cat.label || catKey.replace(/_/g, ' ')}
                                                    </span>
                                                    <span className="text-[9px] text-white/30 font-mono">
                                                        Cost: {nextCost} pt{nextCost > 1 ? 's' : ''}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Stepper Controls */}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDecrement(catKey)}
                                                    disabled={!canDec}
                                                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-sm transition-all ${
                                                        canDec
                                                            ? 'bg-white/10 hover:bg-white/20 text-white active:scale-95'
                                                            : 'bg-white/5 text-white/20 cursor-not-allowed'
                                                    }`}
                                                >
                                                    -
                                                </button>
                                                <span className="w-6 text-center font-mono font-black text-sm text-ef-accent">
                                                    {val}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleIncrement(catKey)}
                                                    disabled={!canInc}
                                                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-sm transition-all ${
                                                        canInc
                                                            ? 'bg-white/10 hover:bg-white/20 text-white active:scale-95'
                                                            : 'bg-white/5 text-white/20 cursor-not-allowed'
                                                    }`}
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Manager & Booster Controls */}
                    <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-col gap-3.5 shadow-xl">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                Manager & Boosters
                            </span>
                            <span className="text-[10px] text-ef-accent font-mono font-bold">
                                QC 90
                            </span>
                        </div>

                        {/* Manager Card Preview */}
                        <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/5 rounded-xl">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-ef-blue/30 to-purple-600/30 border border-white/10 flex items-center justify-center text-lg">
                                👔
                            </div>
                            <div className="flex flex-col flex-1 min-w-0">
                                <span className="text-xs font-black text-white truncate">Manager Boost</span>
                                <span className="text-[10px] text-white/40 truncate">{managerPlayingStyle}</span>
                            </div>
                            <div className="px-2 py-1 rounded bg-ef-accent/10 border border-ef-accent/20 text-ef-accent text-xs font-mono font-black">
                                {managerProficiency}
                            </div>
                        </div>

                        {/* Manager Proficiency Slider */}
                        <div className="flex flex-col gap-1.5 px-1">
                            <div className="flex justify-between items-center text-[10px] text-white/50">
                                <span>Proficiency Level</span>
                                <span className="font-mono font-bold text-white">{managerProficiency}</span>
                            </div>
                            <input
                                type="range"
                                min="70"
                                max="90"
                                value={managerProficiency}
                                onChange={(e) => setManagerProficiency(Number(e.target.value))}
                                className="w-full accent-ef-accent h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="flex justify-between text-[8px] font-mono text-white/30">
                                <span>70</span>
                                <span>85 (+1/+2)</span>
                                <span>88+ (+1/+2/+3)</span>
                                <span>90</span>
                            </div>
                        </div>

                        {/* Booster Slots */}
                        {player?.boosters && player.boosters.length > 0 && (
                            <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                                    Player Boosters
                                </span>
                                <div className="flex flex-col gap-1.5">
                                    {player.boosters.map(b => (
                                        <button
                                            key={b.slot}
                                            type="button"
                                            onClick={() => toggleBooster(b.slot)}
                                            className={`flex items-center justify-between p-2 rounded-xl border text-left transition-all ${
                                                activeBoosterSlots[b.slot]
                                                    ? 'bg-ef-accent/10 border-ef-accent/40 text-ef-accent'
                                                    : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-xs">⚡</span>
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-xs font-bold truncate">
                                                        Slot {b.slot}: {b.name || 'Booster'}
                                                    </span>
                                                    {b.stats && (
                                                        <span className="text-[9px] opacity-60 font-mono truncate">
                                                            {Object.entries(b.stats).map(([k, v]) => `${k.replace(/_/g, ' ')} +${v}`).join(', ')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <span className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded ${
                                                activeBoosterSlots[b.slot] ? 'bg-ef-accent text-black' : 'bg-white/10 text-white/40'
                                            }`}>
                                                {activeBoosterSlots[b.slot] ? 'ON' : 'OFF'}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── RIGHT COLUMNS: 3 ATTRIBUTE GROUPS (Attacking, Defending, Athleticism) ── */}
                <div className="lg:col-span-8 flex flex-col gap-4">
                    <div className="bg-[#0e111a] border border-white/10 rounded-2xl p-4 shadow-xl">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {/* Attacking Group */}
                            <div className="flex flex-col gap-1.5">
                                <div className="border-b border-white/10 pb-1.5 mb-0.5">
                                    <span className="text-xs font-black uppercase tracking-wider text-[#505c70]">
                                        {STAT_GROUPS.attacking.label}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    {STAT_GROUPS.attacking.stats.map(s => {
                                        const val = currentStats[s.key] || 40;
                                        const tier = getAttributeTier(val);
                                        return (
                                            <div
                                                key={s.key}
                                                className="flex items-center justify-between py-0.5 px-1 rounded hover:bg-white/[0.02] transition-colors"
                                            >
                                                <span className={`text-[11px] md:text-xs font-bold tracking-tight truncate ${tier.textColor}`}>
                                                    {s.label}
                                                </span>
                                                <div className={`w-6 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
                                                    {val}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Defending Group */}
                            <div className="flex flex-col gap-1">
                                <div className="border-b border-white/10 pb-1 mb-0.5">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-[#505c70]">
                                        {STAT_GROUPS.defending.label}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    {STAT_GROUPS.defending.stats.map(s => {
                                        const val = currentStats[s.key] || 40;
                                        const tier = getAttributeTier(val);
                                        return (
                                            <div
                                                key={s.key}
                                                className="flex items-center justify-between py-0.5 px-1 rounded hover:bg-white/[0.02] transition-colors"
                                            >
                                                <span className={`text-[11px] md:text-xs font-bold tracking-tight truncate ${tier.textColor}`}>
                                                    {s.label}
                                                </span>
                                                <div className={`w-6 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
                                                    {val}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Athleticism Group */}
                            <div className="flex flex-col gap-1">
                                <div className="border-b border-white/10 pb-1 mb-0.5">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-[#505c70]">
                                        {STAT_GROUPS.athleticism.label}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    {STAT_GROUPS.athleticism.stats.map(s => {
                                        const val = currentStats[s.key] || 40;
                                        const tier = getAttributeTier(val);
                                        return (
                                            <div
                                                key={s.key}
                                                className="flex items-center justify-between py-0.5 px-1 rounded hover:bg-white/[0.02] transition-colors"
                                            >
                                                <span className={`text-[11px] md:text-xs font-bold tracking-tight truncate ${tier.textColor}`}>
                                                    {s.label}
                                                </span>
                                                <div className={`w-6 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
                                                    {val}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── BOTTOM PANELS: Player Model & Physics ── */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* PLAYER MODEL (Physique Parameters) */}
                        <div className="bg-[#0e111a] border border-white/10 rounded-2xl p-4 flex flex-col gap-2.5 shadow-xl">
                            <div className="border-b border-white/10 pb-2">
                                <span className="text-xs font-black uppercase tracking-wider text-[#505c70]">
                                    PLAYER MODEL
                                </span>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                {[
                                    { label: 'Arm Length', value: physique.armLength },
                                    { label: 'Shoulder Width', value: physique.shoulderWidth },
                                    { label: 'Neck Length', value: physique.neckLength },
                                    { label: 'Chest Measurement', value: physique.chestMeasurement },
                                    { label: 'Neck Size', value: physique.neckSize },
                                    { label: 'Shoulder Height', value: physique.shoulderHeight },
                                    { label: 'Leg Length', value: physique.legLength },
                                    { label: 'Thigh Size', value: physique.thighSize },
                                    { label: 'Waist Size', value: physique.waistSize },
                                    { label: 'Arm Size', value: physique.armSize },
                                    { label: 'Calf Size', value: physique.calfSize }
                                ].map((item, idx) => {
                                    const tier = getPlayerModelTier(item.value);
                                    return (
                                        <div
                                            key={idx}
                                            className="flex items-center justify-between py-1 px-2.5 rounded-md bg-[#141724] hover:bg-[#191d2c] border border-white/[0.03] transition-colors"
                                        >
                                            <span className={`text-[11px] md:text-xs font-bold tracking-tight ${tier.textColor}`}>
                                                {item.label}
                                            </span>
                                            <div className={`w-6 h-6 rounded flex items-center justify-center font-mono font-black text-xs text-black shadow-sm ${tier.bgColor}`}>
                                                {item.value ?? '-'}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* PHYSICS (Derived Physique Metrics) */}
                        <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-col gap-3 shadow-xl">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <span className="text-[11px] font-black uppercase tracking-wider text-purple-400">
                                    Derived Physics Metrics
                                </span>
                                <span className="text-[9px] text-white/40 font-mono">Physical Engine</span>
                            </div>
                            <div className="flex flex-col gap-3">
                                {[
                                    { label: 'LEG COVERAGE RADIUS', value: derivedPhysics.legCoverageRadius, unit: 'cm', max: 220 },
                                    { label: 'ARM COVERAGE RADIUS', value: derivedPhysics.armCoverageRadius, unit: 'cm', max: 210 },
                                    { label: 'JUMPING HEIGHT', value: derivedPhysics.jumpingHeight, unit: 'cm', max: 320 },
                                    { label: 'TORSO COLLISION', value: derivedPhysics.torsoCollision, unit: '', max: 75 },
                                    { label: 'LEG LENGTH BASED HEIGHT', value: derivedPhysics.legLengthHeight, unit: 'cm', max: 215 }
                                ].map((item, idx) => {
                                    const percent = Math.min(100, Math.max(10, ((Number(item.value) || 0) / item.max) * 100));
                                    return (
                                        <div key={idx} className="flex flex-col gap-1">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-white/70">
                                                    {item.label}
                                                </span>
                                                <span className="font-mono font-black text-sm text-purple-300">
                                                    {typeof item.value === 'number' ? item.value.toFixed(1) : item.value}
                                                    {item.unit && <span className="text-[9px] text-white/40 ml-0.5">{item.unit}</span>}
                                                </span>
                                            </div>
                                            {/* Gradient Progress Bar */}
                                            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/5">
                                                <div
                                                    className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400 transition-all duration-500 shadow-sm"
                                                    style={{ width: `${percent}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
