import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, RotateCcw } from 'lucide-react';
import {
    POSITION_LIST,
    POSITION_MAP,
    DEFAULT_CATEGORIES,
    STAT_GROUPS,
    allocationCost,
    nextAllocationCost,
    optimizeAllocations,
    getAttributeTier,
    getPlayerModelTier,
    getProgressionIcon,
    getSortedCategoryKeys,
    extractPlayerPhysique,
    extractPlayerDerivedPhysics,
    computePlayerProgressionState,
    isPotwCard
} from '../utils/progression';
import SECOND_BOOSTERS from '../data/secondBoosters.json';
import { getManagers, fetchManagers, getActiveManagerId, fetchActiveManagerId } from '../services/managerService';
import ManagerPickerModal from './ManagerPickerModal';
import BoosterPickerModal from './BoosterPickerModal';

export const PlayerProgressionTab = ({ player, userId, onOverallChange, onUpdatePlayer, isActive = true }) => {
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

    // Manager Modal State
    const [isManagerModalOpen, setIsManagerModalOpen] = useState(false);

    // Mobile Bottom Bar Popup State: null | 'manager' | 'proficiency' | 'mode' | 'steppers'
    const [activeMobilePopup, setActiveMobilePopup] = useState(null);

    useEffect(() => {
        if (!isActive) setActiveMobilePopup(null);
    }, [isActive]);

    useEffect(() => {
        if (!activeMobilePopup) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setActiveMobilePopup(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [activeMobilePopup]);

    useEffect(() => {
        setSelectedSecondBoosterId(defaultBooster2 ? 'default' : null);
        setActiveBoosterSlots({
            1: true,
            2: Boolean(defaultBooster2)
        });
        setIsBoosterModalOpen(false);
        setActiveMobilePopup(null);
    }, [player, defaultBooster2]);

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

    const isPotw = useMemo(() => isPotwCard(player), [player]);

    const [customMaxLevel, setCustomMaxLevel] = useState(() => Math.max(1, Number(player?.maxLevel) || 1));
    const [isLevelCapModalOpen, setIsLevelCapModalOpen] = useState(false);
    const [levelCapInput, setLevelCapInput] = useState('');
    const [savingLevelCap, setSavingLevelCap] = useState(false);

    useEffect(() => {
        setCustomMaxLevel(Math.max(1, Number(player?.maxLevel) || 1));
        setIsLevelCapModalOpen(false);
    }, [player?.id, player?._id, player?.maxLevel]);

    const maxLevel = useMemo(() => {
        if (isPotw) return 1;
        return Math.max(1, Number(customMaxLevel) || 1);
    }, [isPotw, customMaxLevel]);

    const availablePoints = useMemo(() => {
        return (maxLevel - 1) * 2;
    }, [maxLevel]);

    const catDefs = useMemo(() => player?.categories || DEFAULT_CATEGORIES, [player]);
    const catKeys = useMemo(() => getSortedCategoryKeys(catDefs, selectedPosIndex), [catDefs, selectedPosIndex]);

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

    const handleOpenLevelCapModal = () => {
        if (isPotw) return;
        setLevelCapInput(String(maxLevel));
        setIsLevelCapModalOpen(true);
    };

    const handleSaveLevelCap = async (e) => {
        if (e) e.preventDefault();
        if (isPotw || savingLevelCap) return;
        const parsed = Math.min(99, Math.max(1, parseInt(levelCapInput, 10) || 1));
        const newPoints = (parsed - 1) * 2;
        const newAllocs = newPoints > 0 && player?.baseStats
            ? optimizeAllocations({ ...player, maxLevel: parsed }, newPoints, selectedPosIndex)
            : catKeys.reduce((acc, k) => ({ ...acc, [k]: 0 }), {});

        setCustomMaxLevel(parsed);
        if (mode !== 'base') {
            setAllocations(newAllocs);
        }

        if (player?._id && onUpdatePlayer) {
            setSavingLevelCap(true);
            try {
                await onUpdatePlayer(player._id, {
                    maxLevel: parsed,
                    progressionAllocations: newAllocs
                }, false);
            } catch (err) {
                console.error('Failed to save level cap:', err);
            } finally {
                setSavingLevelCap(false);
            }
        }
        setIsLevelCapModalOpen(false);
    };

    const toggleBooster = (slot) => {
        if (slot === 1 && !booster1) return;
        if (slot === 2 && !booster2) {
            setIsBoosterModalOpen(true);
            return;
        }
        setActiveBoosterSlots(prev => ({ ...prev, [slot]: !prev[slot] }));
    };

    // Compute dynamic current stats & live overall rating via shared progression engine
    const progressionState = useMemo(() => {
        return computePlayerProgressionState(player, {
            mode,
            allocations,
            maxLevel,
            posIndex: selectedPosIndex,
            managerProficiency,
            managerBoosters: selectedManager?.boosters || [],
            activeBoosterSlots,
            booster1,
            booster2,
            applyManagerWhenMax: managerProficiency > 70
        });
    }, [player, allocations, maxLevel, selectedPosIndex, mode, activeBoosterSlots, managerProficiency, booster1, booster2, selectedManager]);

    const currentStats = useMemo(() => progressionState.stats || {}, [progressionState]);
    const currentRawOvr = progressionState.rawOverall || 0;
    const currentRoundedOvr = progressionState.overall || 0;

    useEffect(() => {
        if (onOverallChange && currentRoundedOvr) {
            onOverallChange(currentRoundedOvr);
        }
    }, [currentRoundedOvr, onOverallChange]);

    // Physique & Physics data
    const physique = useMemo(() => {
        return extractPlayerPhysique(player) || {
            armLength: 7, shoulderWidth: 7, neckLength: 7,
            chestMeasurement: 5, neckSize: 5, shoulderHeight: 9,
            legLength: 8, thighSize: 6, waistSize: 5, armSize: 5, calfSize: 6
        };
    }, [player]);

    const derivedPhysics = useMemo(() => {
        return extractPlayerDerivedPhysics(player) || {
            legCoverageRadius: 180.0,
            armCoverageRadius: 170.0,
            jumpingHeight: 265.0,
            torsoCollision: 52.0,
            legLengthHeight: player?.height || 185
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

    const hasBoosters = Boolean(booster1 || booster2 || (player?.boosters && player.boosters.length > 0));

    const playerModelItems = [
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
    ];

    const physicsItems = [
        { label: 'LEG COVERAGE RADIUS', value: derivedPhysics.legCoverageRadius, unit: 'cm', max: 220 },
        { label: 'ARM COVERAGE RADIUS', value: derivedPhysics.armCoverageRadius, unit: 'cm', max: 210 },
        { label: 'JUMPING HEIGHT', value: derivedPhysics.jumpingHeight, unit: 'cm', max: 320 },
        { label: 'TORSO COLLISION', value: derivedPhysics.torsoCollision, unit: '', max: 75 },
        { label: 'LEG LENGTH BASED HEIGHT', value: derivedPhysics.legLengthHeight, unit: 'cm', max: 215 }
    ];

    const handleModeSelect = (nextMode) => {
        if (nextMode === 'base') {
            setMode('base');
            setManagerProficiency(70);
            const zeroAllocs = {};
            catKeys.forEach(k => zeroAllocs[k] = 0);
            setAllocations(zeroAllocs);
        } else if (nextMode === 'max') {
            setMode('max');
            setManagerProficiency(70);
            setAllocations({ ...optimalAllocs });
        } else if (nextMode === 'boosted') {
            setMode('boosted');
            const selectedStyleRating = selectedManager?.playstyles?.[selectedPlaystyle];
            setManagerProficiency(prev => {
                if (prev > 70) return prev;
                if (selectedStyleRating && Number(selectedStyleRating) > 70) return Number(selectedStyleRating);
                return 88;
            });
            setAllocations({ ...optimalAllocs });
        }
    };

    const handleProficiencyChange = (val) => {
        const nextVal = Number(val);
        setManagerProficiency(nextVal);
        if (nextVal > 70 && (mode === 'base' || mode === 'max')) {
            setMode('boosted');
        } else if (nextVal === 70 && mode === 'boosted') {
            setMode('max');
        }
    };

    const renderModeToggleButtons = (compact = false) => (
        <div className={`flex items-center bg-[#181920] p-1 rounded-xl border border-white/10 ${compact ? 'w-full' : ''}`}>
            <button
                type="button"
                onClick={() => handleModeSelect('base')}
                className={`${compact ? 'flex-1 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'} rounded-lg font-black transition-all ${
                    mode === 'base'
                        ? 'bg-white/20 text-white shadow'
                        : 'text-white/40 hover:text-white'
                }`}
            >
                BASE
            </button>
            <button
                type="button"
                onClick={() => handleModeSelect('max')}
                className={`${compact ? 'flex-1 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'} rounded-lg font-black transition-all ${
                    mode === 'max'
                        ? 'bg-[#b6e22f] text-black shadow-lg font-black'
                        : 'text-white/40 hover:text-white'
                }`}
            >
                MAX
            </button>
            <button
                type="button"
                onClick={() => handleModeSelect('boosted')}
                className={`${compact ? 'flex-1 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'} rounded-lg font-black transition-all ${
                    mode === 'boosted'
                        ? 'bg-gradient-to-r from-ef-accent to-emerald-400 text-black shadow-lg font-black'
                        : 'text-white/40 hover:text-white'
                }`}
            >
                BOOSTED
            </button>
        </div>
    );

    const renderStatGroup = (group, compact = false) => (
        <div className={`flex flex-col ${compact ? 'gap-0.5' : 'gap-1'}`}>
            <div className={`border-b border-white/10 ${compact ? 'pb-1 mb-0.5' : 'pb-1.5 mb-0.5'}`}>
                <span className={`${compact ? 'text-[10px]' : 'text-xs'} font-black uppercase tracking-wider text-[#505c70]`}>
                    {group.label}
                </span>
            </div>
            <div className="flex flex-col gap-0.5">
                {group.stats.map(s => {
                    const val = currentStats[s.key] || 40;
                    const tier = getAttributeTier(val);
                    return (
                        <div
                            key={s.key}
                            className={`flex items-center justify-between gap-1 ${compact ? 'py-[1px] px-0.5' : 'py-0.5 px-1'} rounded hover:bg-white/[0.02] transition-colors`}
                        >
                            <span className={`${compact ? 'text-[10.5px] leading-tight' : 'text-[11px] md:text-xs'} font-bold tracking-tight truncate ${tier.textColor}`}>
                                {s.label}
                            </span>
                            <div className={`${compact ? 'min-w-[22px] h-[18px] text-[10px]' : 'min-w-[26px] h-5 text-[11px]'} px-1 rounded-[3px] flex items-center justify-center font-mono font-black text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
                                {val}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const renderPlayerModelSection = (compact = false) => (
        <div className={compact ? 'flex flex-col gap-0.5' : 'bg-[#0e111a] border border-white/10 rounded-2xl p-4 flex flex-col gap-1.5 shadow-xl'}>
            <div className={`border-b border-white/10 ${compact ? 'pb-1 mb-0.5' : 'pb-1.5 mb-0.5'}`}>
                <span className={`${compact ? 'text-[10px]' : 'text-xs'} font-black uppercase tracking-wider text-[#505c70]`}>
                    PLAYER MODEL
                </span>
            </div>
            <div className="flex flex-col gap-0.5">
                {playerModelItems.map((item, idx) => {
                    const tier = getPlayerModelTier(item.value);
                    return (
                        <div
                            key={idx}
                            className={`flex items-center justify-between gap-1 ${compact ? 'py-[1px] px-0.5' : 'py-0.5 px-1'} rounded hover:bg-white/[0.02] transition-colors`}
                        >
                            <span className={`${compact ? 'text-[10.5px] leading-tight' : 'text-[11px] md:text-xs'} font-bold tracking-tight truncate ${tier.textColor}`}>
                                {item.label}
                            </span>
                            <div className={`${compact ? 'min-w-[22px] h-[18px] text-[10px]' : 'min-w-[26px] h-5 text-[11px]'} px-1 rounded-[3px] flex items-center justify-center font-mono font-black text-black shadow-sm flex-shrink-0 ${tier.bgColor}`}>
                                {item.value ?? '-'}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const renderPhysicsSection = (compact = false) => (
        <div className={`bg-[#121318] border border-white/10 ${compact ? 'rounded-xl p-2.5 gap-2' : 'rounded-2xl p-4 gap-3'} flex flex-col shadow-xl`}>
            <div className={`flex items-center justify-between border-b border-white/10 ${compact ? 'pb-1.5' : 'pb-2'}`}>
                <span className={`${compact ? 'text-[10px] text-[#505c70]' : 'text-[11px] text-purple-400'} font-black uppercase tracking-wider`}>
                    {compact ? 'PHYSICS' : 'Derived Physics Metrics'}
                </span>
                {!compact && <span className="text-[9px] text-white/40 font-mono">Physical Engine</span>}
            </div>
            <div className={`flex flex-col ${compact ? 'gap-2' : 'gap-3'}`}>
                {physicsItems.map((item, idx) => {
                    const percent = Math.min(100, Math.max(10, ((Number(item.value) || 0) / item.max) * 100));
                    return (
                        <div key={idx} className="flex flex-col gap-1">
                            <div className="flex justify-between items-center gap-1 text-xs">
                                <span className={`${compact ? 'text-[8.5px] leading-tight truncate' : 'text-[10px]'} font-black uppercase tracking-wider text-white/70`}>
                                    {item.label}
                                </span>
                                <span className={`font-mono font-black ${compact ? 'text-[11px] text-white' : 'text-sm text-purple-300'} shrink-0`}>
                                    {typeof item.value === 'number' ? item.value.toFixed(1) : item.value}
                                    {!compact && item.unit && <span className="text-[9px] text-white/40 ml-0.5">{item.unit}</span>}
                                </span>
                            </div>
                            <div className={`${compact ? 'h-1.5' : 'h-2 p-0.5 border border-white/5'} w-full bg-white/5 rounded-full overflow-hidden`}>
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
    );

    const renderStepperBody = () => (
        availablePoints === 0 ? (
            <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                <div className="text-xs font-black text-white/80">Level Cap Not Set (Level 1)</div>
                <div className="text-[10px] text-white/40 mt-1 mb-3">
                    Set this card's Level Cap to unlock progression points and customize stats.
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setActiveMobilePopup(null);
                        handleOpenLevelCapModal();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-ef-accent text-ef-dark font-black text-[11px] uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                    Set Level Cap
                </button>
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
        )
    );

    const renderManagerCard = () => (
        selectedManager ? (
            <div className="flex flex-col gap-2.5 p-3 bg-white/[0.03] border border-white/5 rounded-xl">
                <div className="flex items-center gap-3">
                    <div
                        onClick={() => {
                            setActiveMobilePopup(null);
                            setIsManagerModalOpen(true);
                        }}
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
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveMobilePopup(null);
                                    setIsManagerModalOpen(true);
                                }}
                                className="text-xs font-black text-white hover:text-cyan-400 transition-colors truncate text-left cursor-pointer flex items-center gap-1.5 group"
                            >
                                <span className="truncate">{selectedManager.name}</span>
                                <span className="text-[9px] text-white/40 group-hover:text-cyan-400">⇄</span>
                            </button>
                            <div className="px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono font-black shrink-0">
                                {managerProficiency}
                            </div>
                        </div>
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
            <div
                onClick={() => {
                    setActiveMobilePopup(null);
                    setIsManagerModalOpen(true);
                }}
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
        )
    );

    const renderProficiencySlider = (compact = false) => (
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
                onChange={(e) => handleProficiencyChange(e.target.value)}
                className="w-full accent-ef-accent h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-[8px] font-mono text-white/40 px-0.5">
                <span>70 (Base)</span>
                <span>88</span>
                <span>89</span>
                <span>90 (Max)</span>
            </div>
            {!compact && (
                <div className="grid grid-cols-4 gap-1.5 mt-1">
                    {[70, 88, 89, 90].map((val) => (
                        <button
                            key={val}
                            type="button"
                            onClick={() => handleProficiencyChange(val)}
                            className={`py-1 rounded-lg text-[10px] font-mono font-bold border transition-all text-center ${
                                managerProficiency === val
                                    ? 'bg-ef-accent text-black border-ef-accent font-black shadow-sm'
                                    : 'bg-white/5 border-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            {val}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );

    const renderLevelCapAndPoints = (compact = false) => (
        <div className={`flex items-center ${compact ? 'justify-between gap-2 bg-[#121318] border border-white/10 rounded-xl p-2.5' : 'gap-3'} text-xs font-mono`}>
            {!isPotw ? (
                <button
                    type="button"
                    onClick={handleOpenLevelCapModal}
                    title="Click to set Level Cap"
                    className={`flex flex-col items-start ${compact ? 'px-1 py-0.5' : 'px-2 py-1 -mx-2 -my-1'} rounded-lg border border-transparent hover:border-ef-accent/40 hover:bg-ef-accent/5 transition-all cursor-pointer group`}
                >
                    <span className="text-[9px] uppercase tracking-wider text-white/40 group-hover:text-ef-accent/80 font-inter flex items-center gap-1">
                        Level Cap <span className="text-[9px] opacity-60 group-hover:opacity-100">✎</span>
                    </span>
                    <span className="text-sm font-black text-white group-hover:text-ef-accent transition-colors">
                        {maxLevel}
                    </span>
                </button>
            ) : (
                <div className="flex flex-col">
                    <span className="text-[9px] uppercase tracking-wider text-white/40 font-inter">Level Cap</span>
                    <span className="text-sm font-black text-white">{maxLevel}</span>
                </div>
            )}
            <div className="w-[1px] h-6 bg-white/10"></div>
            <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-wider text-white/40 font-inter">Points</span>
                <span className="text-sm font-black text-ef-accent">
                    {availablePoints - usedPoints} / {availablePoints}
                </span>
            </div>
        </div>
    );

    const renderMiniCardHud = (compact = false) => (
        <div className={`flex items-center gap-2 bg-[#1b1c23] border border-white/10 rounded-xl ${compact ? 'p-2 flex-1 justify-start' : 'p-1.5 pr-3'} shadow-inner`}>
            {player.image ? (
                <img src={player.image} alt="" className={`${compact ? 'w-11 h-14' : 'w-10 h-10'} object-contain rounded-lg filter drop-shadow shrink-0`} />
            ) : (
                <div className={`${compact ? 'w-11 h-14' : 'w-10 h-10'} rounded-lg bg-white/5 flex items-center justify-center text-xs shrink-0`}>⚽</div>
            )}
            <div className="flex flex-col items-start leading-tight min-w-0">
                <div className="flex items-baseline gap-1 flex-wrap">
                    <span className={`${compact ? 'text-2xl' : 'text-xl'} font-black font-mono text-ef-accent tracking-tight`}>
                        {currentRoundedOvr}
                    </span>
                    <span className="text-[10px] font-mono text-white/40">
                        ({currentRawOvr.toFixed(2)})
                    </span>
                </div>
                <span className={`${compact ? 'text-[10px]' : 'text-[9px]'} font-black uppercase text-white/70 tracking-widest`}>
                    {POSITION_LIST[selectedPosIndex]}
                </span>
            </div>
        </div>
    );

    const mobileModeBadgeClass = mode === 'boosted'
        ? 'bg-gradient-to-r from-ef-accent to-emerald-400 text-black'
        : mode === 'max'
            ? 'bg-[#b6e22f] text-black'
            : 'bg-white/15 text-white border border-white/15';

    return (
        <div className="flex flex-col gap-5 text-white font-inter select-none pb-24 md:pb-6">
            {/* ══════════════════════════════════════════════════════════════════
                MOBILE LAYOUT (< 768px ONLY; Tablets & Desktop use standard layout)
               ══════════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col gap-2.5 md:hidden">
                {/* 1. Top 2-Booster Selector Bar (only if card has boosters) */}
                {hasBoosters && (
                    <div className="bg-[#0e111a] border border-white/10 rounded-xl p-1.5 flex items-center gap-1.5 shadow-xl">
                        {/* Booster 1 Name Pill (Non-clickable display) */}
                        <div
                            className={`flex h-9 flex-1 min-w-0 items-center justify-between gap-1 rounded-lg border px-2 text-[11px] font-black select-none transition-all ${
                                activeBoosterSlots[1] && booster1
                                    ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff]'
                                    : 'border-white/10 bg-[#161a22] text-white/40'
                            }`}
                        >
                            <span className="truncate">{booster1?.name || 'Booster 1'}</span>
                            <svg width="8" height="8" viewBox="0 0 10 6" fill="currentColor" className="shrink-0 opacity-70">
                                <path d="M0 0l5 6 5-6z" />
                            </svg>
                        </div>

                        {/* Booster 1 Hexagon Toggle */}
                        <button
                            type="button"
                            onClick={() => toggleBooster(1)}
                            disabled={!booster1}
                            title={activeBoosterSlots[1] && booster1 ? 'Booster 1 ON' : 'Booster 1 OFF'}
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform active:scale-95 disabled:opacity-30 cursor-pointer"
                        >
                            <img
                                src={activeBoosterSlots[1] && booster1 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                alt="Booster 1"
                                className={`w-7 h-7 object-contain block ${activeBoosterSlots[1] && booster1 ? 'drop-shadow-[0_0_6px_rgba(0,240,255,0.7)]' : 'opacity-40'}`}
                            />
                        </button>

                        {/* Booster 2 Hexagon Toggle */}
                        <button
                            type="button"
                            onClick={() => toggleBooster(2)}
                            title={activeBoosterSlots[2] && booster2 ? 'Booster 2 ON' : 'Booster 2 OFF'}
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer"
                        >
                            <img
                                src={activeBoosterSlots[2] && booster2 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                alt="Booster 2"
                                className={`w-7 h-7 object-contain block ${activeBoosterSlots[2] && booster2 ? 'drop-shadow-[0_0_6px_rgba(0,240,255,0.7)]' : 'opacity-40'}`}
                            />
                        </button>

                        {/* Booster 2 Selector Button */}
                        <button
                            type="button"
                            onClick={() => setIsBoosterModalOpen(true)}
                            title="Select Craft Booster (Slot 2)"
                            className={`flex h-9 flex-1 min-w-0 items-center justify-between gap-1 rounded-lg border px-2 text-[11px] font-black transition-all cursor-pointer ${
                                activeBoosterSlots[2] && booster2
                                    ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff]'
                                    : booster2
                                        ? 'border-white/10 bg-[#161a22] text-white/60'
                                        : 'border-white/10 bg-[#161a22] text-zinc-400'
                            }`}
                        >
                            <span className="truncate">{booster2 ? booster2.name : 'Booster 2'}</span>
                            <svg width="8" height="8" viewBox="0 0 10 6" fill="currentColor" className="shrink-0 opacity-70">
                                <path d="M0 0l5 6 5-6z" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* 2. Balanced 2-Column Stats + Player Model Grid */}
                <div className="bg-[#0e111a] border border-white/10 rounded-xl p-2.5 shadow-xl">
                    <div className="grid grid-cols-2 gap-x-2.5 gap-y-2 items-start">
                        {/* Left Column: Attacking + Defending */}
                        <div className="flex flex-col gap-3 min-w-0">
                            {renderStatGroup(STAT_GROUPS.attacking, true)}
                            {renderStatGroup(STAT_GROUPS.defending, true)}
                        </div>

                        {/* Right Column: Athleticism + Player Model */}
                        <div className="flex flex-col gap-3 min-w-0">
                            {renderStatGroup(STAT_GROUPS.athleticism, true)}
                            {renderPlayerModelSection(true)}
                        </div>
                    </div>
                </div>

                {/* 3. Bottom 2-Column Row: Physics (Left) + Level Cap/Points & Mini Card (Right) */}
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                    <div className="min-w-0">
                        {renderPhysicsSection(true)}
                    </div>
                    <div className="flex flex-col gap-2 min-w-0">
                        {renderLevelCapAndPoints(true)}
                        {renderMiniCardHud(true)}
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════
                DESKTOP & TABLET LAYOUT (md: 768px+ — Unchanged PC experience)
               ══════════════════════════════════════════════════════════════════ */}
            <div className="hidden md:flex md:flex-col md:gap-5">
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
                        {renderModeToggleButtons(false)}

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

                    {/* Center / Right: Level Cap, Points Counter & Mini Card */}
                    <div className="flex items-center gap-4">
                        {renderLevelCapAndPoints(false)}
                        {renderMiniCardHud(false)}
                    </div>
                </div>

                {/* ─── 2. MAIN WORKSPACE (Left: Steppers & Manager, Right: 3 Attribute Columns) ─── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* ── LEFT COLUMN (Steppers & Manager) ── */}
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        {/* Steppers Box (Hidden completely for POTW cards) */}
                        {!isPotw && (
                            <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-col gap-3 shadow-xl">
                                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                        Player Progression
                                    </span>
                                    {availablePoints === 0 && (
                                        <button
                                            type="button"
                                            onClick={handleOpenLevelCapModal}
                                            className="text-[9px] px-2 py-0.5 rounded-full bg-ef-accent/15 hover:bg-ef-accent/25 text-ef-accent border border-ef-accent/30 font-bold uppercase cursor-pointer transition-all"
                                        >
                                            Set Level Cap
                                        </button>
                                    )}
                                </div>
                                {renderStepperBody()}
                            </div>
                        )}

                        {/* Manager & Booster Controls */}
                        <div className="bg-[#121318] border border-white/10 rounded-2xl p-4 flex flex-col gap-3.5 shadow-xl">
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

                            {renderManagerCard()}
                            {renderProficiencySlider(false)}

                            {/* Booster Slots */}
                            {hasBoosters && (
                                <div className="flex flex-col gap-2.5 pt-3 border-t border-white/10">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-black uppercase tracking-wider text-white/60">
                                            Player Boosters
                                        </span>
                                        <span className="text-[10px] text-ef-accent font-mono font-bold">
                                            Slot 1 & 2
                                        </span>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        {/* SLOT 1 */}
                                        <div className="flex items-center gap-2">
                                            <div
                                                className={`flex h-10 w-full flex-1 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-black select-none transition-all ${
                                                    activeBoosterSlots[1] && booster1
                                                        ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.18)]'
                                                        : 'border-white/10 bg-[#161a22] text-white/40'
                                                }`}
                                            >
                                                <span className="truncate">{booster1?.name || 'Booster 1'}</span>
                                                <svg width="10" height="10" viewBox="0 0 10 6" fill="currentColor" className={`shrink-0 ${activeBoosterSlots[1] && booster1 ? 'text-[#00f0ff]' : 'text-zinc-500'}`}>
                                                    <path d="M0 0l5 6 5-6z" />
                                                </svg>
                                            </div>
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
                                                    className={`w-9 h-9 object-contain block transition-all ${activeBoosterSlots[1] && booster1 ? 'drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]' : 'opacity-35 hover:opacity-70'}`}
                                                />
                                            </button>
                                        </div>

                                        {/* SLOT 2 */}
                                        <div className="flex items-center gap-2">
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
                                                <span className="truncate">{booster2 ? booster2.name : 'Booster 2'}</span>
                                                <svg width="10" height="10" viewBox="0 0 10 6" fill="currentColor" className={`shrink-0 transition-transform ${isBoosterModalOpen ? 'rotate-180' : ''} ${activeBoosterSlots[2] && booster2 ? 'text-[#00f0ff]' : 'text-zinc-500'}`}>
                                                    <path d="M0 0l5 6 5-6z" />
                                                </svg>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggleBooster(2)}
                                                title={activeBoosterSlots[2] && booster2 ? 'Booster 2 ON — click to disable' : 'Booster 2 OFF — click to enable'}
                                                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                                            >
                                                <img
                                                    src={activeBoosterSlots[2] && booster2 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                                    alt="Booster 2"
                                                    className={`w-9 h-9 object-contain block transition-all ${activeBoosterSlots[2] && booster2 ? 'drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]' : 'opacity-35 hover:opacity-70'}`}
                                                />
                                            </button>
                                        </div>
                                    </div>

                                    {((activeBoosterSlots[1] && booster1?.stats) || (activeBoosterSlots[2] && booster2?.stats)) && (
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

                    {/* ── RIGHT COLUMNS: 3 ATTRIBUTE GROUPS ── */}
                    <div className="lg:col-span-8 flex flex-col gap-4">
                        <div className="bg-[#0e111a] border border-white/10 rounded-2xl p-4 shadow-xl">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                {renderStatGroup(STAT_GROUPS.attacking, false)}
                                {renderStatGroup(STAT_GROUPS.defending, false)}
                                {renderStatGroup(STAT_GROUPS.athleticism, false)}
                            </div>
                        </div>

                        {/* ── BOTTOM PANELS: Player Model & Physics ── */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {renderPlayerModelSection(false)}
                            {renderPhysicsSection(false)}
                        </div>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════
                MOBILE FIXED BOTTOM BAR & POPUPS (Portal to body for clean fixed positioning)
               ══════════════════════════════════════════════════════════════════ */}
            {isActive && typeof document !== 'undefined' && createPortal(
                <div className="md:hidden">
                    {/* Backdrop & Active Popup */}
                    {activeMobilePopup && (
                        <>
                            <div
                                onClick={() => setActiveMobilePopup(null)}
                                className="fixed inset-0 z-[325] bg-black/50 backdrop-blur-[2px]"
                            />
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="fixed bottom-[66px] left-2 right-2 z-[330] mx-auto max-w-md bg-[#12141c] border border-white/15 rounded-2xl shadow-2xl p-3.5 text-white font-inter animate-in fade-in slide-in-from-bottom-2 duration-150"
                            >
                                {activeMobilePopup === 'manager' && (
                                    <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
                                        {renderManagerCard()}
                                    </div>
                                )}

                                {activeMobilePopup === 'proficiency' && (
                                    <div className="py-1">
                                        {renderProficiencySlider(true)}
                                    </div>
                                )}

                                {activeMobilePopup === 'mode' && (
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1">
                                            {renderModeToggleButtons(true)}
                                        </div>
                                        {availablePoints > 0 && (
                                            <button
                                                type="button"
                                                onClick={handleSmartAuto}
                                                className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 border border-cyan-500/30 text-[11px] font-black tracking-wider uppercase transition-all shrink-0"
                                            >
                                                SMART
                                            </button>
                                        )}
                                    </div>
                                )}

                                {activeMobilePopup === 'steppers' && !isPotw && (
                                    <div className="flex flex-col gap-2.5">
                                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                            <span className="text-[11px] font-black uppercase tracking-wider text-white/70">
                                                Player Progression
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-mono font-black text-ef-accent">
                                                    {availablePoints - usedPoints} / {availablePoints} pts
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveMobilePopup(null)}
                                                    className="w-6 h-6 rounded-lg bg-white/5 text-white/50 hover:text-white flex items-center justify-center text-xs"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        </div>
                                        <div className="max-h-[55vh] overflow-y-auto pr-0.5 custom-scrollbar">
                                            {renderStepperBody()}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {/* Fixed Bottom Action Bar */}
                    <div className="fixed bottom-0 inset-x-0 z-[320] bg-[#0e1016]/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 shadow-[0_-10px_30px_rgba(0,0,0,0.85)]">
                        <div className="flex items-center justify-between gap-1.5 max-w-md mx-auto">
                            {/* 1. Manager Avatar Button */}
                            <button
                                type="button"
                                onClick={() => setActiveMobilePopup(prev => prev === 'manager' ? null : 'manager')}
                                title="Manager & Playstyle Proficiency"
                                className={`w-10 h-10 rounded-xl overflow-hidden border-2 shrink-0 flex items-center justify-center bg-[#1b1e2a] transition-all cursor-pointer ${
                                    activeMobilePopup === 'manager' ? 'border-cyan-400 scale-105 shadow-[0_0_12px_rgba(34,211,238,0.4)]' : 'border-white/20'
                                }`}
                            >
                                {selectedManager?.image ? (
                                    <img src={selectedManager.image} alt={selectedManager.name} className="w-full h-full object-cover object-top" />
                                ) : (
                                    <span className="text-base">👔</span>
                                )}
                            </button>

                            {/* 2. Proficiency Ring Button */}
                            <button
                                type="button"
                                onClick={() => setActiveMobilePopup(prev => prev === 'proficiency' ? null : 'proficiency')}
                                title="Adjust Manager Proficiency Level"
                                className={`w-10 h-10 rounded-full border-2 shrink-0 flex items-center justify-center font-mono font-black text-sm transition-all cursor-pointer ${
                                    activeMobilePopup === 'proficiency'
                                        ? 'border-ef-accent bg-ef-accent/20 text-ef-accent scale-105'
                                        : 'border-ef-accent/70 bg-[#12161c] text-white'
                                }`}
                            >
                                {managerProficiency}
                            </button>

                            {/* 3. Position Dropdown */}
                            <div className="relative flex-1 min-w-0">
                                <select
                                    value={selectedPosIndex}
                                    onChange={(e) => setSelectedPosIndex(Number(e.target.value))}
                                    className="w-full h-10 bg-[#181a22] border border-white/15 text-white font-black text-xs rounded-xl pl-2.5 pr-6 cursor-pointer appearance-none focus:outline-none focus:border-ef-accent truncate"
                                >
                                    {POSITION_LIST.map((pos, idx) => (
                                        <option key={pos} value={idx} className="bg-[#15161c]">
                                            {pos} {idx === defaultPosIndex ? '(Primary)' : ''}
                                        </option>
                                    ))}
                                </select>
                                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-white/50">▼</span>
                            </div>

                            {/* 4. Mode Button (BASE / MAX / BOOSTED) */}
                            <button
                                type="button"
                                onClick={() => setActiveMobilePopup(prev => prev === 'mode' ? null : 'mode')}
                                title="Switch Base / Max / Boosted / Smart"
                                className={`h-10 px-2.5 rounded-xl font-black text-[10px] tracking-wider uppercase shrink-0 transition-all cursor-pointer ${mobileModeBadgeClass} ${
                                    activeMobilePopup === 'mode' ? 'ring-2 ring-white/50' : ''
                                }`}
                            >
                                {mode.toUpperCase()}
                            </button>

                            {/* 5. Reset Button */}
                            {availablePoints > 0 && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    title="Reset Progression Points"
                                    className="w-9 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer"
                                >
                                    <RotateCcw size={14} />
                                </button>
                            )}

                            {/* 6. Steppers Pencil Button (Hidden for POTW cards) */}
                            {!isPotw && (
                                <button
                                    type="button"
                                    onClick={() => setActiveMobilePopup(prev => prev === 'steppers' ? null : 'steppers')}
                                    title="Edit Player Progression Points"
                                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                        activeMobilePopup === 'steppers'
                                            ? 'bg-ef-accent text-ef-dark border-ef-accent'
                                            : 'bg-[#181a22] border-white/15 text-white hover:bg-white/10'
                                    }`}
                                >
                                    <Pencil size={15} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ─── SELECT BOOSTER POPUP MODAL (eFHUB Style) ─── */}
            <BoosterPickerModal
                isOpen={isBoosterModalOpen}
                onClose={() => setIsBoosterModalOpen(false)}
                defaultBooster2={defaultBooster2}
                selectedSecondBoosterId={selectedSecondBoosterId}
                onSelectBooster={(val) => handleSecondBoosterChange(val)}
            />

            {/* ─── SELECT MANAGER POPUP MODAL (eFHUB Style Grid) ─── */}
            <ManagerPickerModal
                isOpen={isManagerModalOpen}
                onClose={() => setIsManagerModalOpen(false)}
                managersList={managersList}
                selectedManagerId={selectedManagerId}
                onSelectManager={(mgrId) => handleSelectManager(mgrId)}
            />

            {/* ─── SET LEVEL CAP POPUP MODAL ─── */}
            {isLevelCapModalOpen && !isPotw && typeof document !== 'undefined' && createPortal(
                <div
                    onClick={() => setIsLevelCapModalOpen(false)}
                    className="fixed inset-0 z-[350] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-sm bg-[#141620] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#161824]">
                            <div>
                                <h3 className="text-sm font-black text-white tracking-wide uppercase">Set Level Cap</h3>
                                <p className="text-[10px] text-white/40 mt-0.5 truncate max-w-[230px]">
                                    {player?.name || 'Player Card'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsLevelCapModalOpen(false)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveLevelCap} className="p-5 space-y-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-white/45 mb-2">
                                    Max Level (1 – 99)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max="99"
                                    value={levelCapInput}
                                    onChange={(e) => setLevelCapInput(e.target.value)}
                                    autoFocus
                                    className="w-full bg-[#1b1e2a] border border-white/15 focus:border-ef-accent rounded-xl px-4 py-3 text-lg font-mono font-black text-white outline-none transition-colors"
                                />
                                <div className="flex items-center justify-between mt-2 text-[11px] font-mono">
                                    <span className="text-white/40">Progression Points:</span>
                                    <span className="text-ef-accent font-black">
                                        {Math.max(0, ((Math.min(99, Math.max(1, parseInt(levelCapInput, 10) || 1))) - 1) * 2)} pts
                                    </span>
                                </div>
                            </div>

                            {/* Quick Presets */}
                            <div>
                                <span className="block text-[9px] font-bold uppercase tracking-wider text-white/35 mb-1.5">
                                    Common Level Caps
                                </span>
                                <div className="grid grid-cols-5 gap-1.5">
                                    {[25, 30, 31, 35, 40].map(preset => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setLevelCapInput(String(preset))}
                                            className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                                                Number(levelCapInput) === preset
                                                    ? 'bg-ef-accent text-black border-ef-accent font-black'
                                                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                                            }`}
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                                <button
                                    type="button"
                                    onClick={() => setIsLevelCapModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-white/70 hover:text-white transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingLevelCap}
                                    className="px-5 py-2 rounded-xl bg-ef-accent text-ef-dark font-black text-xs uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                                >
                                    {savingLevelCap ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
