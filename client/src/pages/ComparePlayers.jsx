import { useState, useMemo, useEffect } from 'react';
import {
    Search, X, GitCompare, Shield, Activity, Zap, Star, Plus, User, Info,
    ChevronDown, ChevronUp, Sliders, Flame, Crosshair, Gauge, Ruler, Cpu
} from 'lucide-react';
import { getOffensivePlaystyle, getDefensivePlaystyle, dedupeSkills, getPlayerCardType } from '../constants';
import { DualPlaystyles } from '../components/DualPlaystyles';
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
import ManagerPickerModal from '../components/ManagerPickerModal';
import BoosterPickerModal from '../components/BoosterPickerModal';

const DOUBLE_BOOSTER_ELIGIBLE_TYPES = new Set(['Epic', 'Show Time', 'Big Time']);

const resolveDefaultSlotConfig = (player) => {
    if (!player) return null;
    const posIndex = typeof player.position === 'number'
        ? player.position
        : (POSITION_MAP[player.position] !== undefined ? POSITION_MAP[player.position] : 12);

    const isPotw = isPotwCard(player);
    const maxLevel = isPotw ? 1 : Math.max(1, Number(player.maxLevel) || 1);
    const availablePoints = (maxLevel - 1) * 2;
    const catDefs = player.categories || DEFAULT_CATEGORIES;
    const catKeys = getSortedCategoryKeys(catDefs, posIndex);

    let allocations = {};
    if (player.progressionAllocations && Object.keys(player.progressionAllocations).length > 0) {
        allocations = { ...player.progressionAllocations };
    } else if (availablePoints > 0 && player.baseStats) {
        allocations = optimizeAllocations(player, availablePoints, posIndex);
    } else {
        catKeys.forEach(k => { allocations[k] = 0; });
    }

    const booster1 = player.boosters?.find(b => b.slot === 1) || player.boosters?.[0] || null;
    const defaultBooster2 = player.boosters?.find(b => b.slot === 2) || (player.boosters && player.boosters.length > 1 ? player.boosters[1] : null);

    return {
        playerId: player._id,
        posIndex,
        allocations,
        activeBoosterSlots: {
            1: Boolean(booster1),
            2: Boolean(defaultBooster2)
        },
        selectedSecondBoosterId: defaultBooster2 ? 'default' : null,
        progressionOpen: false
    };
};

