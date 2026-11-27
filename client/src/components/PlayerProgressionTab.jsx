import React, { useState, useMemo, useEffect } from 'react';
import { X, Search, User } from 'lucide-react';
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
import SECOND_BOOSTERS from '../data/secondBoosters.json';
import { getManagers, fetchManagers, getActiveManagerId, fetchActiveManagerId } from '../services/managerService';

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

export const PlayerProgressionTab = ({ player, userId, onOverallChange }) => {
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
    
    // Manager Chooser
    const [managersList, setManagersList] = useState(() => getManagers());
    const [selectedManagerId, setSelectedManagerId] = useState(() => getActiveManagerId());
    const [selectedPlaystyle, setSelectedPlaystyle] = useState('');

    const applyManagerChoice = (mgrId, list = managersList) => {
        setSelectedManagerId(mgrId || '');
        if (!mgrId) {
            setSelectedPlaystyle('');
            return;
        }
        const mgr = list.find(m => m.id === mgrId);
        if (mgr && mgr.playstyles) {
            let bestStyle = '';
            let bestRating = 0;
            Object.entries(mgr.playstyles).forEach(([style, rating]) => {
                if (Number(rating) > bestRating) {
                    bestRating = Number(rating);
                    bestStyle = style;
                }
            });
            if (bestStyle) {
                setSelectedPlaystyle(bestStyle);
                setManagerProficiency(bestRating);
                if (bestRating > 70 && (mode === 'base' || mode === 'max')) {
                    setMode('boosted');
                }
            }
        }
    };

    useEffect(() => {
        let isMounted = true;
        const init = async () => {
            let activeId = getActiveManagerId();
            let currentList = getManagers();

            if (userId) {
                try {
                    const [cloudList, cloudActiveId] = await Promise.all([
                        fetchManagers(userId),
                        fetchActiveManagerId(userId)
                    ]);
                    if (isMounted) {
                        if (cloudList) {
                            currentList = cloudList;
                            setManagersList(cloudList);
                        }
                        if (cloudActiveId) {
                            activeId = cloudActiveId;
                        }
                    }
                } catch (e) {
                    console.error('Error fetching managers/active manager:', e);
                }
            }

            if (isMounted && activeId) {
                applyManagerChoice(activeId, currentList);
            }
        };

        init();

        const handleUpdate = () => {
            const list = getManagers();
            setManagersList(list);
            const activeId = getActiveManagerId();
            if (activeId) {
                applyManagerChoice(activeId, list);
            }
        };

        const handleActiveUpdate = (e) => {
            const newActiveId = e?.detail || getActiveManagerId();
            if (newActiveId) {
                applyManagerChoice(newActiveId, managersList);
            }
        };

        window.addEventListener('ef-managers-updated', handleUpdate);
        window.addEventListener('ef-active-manager-updated', handleActiveUpdate);

        return () => {
            isMounted = false;
            window.removeEventListener('ef-managers-updated', handleUpdate);
            window.removeEventListener('ef-active-manager-updated', handleActiveUpdate);
        };
    }, [userId]);

    const selectedManager = useMemo(() => {
        return managersList.find(m => m.id === selectedManagerId) || null;
    }, [managersList, selectedManagerId]);

    const handleSelectManager = (mgrId) => {
        applyManagerChoice(mgrId, managersList);
    };

    const handleSelectPlaystyle = (styleName) => {
        setSelectedPlaystyle(styleName);
        if (selectedManager?.playstyles?.[styleName] !== undefined) {
            const rating = Number(selectedManager.playstyles[styleName]);
            setManagerProficiency(rating);
            if (rating > 70 && (mode === 'base' || mode === 'max')) {
                setMode('boosted');
            } else if (rating === 70 && mode === 'boosted') {
                setMode('max');
            }
        }
    };
    
    // 2nd Booster Selection & Customization
    const booster1 = useMemo(() => {
        return player?.boosters?.find(b => b.slot === 1) || player?.boosters?.[0] || null;
    }, [player]);

    const defaultBooster2 = useMemo(() => {
        return player?.boosters?.find(b => b.slot === 2) || (player?.boosters && player.boosters.length > 1 ? player.boosters[1] : null);
    }, [player]);

    // Booster active slots
    const [activeBoosterSlots, setActiveBoosterSlots] = useState(() => {
        return {
            1: true,
            2: Boolean(defaultBooster2)
        };
    });

    const [selectedSecondBoosterId, setSelectedSecondBoosterId] = useState(() => {
        return defaultBooster2 ? 'default' : null;
    });

    // Booster Modal State
    const [isBoosterModalOpen, setIsBoosterModalOpen] = useState(false);
    const [boosterSearchQuery, setBoosterSearchQuery] = useState('');

    // Manager Modal State
    const [isManagerModalOpen, setIsManagerModalOpen] = useState(false);
    const [managerSearchQuery, setManagerSearchQuery] = useState('');

    const filteredManagersList = useMemo(() => {
        if (!managerSearchQuery.trim()) return managersList;
        const q = managerSearchQuery.toLowerCase();
        return managersList.filter(m => m.name && m.name.toLowerCase().includes(q));
    }, [managersList, managerSearchQuery]);

    useEffect(() => {
        setSelectedSecondBoosterId(defaultBooster2 ? 'default' : null);
        setActiveBoosterSlots({
            1: true,
            2: Boolean(defaultBooster2)
        });
        setIsBoosterModalOpen(false);
        setBoosterSearchQuery('');
    }, [player, defaultBooster2]);

    // Close modals on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (isBoosterModalOpen) setIsBoosterModalOpen(false);
                if (isManagerModalOpen) setIsManagerModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isBoosterModalOpen, isManagerModalOpen]);

    const booster2 = useMemo(() => {
        if (!selectedSecondBoosterId || selectedSecondBoosterId === 'none') {
            return null;
        }
        if (selectedSecondBoosterId === 'default' && defaultBooster2) {
            return { slot: 2, ...defaultBooster2 };
        }
        const custom = SECOND_BOOSTERS.find(b => String(b.id) === String(selectedSecondBoosterId));
        if (custom) {
            return {
                slot: 2,
                id: custom.id,
                name: custom.name,
                stats: custom.stats
            };
        }
        return null;
    }, [selectedSecondBoosterId, defaultBooster2]);

    const effectiveBoosters = useMemo(() => {
        const list = [];
        if (booster1) list.push({ slot: 1, ...booster1 });
        if (booster2) list.push({ slot: 2, ...booster2 });
        return list;
    }, [booster1, booster2]);

    // Filtered 2nd Boost (+1 only, with search by name or boosted ability)
    const filteredSecondBoosters = useMemo(() => {
        const q = boosterSearchQuery.trim().toLowerCase();
        if (!q) return SECOND_BOOSTERS;
        return SECOND_BOOSTERS.filter(b => {
            const nameMatch = b.name.toLowerCase().includes(q) || b.baseName.toLowerCase().includes(q);
            const statMatch = Object.keys(b.stats || {}).some(st => {
                const cleanSt = st.replace(/_/g, ' ').toLowerCase();
                return cleanSt.includes(q);
            });
            return nameMatch || statMatch;
        });
    }, [boosterSearchQuery]);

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

    const formatStatPills = (stats) => {
        if (!stats) return null;
        return Object.entries(stats).map(([k, v]) => {
            const label = k.replace(/_/g, ' ');
            return (
                <span
                    key={k}
                    className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-white/90"
                >
                    <span className="text-[#00f0ff]">+{v}</span>
                    <span className="capitalize">{label}</span>
                </span>
            );
        });
    };

    const formatBoosterStats = (stats) => {
        if (!stats) return '';
        return Object.entries(stats)
            .map(([k, v]) => `${k.replace(/_/g, ' ')} +${v}`)
            .join(', ');
    };

    const handleSecondBoosterChange = (newVal) => {
        setSelectedSecondBoosterId(newVal);
        setActiveBoosterSlots(prev => ({ ...prev, 2: true }));
    };

    const maxLevel = useMemo(() => {
        if (player?.card_type === 'POTW' || player?.cardType === 'POTW') return 1;
        return Math.max(1, Number(player?.maxLevel) || 1);
    }, [player]);

    const availablePoints = useMemo(() => {
        return (maxLevel - 1) * 2;
    }, [maxLevel]);

    const catDefs = useMemo(() => player?.categories || DEFAULT_CATEGORIES, [player]);
    const catKeys = useMemo(() => {
        const getProgressionRank = (key) => {
            const k = key.toLowerCase().replace(/_/g, '');
            if (k === 'shooting') return 0;
            if (k === 'passing') return 1;
            if (k === 'dribbling') return 2;
            if (k === 'dexterity') return 3;
            if (k === 'lowerbodystrength' || k === 'lowerbody') return 4;
            if (k === 'aerialstrength' || k === 'aerial') return 5;
            if (k === 'defending') return 6;
            if (k === 'gk1') return 7;
            if (k === 'gk2') return 8;
            if (k === 'gk3') return 9;
            return 99;
        };

        const keys = Object.keys(catDefs).filter(k => {
            if (selectedPosIndex !== 0 && k.toLowerCase().startsWith('gk')) {
                return false;
            }
            return true;
        });

        return keys.sort((a, b) => getProgressionRank(a) - getProgressionRank(b));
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
        if (slot === 1 && !booster1) return;
        if (slot === 2 && !booster2) {
            setIsBoosterModalOpen(true);
            return;
        }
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

        // 2. Start stats from trained stats (capped at 99)
        const stats = { ...trainedStats };

        // 3. Add manager boost if (managerProficiency > 70 || mode === 'boosted')
        // In eFHUB / Konami engine, manager boost is capped at 99
        if (managerProficiency > 70 || mode === 'boosted') {
            const boosted = applyManagerBoost(stats, managerProficiency);
            Object.keys(boosted).forEach(st => {
                stats[st] = Math.min(99, boosted[st]);
            });
        }

        // 4. Add player boosters (Slot 1 & Slot 2)
        // In eFHUB / Konami engine:
        // - When boosters are disabled (OFF), stats remain capped at 99.
        // - When boosters are enabled (ON), booster stats are applied on top of the 99-capped manager stats
        //   and are NOT capped at 99 (they can exceed 99 to 100, 101, 105+), which directly elevates the overall rating!
        if (mode !== 'base' && effectiveBoosters.length > 0) {
            effectiveBoosters.forEach(b => {
                if (activeBoosterSlots[b.slot] && b.stats) {
                    Object.keys(b.stats).forEach(st => {
                        if (stats[st] !== undefined) {
                            const add = Number(b.stats[st]) || 0;
                            stats[st] = stats[st] + add;
                        }
                    });
                }
            });
        }

        // 5. Add Manager Boosters (e.g. Tackling +1, Low Pass +1)
        if (selectedManager?.boosters?.length > 0) {
            selectedManager.boosters.forEach(b => {
                if (b.stat && b.value) {
                    if (stats[b.stat] !== undefined) {
                        stats[b.stat] = stats[b.stat] + Number(b.value);
                    }
                }
            });
        }

        return stats;
    }, [player, catKeys, catDefs, allocations, mode, activeBoosterSlots, managerProficiency, effectiveBoosters, selectedManager]);

    // Live Overall Rating calculation
    const currentRawOvr = useMemo(() => {
        return calculateRawOverall(currentStats, player?.height, player?.weakFootAccuracy, selectedPosIndex);
    }, [currentStats, player, selectedPosIndex]);

    const currentRoundedOvr = useMemo(() => {
        return Math.floor(currentRawOvr);
    }, [currentRawOvr]);

    useEffect(() => {
        if (onOverallChange && currentRoundedOvr) {
            onOverallChange(currentRoundedOvr);
        }
    }, [currentRoundedOvr, onOverallChange]);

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
                            onClick={() => {
                                setMode('base');
                                setManagerProficiency(70);
                                const zeroAllocs = {};
                                catKeys.forEach(k => zeroAllocs[k] = 0);
                                setAllocations(zeroAllocs);
                            }}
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
                            onClick={() => {
                                setMode('max');
                                setManagerProficiency(70);
                                setAllocations({ ...optimalAllocs });
                            }}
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
                            onClick={() => {
                                setMode('boosted');
                                setManagerProficiency(88);
                                setAllocations({ ...optimalAllocs });
                            }}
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
                        {/* Header with Title & Boost info */}
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                            <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                Manager Proficiency
                            </span>
                            
                            <span className="text-[10px] text-ef-accent font-mono font-bold">
                                {managerProficiency >= 88
                                    ? '+1 to +3 Stat Boost'
                                    : managerProficiency >= 85
                                        ? '+1 to +2 Stat Boost'
                                        : managerProficiency > 70
                                            ? '+1 Stat Boost'
                                            : 'No Boost (70)'}
                            </span>
                        </div>

                        {/* Manager Card Preview & Playstyle Chooser (Click to Change Manager) */}
                        {selectedManager ? (
                            <div className="flex flex-col gap-2.5 p-3 bg-white/[0.03] border border-white/5 rounded-xl">
                                <div className="flex items-center gap-3">
                                    {/* Clickable Manager Pic */}
                                    <div
                                        onClick={() => setIsManagerModalOpen(true)}
                                        title="Click to change manager"
                                        className="relative group w-12 h-12 rounded-xl bg-[#1c2030] border-2 border-cyan-400/50 hover:border-cyan-400 overflow-hidden flex items-center justify-center flex-shrink-0 transition-all hover:scale-105 active:scale-95 shadow-md cursor-pointer"
                                    >
                                        {selectedManager.image ? (
                                            <img
                                                src={selectedManager.image}
                                                alt={selectedManager.name}
                                                className="w-full h-full object-cover object-top"
                                                onError={(e) => { e.target.style.display = 'none'; }}
                                            />
                                        ) : (
                                            <span className="text-xl">👔</span>
                                        )}
                                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <span className="text-[9px] font-black text-cyan-300 uppercase">Change</span>
                                        </div>
                                    </div>
                                    <div className="flex flex-col flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <button
                                                type="button"
                                                onClick={() => setIsManagerModalOpen(true)}
                                                className="text-xs font-black text-white hover:text-cyan-400 transition-colors truncate text-left cursor-pointer flex items-center gap-1.5 group"
                                            >
                                                <span className="truncate">{selectedManager.name}</span>
                                                <span className="text-[9px] text-white/40 group-hover:text-cyan-400">⇄</span>
                                            </button>
                                            <div className="px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono font-black">
                                                {managerProficiency}
                                            </div>
                                        </div>
                                        {/* Manager Boosters */}
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {selectedManager.boosters?.length > 0 ? (
                                                selectedManager.boosters.map((b, idx) => (
                                                    <span
                                                        key={idx}
                                                        className="inline-flex items-center px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 text-[9px] font-bold"
                                                    >
                                                        {b.label || b.stat} +{b.value || 1}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-[9px] text-white/30 italic">No booster</span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Manager Playstyle Selector */}
                                <div className="flex flex-col gap-1.5 pt-2 border-t border-white/5">
                                    <span className="text-[10px] text-white/50 font-bold uppercase tracking-wider">
                                        Choose Playstyle Proficiency
                                    </span>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {Object.entries(selectedManager.playstyles || {})
                                            .filter(([_, rating]) => Number(rating) >= 65 || Number(rating) === Math.max(...Object.values(selectedManager.playstyles || {}).map(Number)))
                                            .map(([style, rating]) => (
                                                <button
                                                    key={style}
                                                    type="button"
                                                    onClick={() => handleSelectPlaystyle(style)}
                                                    className={`px-2 py-1.5 rounded-lg text-left flex items-center justify-between border transition-all text-xs cursor-pointer ${
                                                        selectedPlaystyle === style
                                                            ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-300 font-bold shadow-sm'
                                                            : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                                                    }`}
                                                >
                                                    <span className="truncate text-[11px]">{style}</span>
                                                    <span className="font-mono font-black text-cyan-400 text-[11px] ml-1">
                                                        {rating}
                                                    </span>
                                                </button>
                                            ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Generic Manager Level Preview (Click to Choose Manager) */
                            <div
                                onClick={() => setIsManagerModalOpen(true)}
                                className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/5 hover:border-cyan-500/40 rounded-xl cursor-pointer transition-all group"
                                title="Click to choose a manager"
                            >
                                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-ef-blue/30 to-purple-600/30 border border-white/10 group-hover:border-cyan-400/50 flex items-center justify-center text-xl flex-shrink-0 transition-transform group-hover:scale-105">
                                    👔
                                </div>
                                <div className="flex flex-col flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-white group-hover:text-cyan-400 transition-colors truncate flex items-center gap-1.5">
                                            <span>Manual Manager Level</span>
                                            <span className="text-[10px] text-white/40">⇄</span>
                                        </span>
                                        <div className="px-2.5 py-1 rounded-lg bg-ef-accent/10 border border-ef-accent/20 text-ef-accent text-xs font-mono font-black">
                                            {managerProficiency}
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-white/40 truncate">
                                        {managerProficiency >= 88
                                            ? 'High Tier (88+ Boost) • Click to select manager'
                                            : managerProficiency >= 85
                                                ? 'Standard Tier (85-87 Boost) • Click to select manager'
                                                : managerProficiency > 70
                                                    ? 'Low Tier (71-84 Boost) • Click to select manager'
                                                    : 'Base Rating (No Boost) • Click to select manager'}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Manager Proficiency Slider */}
                        <div className="flex flex-col gap-2 px-1">
                            <div className="flex justify-between items-center text-[10px] text-white/50">
                                <span className="font-bold uppercase tracking-wider">Proficiency Level</span>
                                <span className="font-mono font-black text-ef-accent text-xs">{managerProficiency}</span>
                            </div>
                            <input
                                type="range"
                                min="70"
                                max="90"
                                step="1"
                                value={managerProficiency}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setManagerProficiency(val);
                                    if (val > 70 && (mode === 'base' || mode === 'max')) {
                                        setMode('boosted');
                                    } else if (val === 70 && mode === 'boosted') {
                                        setMode('max');
                                    }
                                }}
                                className="w-full accent-ef-accent h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="flex justify-between text-[8px] font-mono text-white/40 px-0.5">
                                <span>70 (Base)</span>
                                <span>88</span>
                                <span>89</span>
                                <span>90 (Max)</span>
                            </div>

                            {/* Preset Buttons */}
                            <div className="grid grid-cols-4 gap-1.5 mt-1">
                                {[
                                    { val: 70, label: '70' },
                                    { val: 88, label: '88' },
                                    { val: 89, label: '89' },
                                    { val: 90, label: '90' }
                                ].map((p) => (
                                    <button
                                        key={p.val}
                                        type="button"
                                        onClick={() => {
                                            setManagerProficiency(p.val);
                                            if (p.val > 70 && (mode === 'base' || mode === 'max')) {
                                                setMode('boosted');
                                            } else if (p.val === 70 && mode === 'boosted') {
                                                setMode('max');
                                            }
                                        }}
                                        className={`py-1 rounded-lg text-[10px] font-mono font-bold border transition-all text-center ${
                                            managerProficiency === p.val
                                                ? 'bg-ef-accent text-black border-ef-accent font-black shadow-sm'
                                                : 'bg-white/5 border-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Booster Slots */}
                        {(booster1 || booster2 || (player?.boosters && player.boosters.length > 0)) && (
                            <div className="flex flex-col gap-2.5 pt-3 border-t border-white/10">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                        Player Boosters
                                    </span>
                                    <span className="text-[10px] text-ef-accent font-mono font-bold">
                                        Slot 1 & 2
                                    </span>
                                </div>

                                {/* Vertical Layout for Booster Slots */}
                                <div className="flex flex-col gap-2">
                                    {/* ─── SLOT 1: Primary Booster Row ─── */}
                                    <div className="flex items-center gap-2">
                                        {/* Slot 1 Dropdown Display (Matches height of hexagon; non-clickable) */}
                                        <div
                                            className={`flex h-10 w-full flex-1 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-black select-none transition-all ${
                                                activeBoosterSlots[1] && booster1
                                                    ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.18)]'
                                                    : 'border-white/10 bg-[#161a22] text-white/40'
                                            }`}
                                        >
                                            <span className="truncate">
                                                {booster1?.name || 'Booster 1'}
                                            </span>
                                            <svg
                                                width="10"
                                                height="10"
                                                viewBox="0 0 10 6"
                                                fill="currentColor"
                                                className={`shrink-0 ${
                                                    activeBoosterSlots[1] && booster1 ? 'text-[#00f0ff]' : 'text-zinc-500'
                                                }`}
                                            >
                                                <path d="M0 0l5 6 5-6z" />
                                            </svg>
                                        </div>

                                        {/* Booster 1 Hexagon Toggle Button */}
                                        <button
                                            type="button"
                                            onClick={() => toggleBooster(1)}
                                            disabled={!booster1}
                                            title={activeBoosterSlots[1] && booster1 ? 'Booster 1 ON — click to disable' : 'Booster 1 OFF — click to enable'}
                                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <img
                                                src={activeBoosterSlots[1] && booster1 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                                alt="Booster 1"
                                                className={`w-9 h-9 object-contain block transition-all ${
                                                    activeBoosterSlots[1] && booster1
                                                        ? 'drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]'
                                                        : 'opacity-35 hover:opacity-70'
                                                }`}
                                            />
                                        </button>
                                    </div>

                                    {/* ─── SLOT 2: 2nd Crafting Booster Row ─── */}
                                    <div className="flex items-center gap-2">
                                        {/* Slot 2 Dropdown Button (Opens Popup Modal) */}
                                        <button
                                            type="button"
                                            onClick={() => setIsBoosterModalOpen(true)}
                                            title="Booster 2 — Click to select craft booster"
                                            className={`flex h-10 w-full flex-1 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-black outline-none transition-all group cursor-pointer ${
                                                activeBoosterSlots[2] && booster2
                                                    ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.18)] hover:border-[#00f0ff]/70'
                                                    : booster2
                                                        ? 'border-white/10 bg-[#161a22] text-white/50 hover:border-white/20 hover:text-white/70'
                                                        : 'border-white/10 bg-[#161a22] text-zinc-400 hover:border-white/20 hover:text-white/80'
                                            }`}
                                        >
                                            <span className="truncate">
                                                {booster2 ? booster2.name : 'Booster 2'}
                                            </span>
                                            <svg
                                                width="10"
                                                height="10"
                                                viewBox="0 0 10 6"
                                                fill="currentColor"
                                                className={`shrink-0 transition-transform ${
                                                    isBoosterModalOpen ? 'rotate-180' : ''
                                                } ${
                                                    activeBoosterSlots[2] && booster2 ? 'text-[#00f0ff]' : 'text-zinc-500'
                                                }`}
                                            >
                                                <path d="M0 0l5 6 5-6z" />
                                            </svg>
                                        </button>

                                        {/* Booster 2 Hexagon Toggle Button */}
                                        <button
                                            type="button"
                                            onClick={() => toggleBooster(2)}
                                            title={activeBoosterSlots[2] && booster2 ? 'Booster 2 ON — click to disable' : 'Booster 2 OFF — click to enable'}
                                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                                        >
                                            <img
                                                src={activeBoosterSlots[2] && booster2 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                                alt="Booster 2"
                                                className={`w-9 h-9 object-contain block transition-all ${
                                                    activeBoosterSlots[2] && booster2
                                                        ? 'drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]'
                                                        : 'opacity-35 hover:opacity-70'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                </div>

                                {/* Display Active Boosted Stats Badges */}
                                {( (activeBoosterSlots[1] && booster1?.stats) || (activeBoosterSlots[2] && booster2?.stats) ) && (
                                    <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1.5 mt-0.5">
                                        <span className="text-[9px] font-mono uppercase tracking-wider text-white/40 font-bold">
                                            Active Booster Stat Effects
                                        </span>
                                        <div className="flex flex-wrap gap-1">
                                            {activeBoosterSlots[1] && booster1?.stats && formatStatPills(booster1.stats)}
                                            {activeBoosterSlots[2] && booster2?.stats && formatStatPills(booster2.stats)}
                                        </div>
                                    </div>
                                )}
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
                                                <div className={`min-w-[26px] px-1 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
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
                                                <div className={`min-w-[26px] px-1 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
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
                                                <div className={`min-w-[26px] px-1 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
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
                        <div className="bg-[#0e111a] border border-white/10 rounded-2xl p-4 flex flex-col gap-1.5 shadow-xl">
                            <div className="border-b border-white/10 pb-1.5 mb-0.5">
                                <span className="text-xs font-black uppercase tracking-wider text-[#505c70]">
                                    PLAYER MODEL
                                </span>
                            </div>
                            <div className="flex flex-col gap-0.5">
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
                                            className="flex items-center justify-between py-0.5 px-1 rounded hover:bg-white/[0.02] transition-colors"
                                        >
                                            <span className={`text-[11px] md:text-xs font-bold tracking-tight truncate ${tier.textColor}`}>
                                                {item.label}
                                            </span>
                                            <div className={`min-w-[26px] px-1 h-5 rounded-[3px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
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

            {/* ─── SELECT BOOSTER POPUP MODAL (eFHUB Style) ─── */}
            {isBoosterModalOpen && (
                <div
                    onClick={() => setIsBoosterModalOpen(false)}
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-[#12141c] border border-white/15 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
                    >
                        {/* Modal Header */}
                        <div className="flex items-start justify-between p-4 pb-3 border-b border-white/10 bg-[#161824]">
                            <div className="flex flex-col">
                                <h3 className="text-base font-black text-white tracking-wide">Select Booster</h3>
                                <span className="text-xs text-white/40 font-mono">Slot 2</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsBoosterModalOpen(false)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Search Bar */}
                        <div className="p-4 pb-2 bg-[#12141c]">
                            <div className="flex items-center gap-2.5 bg-[#181b26] border border-white/10 focus-within:border-ef-accent/60 rounded-xl px-3 py-2.5 transition-colors">
                                <span className="text-xs text-white/40">🔍</span>
                                <input
                                    type="text"
                                    value={boosterSearchQuery}
                                    onChange={(e) => setBoosterSearchQuery(e.target.value)}
                                    placeholder="Search boosters..."
                                    autoFocus
                                    className="w-full bg-transparent text-sm text-white placeholder-white/40 outline-none font-medium"
                                />
                                {boosterSearchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setBoosterSearchQuery('')}
                                        className="text-white/40 hover:text-white text-xs px-1 cursor-pointer"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Scrollable List */}
                        <div className="flex-1 overflow-y-auto p-4 pt-2 flex flex-col gap-2.5 custom-scrollbar">
                            {/* 1. Default Pre-assigned Booster (if exists) */}
                            {defaultBooster2 && (!boosterSearchQuery || defaultBooster2.name.toLowerCase().includes(boosterSearchQuery.toLowerCase())) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSecondBoosterChange('default');
                                        setIsBoosterModalOpen(false);
                                        setBoosterSearchQuery('');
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

                            {/* Section header for 29 craft boosters */}
                            <div className="flex items-center gap-2 my-1 px-1">
                                <div className="h-[1px] flex-1 bg-white/10"></div>
                                <span className="text-[9px] font-bold uppercase tracking-wider text-white/40">
                                    Crafting Boosters (+1) • {filteredSecondBoosters.length} Available
                                </span>
                                <div className="h-[1px] flex-1 bg-white/10"></div>
                            </div>

                            {/* 2. Filtered 29 +1 Boosters */}
                            {filteredSecondBoosters.length === 0 ? (
                                <div className="p-8 text-center text-sm text-white/40 font-mono">
                                    No boosters matching "{boosterSearchQuery}"
                                </div>
                            ) : (
                                filteredSecondBoosters.map(b => {
                                    const isSelected = selectedSecondBoosterId === String(b.id);
                                    return (
                                        <button
                                            key={b.id}
                                            type="button"
                                            onClick={() => {
                                                handleSecondBoosterChange(String(b.id));
                                                setIsBoosterModalOpen(false);
                                                setBoosterSearchQuery('');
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
                </div>
            )}

            {/* ─── SELECT MANAGER POPUP MODAL (eFHUB Style Grid) ─── */}
            {isManagerModalOpen && (
                <div
                    onClick={() => {
                        setIsManagerModalOpen(false);
                        setManagerSearchQuery('');
                    }}
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-xl bg-[#141620] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-4 border-b border-white/10 bg-[#161824]">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                                    <User size={16} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-white tracking-wide">
                                        Select Manager
                                    </h3>
                                    <p className="text-[10px] text-white/40">
                                        Choose a manager to apply playstyle proficiency & boosters
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsManagerModalOpen(false);
                                    setManagerSearchQuery('');
                                }}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Search Bar */}
                        <div className="p-3 border-b border-white/5 bg-[#12141c]">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={13} />
                                <input
                                    type="text"
                                    placeholder="Search manager name..."
                                    value={managerSearchQuery}
                                    onChange={(e) => setManagerSearchQuery(e.target.value)}
                                    className="w-full bg-[#1b1e2a] border border-white/10 rounded-xl pl-8 pr-8 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-400 transition-colors"
                                    autoFocus
                                />
                                {managerSearchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setManagerSearchQuery('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                                    >
                                        <X size={12} />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Managers Grid */}
                        <div className="p-4 overflow-y-auto flex-1 bg-[#10121a]">
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-y-5 gap-x-3 justify-items-center">
                                {/* 1. First Option: No Manager */}
                                {!managerSearchQuery && (
                                    <div
                                        onClick={() => {
                                            handleSelectManager('');
                                            setIsManagerModalOpen(false);
                                            setManagerSearchQuery('');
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

                                {/* Manager Cards (as shown in user pic) */}
                                {filteredManagersList.map((m) => {
                                    const isSelected = selectedManagerId === m.id;
                                    const maxRating = m.playstyles
                                        ? Math.max(0, ...Object.values(m.playstyles).map(Number))
                                        : 0;

                                    return (
                                        <div
                                            key={m.id}
                                            onClick={() => {
                                                handleSelectManager(m.id);
                                                setIsManagerModalOpen(false);
                                                setManagerSearchQuery('');
                                            }}
                                            className="flex flex-col items-center cursor-pointer group w-[74px] sm:w-[84px]"
                                        >
                                            {/* Card Photo Box with Silver Border */}
                                            <div className={`relative w-full aspect-[4/5] rounded-2xl border-2 transition-all group-hover:scale-105 shadow-md bg-[#181b26] ${
                                                isSelected
                                                    ? 'border-cyan-400 ring-2 ring-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.4)]'
                                                    : 'border-[#b8c2cc] group-hover:border-cyan-400'
                                            }`}>
                                                {/* Image inside rounded container */}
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

                                                {/* Top-Right Green Proficiency Rating Badge */}
                                                {maxRating > 0 && (
                                                    <div className="absolute -top-1 -right-1 bg-[#00ff87] text-black font-black text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-bl-lg rounded-tr-xl font-mono leading-none shadow-md z-10">
                                                        {maxRating}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Truncated Manager Name */}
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

                            {/* Empty Search State */}
                            {filteredManagersList.length === 0 && (
                                <div className="py-12 text-center text-xs text-white/40 font-mono">
                                    No managers matching "{managerSearchQuery}"
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