const ComparePlayers = ({ players, onPlayerClick, settings, initialSelectedIds, onIdsChange, userId }) => {
    const [selectedIds, setSelectedIds] = useState(initialSelectedIds || [null, null]);
    const [searchTerms, setSearchTerms] = useState(Array((initialSelectedIds || [null, null]).length).fill(''));

    // Global comparison stat mode ('base' | 'max' | 'boosted') & Manager state
    const [mode, setMode] = useState('boosted');
    const [managersList, setManagersList] = useState(() => getManagers());
    const [selectedManagerId, setSelectedManagerId] = useState(() => getActiveManagerId());
    const [selectedPlaystyle, setSelectedPlaystyle] = useState('');
    const [managerProficiency, setManagerProficiency] = useState(88);
    const [isManagerModalOpen, setIsManagerModalOpen] = useState(false);

    // Per-slot progression, position & booster state
    const [slotConfigs, setSlotConfigs] = useState({});
    const [boosterModalSlotIdx, setBoosterModalSlotIdx] = useState(null);

    // Section filter & collapsibility
    const [activeCategoryFilter, setActiveCategoryFilter] = useState('all'); // 'all' | 'stats' | 'physics' | 'profile'
    const [collapsedSections, setCollapsedSections] = useState({});

    const selectedManager = useMemo(
        () => managersList.find(m => m.id === selectedManagerId) || null,
        [managersList, selectedManagerId]
    );

    const applyManagerChoice = (mgrId, list = managersList) => {
        setSelectedManagerId(mgrId || '');
        if (!mgrId) {
            setSelectedPlaystyle('');
            setManagerProficiency(70);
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
                if (bestRating > 70 && mode !== 'boosted') {
                    setMode('boosted');
                }
            }
        }
    };

    useEffect(() => {
        let isMounted = true;
        const initManagers = async () => {
            let activeId = getActiveManagerId();
            let list = getManagers();

            if (userId) {
                try {
                    const [cloudList, cloudActiveId] = await Promise.all([
                        fetchManagers(userId),
                        fetchActiveManagerId(userId)
                    ]);
                    if (isMounted) {
                        if (cloudList) {
                            list = cloudList;
                            setManagersList(cloudList);
                        }
                        if (cloudActiveId !== undefined) activeId = cloudActiveId || activeId;
                    }
                } catch (e) {
                    console.error('ComparePlayers: Error loading managers:', e);
                }
            }

            if (isMounted) {
                if (activeId) {
                    applyManagerChoice(activeId, list);
                } else {
                    setManagerProficiency(70);
                    setMode('max');
                }
            }
        };

        initManagers();

        const handleManagersUpdated = () => {
            const list = getManagers();
            setManagersList(list);
            const activeId = getActiveManagerId();
            if (activeId) applyManagerChoice(activeId, list);
        };

        window.addEventListener('ef-managers-updated', handleManagersUpdated);
        window.addEventListener('ef-active-manager-updated', handleManagersUpdated);
        return () => {
            isMounted = false;
            window.removeEventListener('ef-managers-updated', handleManagersUpdated);
            window.removeEventListener('ef-active-manager-updated', handleManagersUpdated);
        };
    }, [userId]);

    const handleSelectPlaystyle = (styleName) => {
        setSelectedPlaystyle(styleName);
        if (selectedManager?.playstyles?.[styleName] !== undefined) {
            const rating = Number(selectedManager.playstyles[styleName]);
            setManagerProficiency(rating);
            if (rating > 70 && mode !== 'boosted') {
                setMode('boosted');
            } else if (rating <= 70 && mode === 'boosted') {
                setMode('max');
            }
        }
    };

    // Sync local state if initialSelectedIds changes from outside
    useEffect(() => {
        if (initialSelectedIds) {
            setSelectedIds(initialSelectedIds);
            if (searchTerms.length !== initialSelectedIds.length) {
                setSearchTerms(Array(initialSelectedIds.length).fill(''));
            }
        }
    }, [initialSelectedIds]);

    const selectedPlayers = useMemo(() => {
        return selectedIds.map(id => id ? players.find(p => p._id === id) || null : null);
    }, [selectedIds, players]);

    // Initialize/reset slot config whenever a slot's selected player changes
    useEffect(() => {
        setSlotConfigs(prev => {
            const next = { ...prev };
            let changed = false;
            selectedPlayers.forEach((player, idx) => {
                if (!player) {
                    if (next[idx]) {
                        delete next[idx];
                        changed = true;
                    }
                    return;
                }
                if (!next[idx] || next[idx].playerId !== player._id) {
                    next[idx] = resolveDefaultSlotConfig(player);
                    changed = true;
                }
            });
            Object.keys(next).forEach(k => {
                if (Number(k) >= selectedPlayers.length) {
                    delete next[k];
                    changed = true;
                }
            });
            return changed ? next : prev;
        });
    }, [selectedPlayers]);

    const updateSlotConfig = (idx, updater) => {
        setSlotConfigs(prev => {
            const current = prev[idx] || resolveDefaultSlotConfig(selectedPlayers[idx]);
            if (!current) return prev;
            const updated = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
            return { ...prev, [idx]: updated };
        });
    };

    const notifyChange = (newIds) => {
        if (onIdsChange) onIdsChange(newIds);
    };

    const addSlot = () => {
        if (selectedIds.length < 4) {
            const next = [...selectedIds, null];
            setSelectedIds(next);
            setSearchTerms([...searchTerms, '']);
            notifyChange(next);
        }
    };

    const resetComparison = () => {
        const next = [null, null];
        setSelectedIds(next);
        setSearchTerms(['', '']);
        setSlotConfigs({});
        notifyChange(next);
    };

    const removeSlot = (index) => {
        let next;
        if (selectedIds.length > 2) {
            next = [...selectedIds];
            const newTerms = [...searchTerms];
            next.splice(index, 1);
            newTerms.splice(index, 1);
            setSelectedIds(next);
            setSearchTerms(newTerms);
            setSlotConfigs(prev => {
                const reindexed = {};
                Object.keys(prev).forEach(k => {
                    const ki = Number(k);
                    if (ki < index) reindexed[ki] = prev[ki];
                    else if (ki > index) reindexed[ki - 1] = prev[ki];
                });
                return reindexed;
            });
        } else {
            next = [...selectedIds];
            next[index] = null;
            setSelectedIds(next);
        }
        notifyChange(next);
    };

    const setPlayerId = (index, id) => {
        const next = [...selectedIds];
        next[index] = id;
        setSelectedIds(next);
        const newTerms = [...searchTerms];
        newTerms[index] = '';
        setSearchTerms(newTerms);
        notifyChange(next);
    };

    const setSearchTerm = (index, term) => {
        const newTerms = [...searchTerms];
        newTerms[index] = term;
        setSearchTerms(newTerms);
    };

    const filteredPlayers = useMemo(() => {
        return searchTerms.map(term => {
            if (!term) return [];
            const searchLower = term.toLowerCase();
            return players.filter(p =>
                (p.name || '').toLowerCase().includes(searchLower) ||
                (p.position || '').toLowerCase().includes(searchLower) ||
                (p.playstyle || '').toLowerCase().includes(searchLower) ||
                (p.club || '').toLowerCase().includes(searchLower)
            );
        });
    }, [players, searchTerms]);

    // Compute live progression stats, boosters, physique & derived physics for each slot
    const slotComputed = useMemo(() => {
        return selectedPlayers.map((player, idx) => {
            if (!player) return null;
            const cfg = slotConfigs[idx] || resolveDefaultSlotConfig(player);
            const booster1 = player.boosters?.find(b => b.slot === 1) || player.boosters?.[0] || null;
            const defaultBooster2 = player.boosters?.find(b => b.slot === 2) || (player.boosters && player.boosters.length > 1 ? player.boosters[1] : null);

            let booster2 = null;
            if (cfg.selectedSecondBoosterId === 'default' && defaultBooster2) {
                booster2 = { slot: 2, ...defaultBooster2 };
            } else if (cfg.selectedSecondBoosterId && cfg.selectedSecondBoosterId !== 'none') {
                const custom = SECOND_BOOSTERS.find(b => String(b.id) === String(cfg.selectedSecondBoosterId));
                if (custom) {
                    booster2 = { slot: 2, id: custom.id, name: custom.name, stats: custom.stats };
                }
            }

            const progState = computePlayerProgressionState(player, {
                mode,
                allocations: cfg.allocations,
                posIndex: cfg.posIndex,
                managerProficiency: mode === 'boosted' ? managerProficiency : 70,
                managerBoosters: mode === 'boosted' ? (selectedManager?.boosters || []) : [],
                activeBoosterSlots: cfg.activeBoosterSlots,
                booster1,
                booster2
            });

            const cardType = getPlayerCardType(player);
            const isPotw = isPotwCard(player);
            const maxLevel = isPotw ? 1 : Math.max(1, Number(player.maxLevel) || 1);
            const availablePoints = (maxLevel - 1) * 2;
            const catDefs = player.categories || DEFAULT_CATEGORIES;
            const catKeys = getSortedCategoryKeys(catDefs, cfg.posIndex);
            const usedPoints = catKeys.reduce((tot, k) => tot + allocationCost(cfg.allocations?.[k] || 0), 0);

            const hasBooster1 = Boolean(booster1);
            const canHaveSlot2 = Boolean(defaultBooster2) || DOUBLE_BOOSTER_ELIGIBLE_TYPES.has(cardType) || Boolean(cfg.selectedSecondBoosterId);
            const hasAnyBoosterUI = hasBooster1 || (player.boosters && player.boosters.length > 0);

            return {
                cfg,
                booster1,
                defaultBooster2,
                booster2,
                hasBooster1,
                canHaveSlot2,
                hasAnyBoosterUI,
                maxLevel,
                availablePoints,
                usedPoints,
                catDefs,
                catKeys,
                stats: progState.stats,
                rawOverall: progState.rawOverall,
                overall: progState.overall,
                hasBaseStats: progState.hasBaseStats,
                physique: extractPlayerPhysique(player),
                derivedPhysics: extractPlayerDerivedPhysics(player)
            };
        });
    }, [selectedPlayers, slotConfigs, mode, managerProficiency, selectedManager]);

    const normalizePlayer = (p, computed) => {
        if (!p) return null;
        const cleanStat = (val) => (val === undefined || val === null || val === '') ? '-' : val;

        const matches = parseInt(p.matches) || 0;
        const goals = parseInt(p.goals) || 0;
        const assists = parseInt(p.assists) || 0;

        const goalsPerGame = matches > 0 ? (goals / matches).toFixed(2) : '0.00';
        const assistsPerGame = matches > 0 ? (assists / matches).toFixed(2) : '0.00';
        const gaPerGame = matches > 0 ? ((goals + assists) / matches).toFixed(2) : '0.00';

        const physique = computed?.physique || {};
        const physics = computed?.derivedPhysics || {};

        return {
            ...p,
            matches,
            goals,
            assists,
            goalsPerGame,
            assistsPerGame,
            gaPerGame,
            rating: p.rating || p.Rating || 0,
            liveOverall: computed?.overall || p.rating || p.Rating || 0,
            liveStats: computed?.stats || null,
            offensivePlaystyle: getOffensivePlaystyle(p),
            defensivePlaystyle: getDefensivePlaystyle(p),
            playstyle: p.playstyle || p.Playstyle || 'None',
            age: p.age || p.Age || '??',
            height: p.height || p.Height || '???',
            weight: p.weight || p.Weight || '??',
            strongFoot: p.strongFoot || p.Foot || p.foot || 'Right',
            secondaryPosition: Array.isArray(p.secondaryPosition)
                ? p.secondaryPosition
                : (p.secondaryPosition || p.secondary_positions || '').split(/[, ]+/).map(s => s.trim()).filter(Boolean),
            additionalPositions: Array.isArray(p.additionalPositions)
                ? p.additionalPositions
                : (p.additionalPositions || p.additional_positions || '').split(/[, ]+/).map(s => s.trim()).filter(Boolean),
            weakFootUsage: cleanStat(p['Weak Foot Usage'] ?? p.weakFootUsage ?? p.WFUsage),
            weakFootAccuracy: cleanStat(p['Weak Foot Accuracy'] ?? p.weakFootAccuracy ?? p.WFAccuracy),
            form: cleanStat(p['Form'] ?? p.conditioning ?? p['Player Form'] ?? p.Condition),
            injuryResistance: cleanStat(p['Injury Resistance'] ?? p.injuryResistance ?? p.InjuryRes),
            skills: dedupeSkills(Array.isArray(p.skills || p.Skills) ? (p.skills || p.Skills) : []),
            additionalSkills: dedupeSkills(Array.isArray(p.additionalSkills || p.AdditionalSkills)
                ? (p.additionalSkills || p.AdditionalSkills).filter(Boolean)
                : []),
            // Player Model (Physique)
            pm_armLength: physique.armLength ?? '-',
            pm_shoulderWidth: physique.shoulderWidth ?? '-',
            pm_neckLength: physique.neckLength ?? '-',
            pm_chestMeasurement: physique.chestMeasurement ?? '-',
            pm_neckSize: physique.neckSize ?? '-',
            pm_shoulderHeight: physique.shoulderHeight ?? '-',
            pm_legLength: physique.legLength ?? '-',
            pm_thighSize: physique.thighSize ?? '-',
            pm_waistSize: physique.waistSize ?? '-',
            pm_armSize: physique.armSize ?? '-',
            pm_calfSize: physique.calfSize ?? '-',
            // Derived Physics
            dp_legCoverageRadius: physics.legCoverageRadius !== undefined ? Number(physics.legCoverageRadius).toFixed(1) : '-',
            dp_armCoverageRadius: physics.armCoverageRadius !== undefined ? Number(physics.armCoverageRadius).toFixed(1) : '-',
            dp_jumpingHeight: physics.jumpingHeight !== undefined ? Number(physics.jumpingHeight).toFixed(1) : '-',
            dp_torsoCollision: physics.torsoCollision !== undefined ? Number(physics.torsoCollision).toFixed(1) : '-',
            dp_legLengthHeight: physics.legLengthHeight !== undefined ? Number(physics.legLengthHeight).toFixed(1) : '-'
        };
    };

    const nPlayers = useMemo(
        () => selectedPlayers.map((p, idx) => normalizePlayer(p, slotComputed[idx])),
        [selectedPlayers, slotComputed]
    );
    const activeNPlayers = useMemo(() => nPlayers.filter(Boolean), [nPlayers]);

    const hasGKSelected = useMemo(
        () => activeNPlayers.some(p => (p.position || '').toUpperCase() === 'GK'),
        [activeNPlayers]
    );

    const getSkillAnalysis = useMemo(() => {
        if (activeNPlayers.length < 2) return null;
        const skillSets = activeNPlayers.map(p => new Set([...(p.skills || []), ...(p.additionalSkills || [])]));

        const common = [...skillSets[0]].filter(skill =>
            skillSets.every(set => set.has(skill))
        );

        const unique = activeNPlayers.map((p, i) => {
            const othersSkills = new Set();
            skillSets.forEach((set, j) => {
                if (i !== j) set.forEach(s => othersSkills.add(s));
            });
            return {
                name: p.name,
                skills: [...skillSets[i]].filter(skill => !othersSkills.has(skill))
            };
        });

        return { common, unique };
    }, [activeNPlayers]);

    const toggleSection = (key) => {
        setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSlotIncrement = (idx, catKey) => {
        const comp = slotComputed[idx];
        if (!comp) return;
        const curVal = comp.cfg.allocations?.[catKey] || 0;
        const cost = nextAllocationCost(curVal);
        if (comp.usedPoints + cost > comp.availablePoints) return;
        if (mode === 'base') setMode('max');
        updateSlotConfig(idx, prev => ({
            ...prev,
            allocations: { ...prev.allocations, [catKey]: curVal + 1 }
        }));
    };

    const handleSlotDecrement = (idx, catKey) => {
        const comp = slotComputed[idx];
        if (!comp) return;
        const curVal = comp.cfg.allocations?.[catKey] || 0;
        if (curVal <= 0) return;
        if (mode === 'base') setMode('max');
        updateSlotConfig(idx, prev => ({
            ...prev,
            allocations: { ...prev.allocations, [catKey]: Math.max(0, curVal - 1) }
        }));
    };

    const handleSlotAuto = (idx) => {
        const player = selectedPlayers[idx];
        const comp = slotComputed[idx];
        if (!player || !comp || comp.availablePoints <= 0 || !player.baseStats) return;
        if (mode === 'base') setMode('max');
        const optimal = optimizeAllocations(player, comp.availablePoints, comp.cfg.posIndex);
        updateSlotConfig(idx, prev => ({ ...prev, allocations: optimal }));
    };

    const handleSlotReset = (idx) => {
        const comp = slotComputed[idx];
        if (!comp) return;
        const zeroAllocs = {};
        comp.catKeys.forEach(k => { zeroAllocs[k] = 0; });
        updateSlotConfig(idx, prev => ({ ...prev, allocations: zeroAllocs }));
    };

    const toggleSlotBooster = (idx, slotNum) => {
        const comp = slotComputed[idx];
        if (!comp) return;
        if (slotNum === 1 && !comp.booster1) return;
        if (slotNum === 2 && !comp.booster2) {
            setBoosterModalSlotIdx(idx);
            return;
        }
        updateSlotConfig(idx, prev => ({
            ...prev,
            activeBoosterSlots: { ...prev.activeBoosterSlots, [slotNum]: !prev.activeBoosterSlots?.[slotNum] }
        }));
    };

    const ComparisonRow = ({ label, values, suffix = '', isNumeric = true, reverse = false, showWinner = true, tierMode = null }) => {
        const ranks = {
            'Almost Never': 1, 'Rarely': 2, 'Occasionally': 3, 'Regularly': 4, 'Very Often': 5,
            'Low': 1, 'Medium': 2, 'High': 3, 'Very High': 4,
            'Inconsistent': 1, 'Standard': 2, 'Unwavering': 3,
            'E': 1, 'D': 2, 'C': 3, 'B': 4, 'A': 5,
            '4': 4, '3': 3, '2': 2, '1': 1
        };

        const numericValues = values.map(v => {
            if (v === null || v === undefined || v === '-') return -Infinity;
            if (isNumeric) return parseFloat(v) || 0;
            return ranks[v] || (isNaN(parseFloat(v)) ? (v === 'None' ? -1 : 0) : parseFloat(v));
        });

        const validNumericValues = numericValues.filter(v => v !== -Infinity);
        const maxVal = validNumericValues.length > 0 ? Math.max(...validNumericValues) : -Infinity;
        const minVal = validNumericValues.length > 0 ? Math.min(...validNumericValues) : -Infinity;

        const isGreater = (val, idx) => {
            if (val === null || val === undefined || val === '-' || !showWinner) return false;
            if (validNumericValues.length < 2) return false;
            if (maxVal === minVal) return false;
            const num = numericValues[idx];
            return reverse ? (num === minVal) : (num === maxVal);
        };

        const isLesser = (val, idx) => {
            if (val === null || val === undefined || val === '-' || !showWinner) return false;
            if (validNumericValues.length < 2) return false;
            if (maxVal === minVal) return false;
            const num = numericValues[idx];
            return reverse ? (num === maxVal) : (num === minVal);
        };

        return (
            <div className="py-2 border-b border-[var(--border-subtle)] group hover:bg-[var(--bg-hover)] transition-all px-4">
                <div className="flex flex-col gap-1.5">
                    <span className="atlas-stat-label !text-[9px] !text-[var(--text-tertiary)] group-hover:!text-[var(--text-secondary)] transition-colors tracking-[0.15em] uppercase font-black">
                        {label}
                    </span>
                    <div className={`grid gap-4 items-center ${selectedIds.length === 2 ? 'grid-cols-2' :
                        selectedIds.length === 3 ? 'grid-cols-3' :
                            'grid-cols-2 lg:grid-cols-4'
                        }`}>
                        {values.map((v, i) => {
                            const hasValue = v !== null && v !== undefined && v !== '-';
                            const tier = hasValue && tierMode === 'attribute'
                                ? getAttributeTier(v)
                                : hasValue && tierMode === 'model'
                                    ? getPlayerModelTier(v)
                                    : null;
                            const winner = isGreater(v, i);
                            const loser = isLesser(v, i);

                            return (
                                <div key={i} className="flex flex-col min-w-0">
                                    {selectedIds.length > 2 && nPlayers[i] && (
                                        <span className="text-[8px] font-black uppercase tracking-[0.1em] text-[var(--text-ghost)] truncate mb-0.5">{nPlayers[i].name}</span>
                                    )}
                                    <div className="flex items-center gap-1.5">
                                        {tier ? (
                                            <div className="flex items-center gap-1.5">
                                                <span className={`min-w-[28px] px-1.5 h-5 rounded-[4px] flex items-center justify-center font-mono font-black text-[11px] text-black shadow-sm ${tier.bgColor} ${winner ? 'ring-1 ring-white/80' : ''}`}>
                                                    {v}
                                                </span>
                                                {winner && (
                                                    <span className="text-[9px] font-black text-emerald-400" title="Highest in comparison">▲</span>
                                                )}
                                            </div>
                                        ) : (
                                            <>
                                                <div className={`font-mono transition-all duration-120 flex items-baseline gap-0.5 ${winner ? 'text-green-400 font-bold' :
                                                    loser ? 'text-red-400 font-bold' :
                                                        'text-[var(--text-primary)]'
                                                    }`}>
                                                    <span className="text-[12px] tabular-nums">{hasValue ? v : '-'}</span>
                                                    {hasValue && suffix && <span className="text-[8px] opacity-40 font-ui font-black uppercase tracking-tighter ml-0.5">{suffix}</span>}
                                                </div>
                                                {winner && <div className="w-1 h-1 rounded-full bg-green-400 animate-pulse" />}
                                                {loser && <div className="w-1 h-1 rounded-full bg-red-400 animate-pulse" />}
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        );
    };

    const activeBoosterModalComp = boosterModalSlotIdx !== null ? slotComputed[boosterModalSlotIdx] : null;

    const comparisonSections = useMemo(() => {
        const defendingStats = hasGKSelected
            ? STAT_GROUPS.defending.stats
            : STAT_GROUPS.defending.stats.filter(s => !s.key.startsWith('gk_'));

        const allSections = [
            {
                id: 'attacking',
                category: 'stats',
                title: 'Attacking Stats',
                icon: <Crosshair size={10} className="text-cyan-400" />,
                rows: STAT_GROUPS.attacking.stats.map(s => ({
                    label: s.label,
                    getValue: p => p?.liveStats?.[s.key] ?? '-',
                    tierMode: 'attribute'
                }))
            },
            {
                id: 'defending',
                category: 'stats',
                title: hasGKSelected ? 'Defending & Goalkeeping' : 'Defending Stats',
                icon: <Shield size={10} className="text-emerald-400" />,
                rows: defendingStats.map(s => ({
                    label: s.label,
                    getValue: p => p?.liveStats?.[s.key] ?? '-',
                    tierMode: 'attribute'
                }))
            },
            {
                id: 'athleticism',
                category: 'stats',
                title: 'Athleticism Stats',
                icon: <Gauge size={10} className="text-amber-400" />,
                rows: STAT_GROUPS.athleticism.stats.map(s => ({
                    label: s.label,
                    getValue: p => p?.liveStats?.[s.key] ?? '-',
                    tierMode: 'attribute'
                }))
            },
            {
                id: 'player_model',
                category: 'physics',
                title: 'Player Model (Physique)',
                icon: <Ruler size={10} className="text-sky-400" />,
                rows: [
                    { label: 'Arm Length', key: 'pm_armLength', tierMode: 'model' },
                    { label: 'Shoulder Width', key: 'pm_shoulderWidth', tierMode: 'model' },
                    { label: 'Neck Length', key: 'pm_neckLength', tierMode: 'model' },
                    { label: 'Chest Measurement', key: 'pm_chestMeasurement', tierMode: 'model' },
                    { label: 'Neck Size', key: 'pm_neckSize', tierMode: 'model' },
                    { label: 'Shoulder Height', key: 'pm_shoulderHeight', tierMode: 'model' },
                    { label: 'Leg Length', key: 'pm_legLength', tierMode: 'model' },
                    { label: 'Thigh Size', key: 'pm_thighSize', tierMode: 'model' },
                    { label: 'Waist Size', key: 'pm_waistSize', tierMode: 'model' },
                    { label: 'Arm Size', key: 'pm_armSize', tierMode: 'model' },
                    { label: 'Calf Size', key: 'pm_calfSize', tierMode: 'model' }
                ]
            },
            {
                id: 'derived_physics',
                category: 'physics',
                title: 'Derived Physics Metrics',
                icon: <Cpu size={10} className="text-purple-400" />,
                rows: [
                    { label: 'Leg Coverage Radius', key: 'dp_legCoverageRadius', suffix: 'CM' },
                    { label: 'Arm Coverage Radius', key: 'dp_armCoverageRadius', suffix: 'CM' },
                    { label: 'Jumping Height', key: 'dp_jumpingHeight', suffix: 'CM' },
                    { label: 'Torso Collision', key: 'dp_torsoCollision' },
                    { label: 'Leg Length Based Height', key: 'dp_legLengthHeight', suffix: 'CM' }
                ]
            },
            {
                id: 'performance',
                category: 'profile',
                title: 'Performance Metrics',
                icon: <Star size={10} />,
                rows: [
                    { label: `Overall Rating (${mode.toUpperCase()})`, key: 'liveOverall' },
                    { label: 'Card Base/Max Rating', key: 'rating' },
                    { label: 'Matches Played', key: 'matches' },
                    { label: 'Goals Scored', key: 'goals' },
                    { label: 'Assists Recorded', key: 'assists' },
                    { label: 'Goals Per Game', key: 'goalsPerGame', suffix: 'AVG' },
                    { label: 'Assists Per Game', key: 'assistsPerGame', suffix: 'AVG' },
                    { label: 'G+A Contribution', key: 'gaPerGame', suffix: 'AVG' }
                ]
            },
            {
                id: 'biographical',
                category: 'profile',
                title: 'Physical & Biographical',
                icon: <Shield size={10} />,
                rows: [
                    { label: 'Height', key: 'height', suffix: 'CM' },
                    { label: 'Weight', key: 'weight', suffix: 'KG', showWinner: false },
                    { label: 'Biological Age', key: 'age', reverse: true },
                    { label: 'Preferred Foot', key: 'strongFoot', isNumeric: false, showWinner: false }
                ]
            },
            {
                id: 'conditioning',
                category: 'profile',
                title: 'Technical & Conditioning',
                icon: <Zap size={10} />,
                rows: [
                    { label: 'Form / Conditioning', key: 'form', isNumeric: false },
                    { label: 'Injury Resistance', key: 'injuryResistance', isNumeric: false },
                    { label: 'Weak Foot Usage', key: 'weakFootUsage', isNumeric: false },
                    { label: 'Weak Foot Accuracy', key: 'weakFootAccuracy', isNumeric: false }
                ]
            },
            {
                id: 'tactical',
                category: 'profile',
                title: 'Tactical Profiling',
                icon: <Activity size={10} />,
                rows: [
                    { label: 'Offensive Playstyle', key: 'offensivePlaystyle', isNumeric: false, showWinner: false },
                    { label: 'Defensive Playstyle', key: 'defensivePlaystyle', isNumeric: false, showWinner: false }
                ]
            }
        ];

        if (activeCategoryFilter === 'all') return allSections;
        return allSections.filter(s => s.category === activeCategoryFilter);
    }, [hasGKSelected, mode, activeCategoryFilter]);

    return (
        <div className="max-w-7xl mx-auto px-4 md:px-8 pt-0 pb-32 atlas-reveal">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 opacity-80">
                        <GitCompare size={12} className="text-[var(--accent-highlight)]" />
                        <p className="atlas-eyebrow !text-[9px]">ANALYTICS ENGINE V3.0</p>
                    </div>
                    <h1 className="atlas-display !text-4xl md:!text-5xl !tracking-tighter">Compare <span className="text-[var(--text-tertiary)]">Players</span></h1>
                </div>

                <div className="flex items-center gap-2 bg-[var(--bg-raised)] p-1.5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] self-start md:self-auto">
                    <button
                        onClick={resetComparison}
                        className="atlas-btn atlas-btn-ghost !h-9 !px-4 hover:!text-[var(--status-error)]"
                    >
                        <X size={14} strokeWidth={1.5} />
                        <span className="text-[10px] font-black tracking-widest">RESET</span>
                    </button>
                    <div className="w-px h-4 bg-[var(--border-subtle)] mx-1"></div>
                    <button
                        onClick={addSlot}
                        disabled={selectedIds.length >= 4}
                        className="atlas-btn atlas-btn-primary !h-9 !px-6 disabled:opacity-20 shadow-lg shadow-white/5"
                    >
                        <Plus size={14} strokeWidth={1.5} />
                        <span className="text-[10px] font-black tracking-widest">ADD NODE</span>
                    </button>
                </div>
            </div>

            {/* Global Controls Bar: Stat Mode (BASE/MAX/BOOSTED) + Manager Selection */}
            <div className="bg-[#10131c] border border-white/10 rounded-2xl p-3.5 md:p-4 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
                {/* Left: Mode Toggle & Section Filter */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center bg-[#181920] p-1 rounded-xl border border-white/10">
                        {[
                            { id: 'base', label: 'BASE', activeCls: 'bg-white/20 text-white shadow' },
                            { id: 'max', label: 'MAX', activeCls: 'bg-[#b6e22f] text-black shadow-lg font-black' },
                            { id: 'boosted', label: 'BOOSTED', activeCls: 'bg-gradient-to-r from-ef-accent to-emerald-400 text-black shadow-lg font-black' }
                        ].map(m => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                    setMode(m.id);
                                    if (m.id === 'boosted' && managerProficiency <= 70) {
                                        if (selectedManager?.playstyles) {
                                            const best = Math.max(88, ...Object.values(selectedManager.playstyles).map(Number));
                                            setManagerProficiency(best);
                                        } else {
                                            setManagerProficiency(88);
                                        }
                                    }
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                    mode === m.id ? m.activeCls : 'text-white/40 hover:text-white'
                                }`}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>

                    <span className="text-[10px] font-mono text-white/40 hidden sm:inline">
                        {mode === 'base'
                            ? 'Lv.1 Base Stats'
                            : mode === 'max'
                                ? 'Max Trained (No Manager)'
                                : `Manager (${managerProficiency}) + Boosters`}
                    </span>
                </div>

                {/* Right: Active Manager Selector */}
                <div className="flex flex-wrap items-center gap-3">
                    <div
                        onClick={() => setIsManagerModalOpen(true)}
                        title="Click to select manager"
                        className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-400/50 transition-all cursor-pointer group"
                    >
                        <div className="w-9 h-9 rounded-lg bg-[#1c2030] border border-cyan-400/40 overflow-hidden flex items-center justify-center shrink-0">
                            {selectedManager?.image ? (
                                <img src={selectedManager.image} alt={selectedManager.name} className="w-full h-full object-cover object-top" />
                            ) : (
                                <span className="text-base">👔</span>
                            )}
                        </div>
                        <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-white group-hover:text-cyan-400 transition-colors truncate max-w-[140px]">
                                    {selectedManager ? selectedManager.name : 'No Manager'}
                                </span>
                                <span className="text-[9px] text-white/40 group-hover:text-cyan-400">⇄</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px]">
                                <span className="font-mono font-black text-cyan-400">
                                    {mode === 'boosted' ? `Prof ${managerProficiency}` : 'Prof 70 (OFF)'}
                                </span>
                                {selectedManager?.boosters?.length > 0 && (
                                    <span className="text-white/40 truncate max-w-[160px]">
                                        • {selectedManager.boosters.map(b => `${b.label || b.stat} +${b.value || 1}`).join(', ')}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Quick Manager Playstyles (when selected manager has styles >= 70) */}
                    {selectedManager?.playstyles && mode === 'boosted' && (
                        <div className="flex flex-wrap items-center gap-1">
                            {Object.entries(selectedManager.playstyles)
                                .filter(([_, r]) => Number(r) > 70)
                                .map(([style, r]) => (
                                    <button
                                        key={style}
                                        type="button"
                                        onClick={() => handleSelectPlaystyle(style)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                            selectedPlaystyle === style
                                                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                                                : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                                        }`}
                                    >
                                        {style.split(' ')[0]} <span className="font-mono text-cyan-400">{r}</span>
                                    </button>
                                ))}
                        </div>
                    )}

                    {/* Manual Proficiency Quick Presets when No Manager is active */}
                    {!selectedManager && mode === 'boosted' && (
                        <div className="flex items-center gap-1">
                            {[70, 88, 89, 90].map(val => (
                                <button
                                    key={val}
                                    type="button"
                                    onClick={() => setManagerProficiency(val)}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                                        managerProficiency === val
                                            ? 'bg-ef-accent text-black border-ef-accent'
                                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                                    }`}
                                >
                                    {val}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Selection Slots */}
            <div className={`grid gap-4 mb-10 items-start ${selectedIds.length === 2 ? 'grid-cols-1 md:grid-cols-2' :
                selectedIds.length === 3 ? 'grid-cols-1 md:grid-cols-3' :
                    'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
                }`}>
                {selectedIds.map((id, idx) => {
                    const player = selectedPlayers[idx];
                    const comp = slotComputed[idx];
                    const playerImage = player ? (
                        settings?.preferredImageSource === 3
                            ? ((player.playerId || player.pesdb_id || player.id || player.ID)
                                ? `https://efimg.com/efootballhub22/images/player_cards/${player.playerId || player.pesdb_id || player.id || player.ID}_l.png`
                                : (player.image || player.image2))
                            : (settings?.preferredImageSource === 2
                                ? (player.image2 || player.image)
                                : (player.image || player.image2))
                    ) : '';

                    return (
                        <div key={idx} className={`atlas-card !overflow-visible relative group transition-all duration-200 ${!id ? 'border-dashed border-[var(--border-strong)]' : ''} ${searchTerms[idx] ? 'z-[100]' : 'z-10'}`}>
                            {!id && (
                                <div className="atlas-card-header justify-between bg-[var(--bg-raised)]">
                                    <div className="flex items-center gap-2">
                                        <span className="atlas-dot atlas-dot-warning"></span>
                                        <span className="atlas-panel-title">PLAYER {idx + 1}</span>
                                    </div>
                                    {selectedIds.length > 2 && (
                                        <button
                                            onClick={() => removeSlot(idx)}
                                            className="atlas-btn atlas-btn-icon atlas-btn-sm atlas-btn-ghost opacity-0 group-hover:opacity-100"
                                        >
                                            <X size={12} strokeWidth={1.5} />
                                        </button>
                                    )}
                                </div>
                            )}

                            {id && selectedIds.length > 2 && (
                                <button
                                    onClick={() => removeSlot(idx)}
                                    className="absolute top-4 right-4 text-white/35 hover:text-white/80 transition-all hover:scale-110 z-30"
                                    title="Remove Slot"
                                >
                                    <X size={14} strokeWidth={2.5} />
                                </button>
                            )}

                            <div className={`${id ? 'p-5 bg-black/40' : 'p-4 bg-[var(--bg-surface)]'}`}>
                                {id && player ? (
                                    <div className="flex flex-col items-center space-y-3.5">
                                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest">
                                            Player {idx + 1}
                                        </span>

                                        {/* Player Card Image Wrapper */}
                                        <div className="relative w-40 aspect-[7/10]">
                                            <div className="w-full h-full bg-black/80 border border-white/10 overflow-hidden shadow-2xl transition-all group-hover:border-white/20">
                                                {playerImage ? (
                                                    <img
                                                        src={playerImage}
                                                        alt={player.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex flex-col items-center justify-center">
                                                        <User size={36} strokeWidth={1} className="text-white/10" />
                                                        <span className="text-[8px] font-black uppercase tracking-[0.2em] text-white/20 mt-2">No Visual</span>
                                                    </div>
                                                )}
                                            </div>

                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setPlayerId(idx, null);
                                                }}
                                                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black text-white border border-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all z-20"
                                                title="Clear player"
                                            >
                                                <X size={10} strokeWidth={3} />
                                            </button>
                                        </div>

                                        {/* Player Name & Live Overall + Position Selector */}
                                        <div className="text-center space-y-1.5 w-full flex flex-col items-center">
                                            <div className="flex items-center justify-center gap-2 max-w-full px-2">
                                                <h3 className="text-[17px] font-black uppercase tracking-tight text-red-500 truncate">
                                                    {player.name}
                                                </h3>
                                                <span className="px-2 py-0.5 rounded-md bg-ef-accent/15 border border-ef-accent/40 text-ef-accent font-mono font-black text-sm shrink-0">
                                                    {comp?.overall || player.rating}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={comp?.cfg?.posIndex ?? 12}
                                                    onChange={(e) => updateSlotConfig(idx, { posIndex: Number(e.target.value) })}
                                                    className="bg-[#181b26] border border-white/15 rounded-lg px-2 py-0.5 text-[10px] font-black text-white/80 focus:outline-none focus:border-ef-accent cursor-pointer"
                                                    title="Evaluate rating at position"
                                                >
                                                    {POSITION_LIST.map((pos, pIdx) => (
                                                        <option key={pos} value={pIdx} className="bg-[#141620]">
                                                            {pos}
                                                        </option>
                                                    ))}
                                                </select>
                                                {comp?.hasBaseStats && (
                                                    <span className="text-[10px] font-mono text-white/40">
                                                        ({comp.rawOverall.toFixed(2)})
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex justify-center w-full my-0.5">
                                                <DualPlaystyles player={player} size="compact" />
                                            </div>

                                            {/* Logos row */}
                                            <div className="flex items-center justify-center gap-3 pt-0.5">
                                                {(player.logos?.club || player.club_badge_url) && (
                                                    <img
                                                        src={player.logos?.club || player.club_badge_url}
                                                        alt=""
                                                        className="w-5 h-5 object-contain filter drop-shadow-md brightness-110"
                                                    />
                                                )}
                                                {(player.logos?.country || player.nationality_flag_url) && (
                                                    <div className="w-6 h-4 overflow-hidden border border-white/10 shadow-sm rounded-sm shrink-0">
                                                        <img
                                                            src={player.logos?.country || player.nationality_flag_url}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Booster Slots (Only shown if player has boosters) */}
                                        {comp?.hasAnyBoosterUI && (
                                            <div className="w-full pt-3 border-t border-white/10 flex flex-col gap-2">
                                                <div className="flex items-center justify-between px-0.5">
                                                    <span className="text-[9px] font-black uppercase tracking-wider text-white/40 flex items-center gap-1">
                                                        <Flame size={10} className="text-cyan-400" />
                                                        Boosters
                                                    </span>
                                                    {mode === 'base' && (
                                                        <span className="text-[9px] font-mono text-white/30">Inactive in BASE</span>
                                                    )}
                                                </div>

                                                {/* Slot 1 */}
                                                {comp.booster1 && (
                                                    <div className="flex items-center gap-1.5">
                                                        <div className={`flex-1 h-8 px-2.5 rounded-lg border flex items-center justify-between text-[11px] font-bold truncate ${
                                                            mode !== 'base' && comp.cfg.activeBoosterSlots?.[1]
                                                                ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff]'
                                                                : 'border-white/10 bg-[#161a22] text-white/40'
                                                        }`}>
                                                            <span className="truncate">{comp.booster1.name || 'Booster 1'}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleSlotBooster(idx, 1)}
                                                            title={comp.cfg.activeBoosterSlots?.[1] ? 'Disable Booster 1' : 'Enable Booster 1'}
                                                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                                                        >
                                                            <img
                                                                src={mode !== 'base' && comp.cfg.activeBoosterSlots?.[1] ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                                                alt="Slot 1"
                                                                className={`w-7 h-7 object-contain ${mode !== 'base' && comp.cfg.activeBoosterSlots?.[1] ? 'drop-shadow-[0_0_6px_rgba(0,240,255,0.6)]' : 'opacity-35'}`}
                                                            />
                                                        </button>
                                                    </div>
                                                )}

                                                {/* Slot 2 (Pick/swap any of the 29 +1 craft boosters) */}
                                                {comp.canHaveSlot2 && (
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setBoosterModalSlotIdx(idx)}
                                                            title="Click to select or swap Booster 2"
                                                            className={`flex-1 h-8 px-2.5 rounded-lg border flex items-center justify-between gap-1 text-[11px] font-bold transition-all cursor-pointer truncate ${
                                                                mode !== 'base' && comp.cfg.activeBoosterSlots?.[2] && comp.booster2
                                                                    ? 'border-[#00f0ff]/40 bg-[#0e1d28] text-[#00f0ff] hover:border-[#00f0ff]/70'
                                                                    : 'border-white/10 bg-[#161a22] text-white/50 hover:text-white/80 hover:border-white/25'
                                                            }`}
                                                        >
                                                            <span className="truncate">
                                                                {comp.booster2 ? comp.booster2.name : 'Select Booster 2'}
                                                            </span>
                                                            <ChevronDown size={12} className="shrink-0 opacity-60" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleSlotBooster(idx, 2)}
                                                            title={comp.cfg.activeBoosterSlots?.[2] && comp.booster2 ? 'Disable Booster 2' : 'Enable / Pick Booster 2'}
                                                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                                                        >
                                                            <img
                                                                src={mode !== 'base' && comp.cfg.activeBoosterSlots?.[2] && comp.booster2 ? '/icons/booster-on.png' : '/icons/booster-off.png'}
                                                                alt="Slot 2"
                                                                className={`w-7 h-7 object-contain ${mode !== 'base' && comp.cfg.activeBoosterSlots?.[2] && comp.booster2 ? 'drop-shadow-[0_0_6px_rgba(0,240,255,0.6)]' : 'opacity-35'}`}
                                                            />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Collapsible Progression Points Panel (Only for levelable cards with points) */}
                                        {comp?.hasBaseStats && comp.availablePoints > 0 && (
                                            <div className="w-full pt-2 border-t border-white/10">
                                                <button
                                                    type="button"
                                                    onClick={() => updateSlotConfig(idx, prev => ({ ...prev, progressionOpen: !prev.progressionOpen }))}
                                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs transition-all cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <Sliders size={12} className="text-ef-accent" />
                                                        <span className="font-bold text-white/90 text-[11px] uppercase tracking-wider">
                                                            Progression Points
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-mono font-black text-ef-accent">
                                                            {comp.availablePoints - comp.usedPoints}/{comp.availablePoints}
                                                        </span>
                                                        {comp.cfg.progressionOpen ? <ChevronUp size={13} className="text-white/50" /> : <ChevronDown size={13} className="text-white/50" />}
                                                    </div>
                                                </button>

                                                {comp.cfg.progressionOpen && (
                                                    <div className="mt-2 p-2.5 rounded-xl bg-[#0e1017] border border-white/10 flex flex-col gap-2">
                                                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                                                            <span className="text-[10px] font-mono text-white/40">
                                                                Left: <strong className="text-ef-accent">{comp.availablePoints - comp.usedPoints}</strong> pts
                                                            </span>
                                                            <div className="flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleSlotAuto(idx)}
                                                                    className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                                                >
                                                                    Auto
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleSlotReset(idx)}
                                                                    className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-[10px] font-bold uppercase cursor-pointer"
                                                                >
                                                                    Reset
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto custom-scrollbar pr-0.5">
                                                            {comp.catKeys.map(catKey => {
                                                                const cat = comp.catDefs[catKey] || {};
                                                                const val = mode === 'base' ? 0 : (comp.cfg.allocations?.[catKey] || 0);
                                                                const nextCost = nextAllocationCost(val);
                                                                const canInc = mode !== 'base' && (comp.usedPoints + nextCost <= comp.availablePoints);
                                                                const canDec = mode !== 'base' && val > 0;

                                                                return (
                                                                    <div key={catKey} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/[0.02] border border-white/5">
                                                                        <div className="flex items-center gap-2 min-w-0">
                                                                            <img src={getProgressionIcon(catKey)} alt="" className="w-4 h-4 object-contain shrink-0" />
                                                                            <div className="flex flex-col min-w-0">
                                                                                <span className="text-[10px] font-bold text-white/85 truncate uppercase">
                                                                                    {cat.label || catKey.replace(/_/g, ' ')}
                                                                                </span>
                                                                                <span className="text-[8px] font-mono text-white/30">
                                                                                    Cost: {nextCost}
                                                                                </span>
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleSlotDecrement(idx, catKey)}
                                                                                disabled={!canDec}
                                                                                className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs ${
                                                                                    canDec ? 'bg-white/10 hover:bg-white/20 text-white cursor-pointer' : 'bg-white/5 text-white/20 cursor-not-allowed'
                                                                                }`}
                                                                            >
                                                                                -
                                                                            </button>
                                                                            <span className="w-5 text-center font-mono font-black text-xs text-ef-accent">
                                                                                {val}
                                                                            </span>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleSlotIncrement(idx, catKey)}
                                                                                disabled={!canInc}
                                                                                className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs ${
                                                                                    canInc ? 'bg-white/10 hover:bg-white/20 text-white cursor-pointer' : 'bg-white/5 text-white/20 cursor-not-allowed'
                                                                                }`}
                                                                            >
                                                                                +
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {!comp?.hasBaseStats && (
                                            <div className="w-full px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[9px] text-amber-300/80 text-center font-mono">
                                                Legacy card: re-scrape for live stats & physics
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="relative py-2">
                                        <div className="relative">
                                            <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-ghost)]" />
                                            <input
                                                type="text"
                                                placeholder="SEARCH DATABASE..."
                                                className="atlas-input w-full pl-10 !h-10 uppercase text-[10px] font-bold tracking-widest"
                                                value={searchTerms[idx]}
                                                onChange={(e) => setSearchTerm(idx, e.target.value)}
                                            />
                                        </div>

                                        {searchTerms[idx] && (
                                            <div className="absolute left-0 right-0 top-full mt-3 z-[100] max-h-[250px] overflow-y-auto overscroll-contain custom-scrollbar bg-zinc-950 shadow-[0_20px_50px_rgba(0,0,0,0.8)] border border-[var(--border-strong)] rounded-[var(--radius-lg)] pointer-events-auto">
                                                {filteredPlayers[idx].length > 0 ? (
                                                    filteredPlayers[idx].map(p => (
                                                        <div
                                                            key={p._id}
                                                            onClick={() => setPlayerId(idx, p._id)}
                                                            className="px-4 py-3 hover:bg-[var(--bg-selected)] cursor-pointer flex items-center justify-between border-b border-[var(--border-subtle)] last:border-0 transition-colors group/item"
                                                        >
                                                            <div className="min-w-0 flex items-center gap-3">
                                                                <div className="w-10 h-10 rounded-[var(--radius-sm)] bg-[var(--bg-base)] flex items-center justify-center border border-[var(--border-subtle)] overflow-hidden">
                                                                    {p.image ? <img src={p.image} className="w-full h-full object-cover" /> : <User size={14} strokeWidth={1.5} />}
                                                                </div>
                                                                <div>
                                                                    <p className="text-[12px] font-bold text-[var(--text-primary)] truncate">{p.name}</p>
                                                                    <p className="text-[9px] text-[var(--text-tertiary)] uppercase font-bold tracking-widest">{p.position} · {p.rating} RATING</p>
                                                                </div>
                                                            </div>
                                                            <Plus size={14} strokeWidth={1.5} className="text-[var(--text-ghost)] group-hover/item:text-[var(--accent-highlight)] transition-colors" />
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="p-8 text-center">
                                                        <Info size={20} strokeWidth={1} className="mx-auto mb-3 text-[var(--text-ghost)] opacity-50" />
                                                        <span className="text-[10px] text-[var(--text-ghost)] uppercase tracking-widest font-black block">No Data Points Found</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Category Quick Filter Pills */}
            {activeNPlayers.length >= 2 && (
                <div className="flex flex-wrap items-center gap-2 mb-4">
                    {[
                        { id: 'all', label: 'All Sections' },
                        { id: 'stats', label: 'Raw Stats' },
                        { id: 'physics', label: 'Model & Physics' },
                        { id: 'profile', label: 'Profile & Skills' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveCategoryFilter(tab.id)}
                            className={`px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
                                activeCategoryFilter === tab.id
                                    ? 'bg-ef-accent text-ef-dark border-ef-accent shadow-[0_0_15px_rgba(0,255,136,0.2)]'
                                    : 'bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            )}

            {/* Comparison Stats */}
            {activeNPlayers.length >= 2 ? (
                <div className="atlas-card !border-white/5 shadow-2xl">
                    <div className="divide-y divide-white/5 bg-black">
                        {comparisonSections.map((section) => {
                            const isCollapsed = Boolean(collapsedSections[section.id]);
                            return (
                                <div key={section.id}>
                                    <button
                                        type="button"
                                        onClick={() => toggleSection(section.id)}
                                        className="w-full bg-zinc-950 hover:bg-zinc-900 px-6 py-2.5 flex items-center justify-between border-b border-white/5 transition-colors cursor-pointer"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="text-zinc-500">{section.icon}</div>
                                            <span className="text-[9px] font-black text-zinc-400 uppercase tracking-[0.2em]">{section.title}</span>
                                        </div>
                                        {isCollapsed ? <ChevronDown size={13} className="text-zinc-500" /> : <ChevronUp size={13} className="text-zinc-500" />}
                                    </button>
                                    {!isCollapsed && section.rows.map((row, rIdx) => (
                                        <ComparisonRow
                                            key={rIdx}
                                            label={row.label}
                                            values={nPlayers.map(p => row.getValue ? row.getValue(p) : p?.[row.key])}
                                            suffix={row.suffix}
                                            isNumeric={row.isNumeric !== false}
                                            reverse={row.reverse}
                                            showWinner={row.showWinner !== false}
                                            tierMode={row.tierMode || null}
                                        />
                                    ))}
                                </div>
                            );
                        })}

                        {/* Positions Display */}
                        {(activeCategoryFilter === 'all' || activeCategoryFilter === 'profile') && (
                            <div className={`grid divide-x divide-white/5 border-t border-white/5 ${selectedIds.length === 2 ? 'grid-cols-2' :
                                selectedIds.length === 3 ? 'grid-cols-3' :
                                    'grid-cols-2 lg:grid-cols-4'
                                }`}>
                                {nPlayers.map((p, idx) => (
                                    <div key={idx} className="p-8 space-y-8 bg-zinc-950/20">
                                        {p ? (
                                            <>
                                                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                                                    <span className="text-[12px] font-black text-white truncate tracking-tight">{p.name}</span>
                                                    <span className="atlas-badge !bg-[var(--accent-highlight)]/10 !text-[var(--accent-highlight)] !border-[var(--accent-highlight)]/20 !text-[9px]">{p.position}</span>
                                                </div>
                                                <div className="space-y-6">
                                                    {(p.secondaryPosition?.length > 0 || p.additionalPositions?.length > 0) && (
                                                        <div className="space-y-4">
                                                            <span className="text-[8px] font-black text-zinc-600 uppercase tracking-[0.2em] block">Position Matrix</span>
                                                            <div className="flex flex-wrap gap-2">
                                                                {p.secondaryPosition?.map(pos => (
                                                                    <span key={pos} className="px-2 py-0.5 rounded-sm bg-zinc-900 border border-white/5 text-[9px] font-bold text-zinc-300">{pos}</span>
                                                                ))}
                                                                {p.additionalPositions?.map(pos => (
                                                                    <span key={pos} className="px-2 py-0.5 rounded-sm bg-black border border-zinc-800 text-[9px] font-bold text-zinc-500 opacity-60">{pos}</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center h-full opacity-5 py-12">
                                                <span className="text-[10px] font-black tracking-[0.3em]">OFFLINE</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Skills Analysis Section */}
                        {(activeCategoryFilter === 'all' || activeCategoryFilter === 'profile') && getSkillAnalysis && (
                            <div className="p-10 bg-black border-t border-white/5">
                                <div className="space-y-12">
                                    <div className="bg-zinc-950 p-8 rounded-[var(--radius-lg)] border border-white/5 shadow-2xl relative overflow-hidden group">
                                        <div className="absolute top-0 left-0 w-1 h-full bg-[var(--accent-highlight)] opacity-50"></div>
                                        <div className="flex items-center justify-between border-b border-white/5 pb-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-highlight)] shadow-[0_0_8px_var(--accent-highlight)]"></div>
                                                <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Core Synergy Matrix</span>
                                            </div>
                                            <span className="text-[10px] font-black text-[var(--accent-highlight)] uppercase tracking-widest bg-[var(--accent-highlight)]/10 px-3 py-1 rounded-full">{getSkillAnalysis.common.length} Overlapping Skills</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2.5 pt-2">
                                            {getSkillAnalysis.common.map(s => (
                                                <span key={s} className="px-3 py-1 rounded-sm bg-zinc-900 border border-white/10 text-[10px] font-bold text-zinc-300 hover:border-[var(--accent-highlight)]/30 transition-colors uppercase tracking-tight">{s}</span>
                                            ))}
                                            {getSkillAnalysis.common.length === 0 && <span className="text-[10px] text-zinc-600 italic font-black uppercase tracking-widest">Zero tactical overlap detected</span>}
                                        </div>
                                    </div>

                                    <div className="space-y-5">
                                        <span className="text-[8px] font-black text-zinc-600 uppercase tracking-[0.3em] block px-1">Node Specializations</span>
                                        <div className={`grid gap-5 ${selectedIds.length === 2 ? 'grid-cols-2' :
                                            selectedIds.length === 3 ? 'grid-cols-3' :
                                                'grid-cols-2 lg:grid-cols-4'
                                            }`}>
                                            {getSkillAnalysis.unique.map((item, idx) => (
                                                <div key={idx} className="space-y-5 p-6 rounded-[var(--radius-lg)] bg-zinc-950/50 border border-white/5 hover:border-white/10 hover:bg-zinc-950 transition-all group">
                                                    <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                                                        <div className="w-1 h-3 bg-zinc-800 group-hover:bg-[var(--accent-highlight)] transition-colors"></div>
                                                        <span className="text-[10px] font-black text-zinc-400 group-hover:text-white uppercase tracking-wider truncate block">{item.name}</span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {item.skills.map(s => (
                                                            <span key={s} className="px-3 py-1 rounded-sm bg-zinc-900 border border-white/10 text-[10px] font-bold text-zinc-300 hover:border-[var(--accent-highlight)]/30 transition-colors uppercase tracking-tight">{s.replace(/\s+/g, '')}</span>
                                                        ))}
                                                        {item.skills.length === 0 && <span className="text-[9px] text-zinc-700 italic font-black">NO_UNIQUE_DATA</span>}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="text-center py-40 bg-black border border-dashed border-white/5 rounded-[var(--radius-lg)] mx-auto max-w-2xl atlas-reveal shadow-[inset_0_20px_50px_rgba(0,0,0,0.5)]">
                    <div className="w-20 h-20 bg-zinc-950 rounded-full flex items-center justify-center border border-white/5 mx-auto mb-8 shadow-2xl">
                        <GitCompare size={32} strokeWidth={1} className="text-zinc-800" />
                    </div>
                    <h2 className="text-[13px] font-black text-white uppercase tracking-[0.4em] mb-4">Engine Awaiting Input</h2>
                    <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-zinc-500 max-w-sm mx-auto leading-relaxed px-6 opacity-60">
                        Populate selection nodes to initialize side-by-side performance analytics and tactical diagnostics
                    </p>
                </div>
            )}

            {/* Shared Manager & Booster Picker Modals */}
            <ManagerPickerModal
                isOpen={isManagerModalOpen}
                onClose={() => setIsManagerModalOpen(false)}
                managersList={managersList}
                selectedManagerId={selectedManagerId}
                onSelectManager={(mgrId) => applyManagerChoice(mgrId)}
            />

            <BoosterPickerModal
                isOpen={boosterModalSlotIdx !== null}
                onClose={() => setBoosterModalSlotIdx(null)}
                defaultBooster2={activeBoosterModalComp?.defaultBooster2 || null}
                selectedSecondBoosterId={activeBoosterModalComp?.cfg?.selectedSecondBoosterId || null}
                onSelectBooster={(val) => {
                    if (boosterModalSlotIdx !== null) {
                        updateSlotConfig(boosterModalSlotIdx, prev => ({
                            ...prev,
                            selectedSecondBoosterId: val,
                            activeBoosterSlots: { ...prev.activeBoosterSlots, 2: true }
                        }));
                    }
                }}
            />
        </div>
    );
};

export default ComparePlayers;
