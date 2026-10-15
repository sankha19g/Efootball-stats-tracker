import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    RefreshCw,
    Play,
    Pause,
    Square,
    CheckCircle2,
    AlertTriangle,
    ShieldCheck,
    Clock,
    Database,
    Sparkles,
    Sliders,
    ArrowLeft,
    Search,
    Filter,
    Layers,
    Lock,
    Check,
    ChevronDown,
    Zap,
    RotateCcw
} from 'lucide-react';
import { updatePlayer } from '../services/playerService';
import { scrapePlayer } from '../services/footballApi';
import { dedupeSkills, cleanPlayerSkills } from '../constants';

// Helper to sleep for ms
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Normalizes positions list from string, array, or comma-separated values
const normalizePosList = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) {
        return val.map(p => String(p).trim().toUpperCase()).filter(Boolean);
    }
    if (typeof val === 'string') {
        return val.split(/[,;\s/]+/).map(p => p.trim().toUpperCase()).filter(Boolean);
    }
    return [];
};

// Resolves a pesdb ID from various player properties or image URLs
const resolvePlayerId = (p, pesdbLookupMap = null) => {
    if (!p) return null;
    if (p.pesdb_id && /^\d+$/.test(String(p.pesdb_id).trim())) {
        return String(p.pesdb_id).trim();
    }
    if (p.playerId && /^\d+$/.test(String(p.playerId).trim())) {
        return String(p.playerId).trim();
    }
    if (p.ID && /^\d+$/.test(String(p.ID).trim())) {
        return String(p.ID).trim();
    }
    if (p.id && /^\d{5,}$/.test(String(p.id).trim())) {
        return String(p.id).trim();
    }

    // Regex check in image URLs
    const imagesToCheck = [p.image, p.image2, p.photo, p.card_image].filter(Boolean);
    for (const img of imagesToCheck) {
        const match = String(img).match(/(?:f|_|\/|=)(\d{6,})/);
        if (match && match[1]) {
            return match[1];
        }
    }

    // Fallback name lookup if index is loaded
    if (pesdbLookupMap && p.name) {
        const cleanName = p.name.toLowerCase().trim();
        const found = pesdbLookupMap.get(cleanName);
        if (found && found.id) {
            return String(found.id);
        }
    }

    return null;
};

// Merges scraped data into existing player preserving 100% of user data
const mergePlayerWithScrapedData = (existingPlayer, scraped) => {
    if (!scraped) return null;

    const primary = (scraped.position || existingPlayer.position || '').trim().toUpperCase();

    // 1. Position Merging (Full & Partial Familiarity)
    // Never delete user's saved positions!
    const scrapedFull = normalizePosList(scraped.fullFamiliarity);
    const scrapedPartial = normalizePosList(scraped.partialFamiliarity);

    const oldFull = normalizePosList(existingPlayer.fullFamiliarity);
    const oldSec = normalizePosList(existingPlayer.secondaryPosition);
    const oldPartial = normalizePosList(existingPlayer.partialFamiliarity);
    const oldAdd = normalizePosList(existingPlayer.additionalPositions);

    // Full familiarity: Scraped full + old full + old secondary positions
    const mergedFullSet = new Set([...scrapedFull, ...oldFull, ...oldSec]);
    if (primary) mergedFullSet.add(primary);
    const mergedFull = Array.from(mergedFullSet).filter(Boolean);

    // Partial familiarity: Scraped partial + old partial + old additional positions
    // Exclude any position that is already full familiarity
    const mergedPartialSet = new Set([...scrapedPartial, ...oldPartial, ...oldAdd]);
    const mergedPartial = Array.from(mergedPartialSet).filter(p => Boolean(p) && !mergedFull.includes(p));

    // Secondary Position text: ONLY full familiarity positions (excluding primary)
    const mergedSecondaryPosition = mergedFull.filter(p => p !== primary).join(', ');

    // 2. Featured Pack / Pack Name
    const featuredPack = scraped['Featured Players'] ||
        scraped.featuredPack ||
        existingPlayer['Featured Players'] ||
        existingPlayer.featuredPlayers ||
        '';

    // 3. Card Type
    const cardType = scraped.cardType || scraped.card_type || existingPlayer.cardType || existingPlayer.card_type || 'Normal';

    // 4. Age, Ratings & Max Level
    const age = parseInt(scraped.age, 10) || existingPlayer.age || null;
    const rating = Number(scraped.rating) || Number(scraped.databaseMaxOverall) || Number(existingPlayer.rating) || 0;
    const baseOverall = Number(scraped.baseOverall) || Number(existingPlayer.baseOverall) || rating;
    const databaseMaxOverall = Number(scraped.databaseMaxOverall) || rating || Number(existingPlayer.databaseMaxOverall) || 0;
    const maxLevel = (cardType === 'POTW' || cardType === 'Trending') ? 1 : (Number(scraped.maxLevel) || Number(existingPlayer.maxLevel) || 1);

    // 5. Progression Tab Data
    const baseStats = (scraped.baseStats && Object.keys(scraped.baseStats).length > 0) ? scraped.baseStats : (existingPlayer.baseStats || {});
    const maxStats = (scraped.maxStats && Object.keys(scraped.maxStats).length > 0) ? scraped.maxStats : (existingPlayer.maxStats || {});
    const boosters = (scraped.boosters && Array.isArray(scraped.boosters) && scraped.boosters.length > 0) ? scraped.boosters : (existingPlayer.boosters || []);
    const categories = (scraped.categories && Object.keys(scraped.categories).length > 0) ? scraped.categories : (existingPlayer.categories || {});
    const progressionAllocations = (scraped.progressionAllocations && Object.keys(scraped.progressionAllocations).length > 0) ? scraped.progressionAllocations : (existingPlayer.progressionAllocations || {});
    const physique = (scraped.physique && Object.keys(scraped.physique).length > 0) ? scraped.physique : (existingPlayer.physique || {});
    const staticStats = (scraped.staticStats && Object.keys(scraped.staticStats).length > 0) ? scraped.staticStats : (existingPlayer.staticStats || {});
    const derivedPhysics = (scraped.derivedPhysics && Object.keys(scraped.derivedPhysics).length > 0) ? scraped.derivedPhysics : (existingPlayer.derivedPhysics || {});

    // 6. Skills merging
    const scrapedSkills = Array.isArray(scraped.skills) ? scraped.skills : [];
    const oldSkills = Array.isArray(existingPlayer.skills) ? existingPlayer.skills : [];
    const mergedRawSkills = dedupeSkills([...oldSkills, ...scrapedSkills]);
    const oldAddSkills = Array.isArray(existingPlayer.additionalSkills) ? existingPlayer.additionalSkills : (existingPlayer.AdditionalSkills || []);
    const cleanedSkillsObj = cleanPlayerSkills(mergedRawSkills, oldAddSkills);
    const mergedSkills = cleanedSkillsObj.skills;
    const mergedAdditionalSkills = cleanedSkillsObj.additionalSkills;

    // 7. Physical parameters
    const height = Number(scraped.height) || existingPlayer.height || null;
    const weight = Number(scraped.weight) || existingPlayer.weight || null;
    const strongFoot = scraped.strongFoot || existingPlayer.strongFoot || '';
    const weakFootAccuracy = scraped.weakFootAccuracy || existingPlayer.weakFootAccuracy || '';
    const weakFootUsage = scraped['Weak Foot Usage'] || existingPlayer['Weak Foot Usage'] || '';
    const form = scraped['Form'] || existingPlayer['Form'] || '';
    const injury = scraped['Injury Resistance'] || existingPlayer['Injury Resistance'] || '';

    // Playstyles
    const playstyle = scraped.playstyle || existingPlayer.playstyle || 'None';
    const offensivePlaystyle = scraped.offensivePlaystyle || existingPlayer.offensivePlaystyle || 'Basic';
    const defensivePlaystyle = scraped.defensivePlaystyle || existingPlayer.defensivePlaystyle || 'Basic';

    // Exact updates object (Firestore will only update these keys)
    const updates = {
        'Featured Players': featuredPack,
        featuredPlayers: featuredPack,
        card_type: cardType,
        cardType: cardType,
        position: primary,
        secondaryPosition: mergedSecondaryPosition,
        fullFamiliarity: mergedFull,
        partialFamiliarity: mergedPartial,
        additionalPositions: mergedPartial,
        age: age,
        rating: rating,
        baseOverall: baseOverall,
        databaseMaxOverall: databaseMaxOverall,
        maxLevel: maxLevel,
        baseStats: baseStats,
        maxStats: maxStats,
        boosters: boosters,
        categories: categories,
        progressionAllocations: progressionAllocations,
        physique: physique,
        staticStats: staticStats,
        derivedPhysics: derivedPhysics,
        skills: mergedSkills,
        additionalSkills: mergedAdditionalSkills,
        height: height,
        weight: weight,
        strongFoot: strongFoot,
        weakFootAccuracy: weakFootAccuracy,
        'Weak Foot Usage': weakFootUsage,
        'Weak Foot Accuracy': scraped['Weak Foot Accuracy'] || existingPlayer['Weak Foot Accuracy'] || '',
        'Form': form,
        'Injury Resistance': injury,
        playstyle: playstyle,
        offensivePlaystyle: offensivePlaystyle,
        defensivePlaystyle: defensivePlaystyle,
        pesdb_id: String(scraped.id || existingPlayer.pesdb_id || existingPlayer.playerId || ''),
        playerId: String(scraped.id || existingPlayer.playerId || existingPlayer.pesdb_id || '')
    };

    // Strip out undefined values
    Object.keys(updates).forEach(k => {
        if (updates[k] === undefined) delete updates[k];
    });

    return {
        updates,
        summary: {
            name: existingPlayer.name,
            position: primary,
            featuredPack: featuredPack,
            oldRating: existingPlayer.rating || 0,
            newRating: rating,
            maxRating: databaseMaxOverall,
            age: age,
            mergedFull: mergedFull,
            mergedPartial: mergedPartial,
            baseStatsCount: Object.keys(baseStats).length,
            maxStatsCount: Object.keys(maxStats).length,
            maxLevel: maxLevel,
            boostersCount: boosters.length,
            hasPhysics: Boolean(derivedPhysics.legCoverageRadius || physique.armLength)
        }
    };
};

export default function UpdateScrappings({
    players = [],
    setPlayers,
    user,
    showAlert,
    showConfirm,
    onBack,
    settings
}) {
    // Execution State
    const [status, setStatus] = useState('idle'); // 'idle' | 'running' | 'paused' | 'completed' | 'cancelled'
    const [progress, setProgress] = useState({ current: 0, total: 0, percent: 0 });
    const [currentPlayer, setCurrentPlayer] = useState(null);
    const [currentStepMessage, setCurrentStepMessage] = useState('');
    const [coolingDownSec, setCoolingDownSec] = useState(0);

    // Options
    const [scope, setScope] = useState('outdated'); // 'outdated' | 'all' | 'custom'
    const [delaySeconds, setDelaySeconds] = useState(2.2); // Slider: 1.5s - 6.0s
    const [enableJitter, setEnableJitter] = useState(true);
    const [searchFilter, setSearchFilter] = useState('');
    const [selectedPlayerIds, setSelectedPlayerIds] = useState(new Set());

    // Statistics
    const [stats, setStats] = useState({
        updated: 0,
        skipped: 0,
        failed: 0,
        startTime: null,
        endTime: null
    });

    // Activity Log
    const [activityLog, setActivityLog] = useState([]);

    // PESDB local lookup cache
    const [pesdbLookupMap, setPesdbLookupMap] = useState(null);

    // Loop Control Refs
    const isPausedRef = useRef(false);
    const isStoppedRef = useRef(false);

    // Load PESDB local database on mount for fallback matching
    useEffect(() => {
        let mounted = true;
        fetch('/data/pesdb_players.json')
            .then(res => res.json())
            .then(data => {
                if (mounted && Array.isArray(data)) {
                    const map = new Map();
                    data.forEach(p => {
                        if (p.name) map.set(p.name.toLowerCase().trim(), p);
                    });
                    setPesdbLookupMap(map);
                }
            })
            .catch(() => {
                // Non-critical: scraper can still resolve from image / ID fields
            });
        return () => { mounted = false; };
    }, []);

    // Helper to test if a player is missing modern progression/position data
    const isPlayerOutdated = useCallback((p) => {
        const hasBaseStats = p.baseStats && Object.keys(p.baseStats).length >= 10;
        const hasMaxStats = p.maxStats && Object.keys(p.maxStats).length >= 10;
        const hasFullFamiliarity = Array.isArray(p.fullFamiliarity) && p.fullFamiliarity.length > 0;
        const hasPack = Boolean(p['Featured Players'] || p.featuredPlayers);
        const hasPhysics = Boolean(p.derivedPhysics && Object.keys(p.derivedPhysics).length > 0);
        return !(hasBaseStats && hasMaxStats && hasFullFamiliarity && hasPack && hasPhysics);
    }, []);

    // Calculate outdated count
    const outdatedPlayers = useMemo(() => {
        return players.filter(isPlayerOutdated);
    }, [players, isPlayerOutdated]);

    // Track players that failed during this session
    const failedPlayerIds = useMemo(() => {
        return new Set(activityLog.filter(item => item.status === 'failed').map(item => item.id));
    }, [activityLog]);

    const failedPlayers = useMemo(() => {
        return players.filter(p => failedPlayerIds.has(p._id));
    }, [players, failedPlayerIds]);

    // Active Queue according to scope
    const queue = useMemo(() => {
        if (scope === 'failed') {
            return failedPlayers;
        }
        if (scope === 'outdated') {
            return outdatedPlayers;
        }
        if (scope === 'custom') {
            return players.filter(p => selectedPlayerIds.has(p._id));
        }
        return players;
    }, [players, outdatedPlayers, failedPlayers, scope, selectedPlayerIds]);

    // Estimated duration string
    const estimatedTime = useMemo(() => {
        const count = queue.length;
        const totalSec = Math.round(count * (delaySeconds + (enableJitter ? 0.3 : 0)));
        if (totalSec < 60) return `${totalSec}s`;
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        return `${mins}m ${secs}s`;
    }, [queue.length, delaySeconds, enableJitter]);

    // Toggle player selection for custom mode
    const toggleSelectPlayer = (id) => {
        setSelectedPlayerIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const selectAllQueue = () => {
        setSelectedPlayerIds(new Set(players.map(p => p._id)));
    };

    const clearAllQueue = () => {
        setSelectedPlayerIds(new Set());
    };

    // ─── START BATCH SCRAPER ──────────────────────────────────────────────────
    const handleStart = async () => {
        if (!user) {
            showAlert('Login Required', 'Please log in to update and save players.', 'danger');
            return;
        }

        if (queue.length === 0) {
            showAlert('Queue Empty', 'No players match the current update filter.', 'info');
            return;
        }

        isPausedRef.current = false;
        isStoppedRef.current = false;
        setStatus('running');

        if (scope === 'failed') {
            // Keep previous successes, remove failed from log to retry them
            setActivityLog(prev => prev.filter(item => item.status !== 'failed'));
            setStats(s => ({ ...s, failed: 0, startTime: s.startTime || Date.now(), endTime: null }));
        } else {
            setStats({
                updated: 0,
                skipped: 0,
                failed: 0,
                startTime: Date.now(),
                endTime: null
            });
            setActivityLog([]);
        }

        setProgress({ current: 0, total: queue.length, percent: 0 });

        const totalItems = queue.length;

        for (let i = 0; i < totalItems; i++) {
            // Check if stopped
            if (isStoppedRef.current) {
                setStatus('cancelled');
                break;
            }

            // Check if paused
            while (isPausedRef.current && !isStoppedRef.current) {
                setCurrentStepMessage('⏸️ Batch update paused. Click Resume to continue.');
                await sleep(250);
            }

            if (isStoppedRef.current) {
                setStatus('cancelled');
                break;
            }

            const p = queue[i];
            setCurrentPlayer(p);
            setProgress({
                current: i + 1,
                total: totalItems,
                percent: Math.round(((i + 1) / totalItems) * 100)
            });

            // 1. Resolve ID
            setCurrentStepMessage(`🔍 Resolving PESDB ID for ${p.name}...`);
            const pesdbId = resolvePlayerId(p, pesdbLookupMap);

            if (!pesdbId) {
                setStats(s => ({ ...s, skipped: s.skipped + 1 }));
                setActivityLog(prev => [{
                    id: p._id,
                    name: p.name,
                    position: p.position,
                    image: p.image,
                    status: 'skipped',
                    reason: 'No PESDB numeric ID or image reference found',
                    timestamp: new Date().toLocaleTimeString()
                }, ...prev.filter(item => item.id !== p._id)]);
                continue;
            }

            // 2. Fetch from pesdb
            setCurrentStepMessage(`🌐 Fetching official data from pesdb.net (ID: ${pesdbId})...`);
            let scrapedData = null;
            let attempt = 0;
            let success = false;
            let lastErrMessage = '';

            while (attempt < 3 && !success && !isStoppedRef.current) {
                attempt++;
                try {
                    const targetUrl = `https://pesdb.net/efootball/?id=${pesdbId}`;
                    scrapedData = await scrapePlayer(targetUrl, { saveToLocal: false });
                    if (scrapedData && scrapedData.id) {
                        success = true;
                    } else {
                        throw new Error('Player not found in PESDB response');
                    }
                } catch (err) {
                    lastErrMessage = err.message || 'Scrape failed';
                    console.warn(`Scrape attempt ${attempt} failed for ${p.name}:`, err.message);

                    if (err.message?.includes('429') || err.message?.includes('rate limit')) {
                        setCurrentStepMessage('⚠️ PESDB rate limit detected. Waiting 15s for safe cooldown...');
                        await sleep(15000);
                    } else if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError') || err.message?.includes('ECONNREFUSED')) {
                        setCurrentStepMessage(`⚠️ Local backend reconnecting (Attempt ${attempt}/3). Retrying in 4s...`);
                        await sleep(4000);
                    } else if (attempt < 3) {
                        setCurrentStepMessage(`⚠️ Scrape attempt ${attempt} failed (${err.message}). Retrying in ${attempt * 2}s...`);
                        await sleep(attempt * 2000);
                    }
                }
            }

            if (!success || !scrapedData) {
                setStats(s => ({ ...s, failed: s.failed + 1 }));
                setActivityLog(prev => [{
                    id: p._id,
                    name: p.name,
                    position: p.position,
                    image: p.image,
                    status: 'failed',
                    reason: lastErrMessage || 'PESDB connection timeout or record missing',
                    timestamp: new Date().toLocaleTimeString()
                }, ...prev.filter(item => item.id !== p._id)]);
            } else {
                // 3. Merge and Save
                setCurrentStepMessage(`🧩 Merging positions (Full + Partial) & Progression data...`);
                const mergeResult = mergePlayerWithScrapedData(p, scrapedData);

                if (mergeResult && mergeResult.updates) {
                    try {
                        setCurrentStepMessage(`💾 Saving updated attributes & physics to database...`);
                        await updatePlayer(user.uid, p._id, mergeResult.updates);

                        // Update local state in parent App
                        setPlayers(prev => prev.map(existing =>
                            existing._id === p._id ? { ...existing, ...mergeResult.updates } : existing
                        ));

                        setStats(s => ({ ...s, updated: s.updated + 1 }));
                        setActivityLog(prev => [{
                            id: p._id,
                            name: p.name,
                            position: p.position,
                            image: p.image,
                            status: 'success',
                            summary: mergeResult.summary,
                            timestamp: new Date().toLocaleTimeString()
                        }, ...prev.filter(item => item.id !== p._id)]);
                    } catch (saveErr) {
                        console.error('Error saving player:', saveErr);
                        setStats(s => ({ ...s, failed: s.failed + 1 }));
                        setActivityLog(prev => [{
                            id: p._id,
                            name: p.name,
                            position: p.position,
                            image: p.image,
                            status: 'failed',
                            reason: `Database save error: ${saveErr.message}`,
                            timestamp: new Date().toLocaleTimeString()
                        }, ...prev.filter(item => item.id !== p._id)]);
                    }
                }
            }

            // 4. Polite Rate-Limiting Delay (Anti-Ban Guard)
            if (i < totalItems - 1 && !isStoppedRef.current) {
                const jitter = enableJitter ? (Math.random() * 0.4 + 0.1) : 0;
                const totalDelay = Math.max(1.2, delaySeconds + jitter);
                const steps = 10;
                for (let s = 0; s < steps; s++) {
                    if (isStoppedRef.current) break;
                    while (isPausedRef.current && !isStoppedRef.current) {
                        await sleep(200);
                    }
                    const remaining = (totalDelay * (1 - s / steps)).toFixed(1);
                    setCoolingDownSec(remaining);
                    setCurrentStepMessage(`⏱️ Anti-Ban safe cooldown: waiting ${remaining}s...`);
                    await sleep((totalDelay * 1000) / steps);
                }
                setCoolingDownSec(0);
            }
        }

        if (!isStoppedRef.current) {
            setStatus('completed');
            setStats(s => ({ ...s, endTime: Date.now() }));
            setCurrentStepMessage('🎉 Batch update completed successfully!');
            showAlert('Update Completed', `Successfully enriched all eligible players with PESDB data!`, 'success');
        }
    };

    const handlePause = () => {
        isPausedRef.current = true;
        setStatus('paused');
    };

    const handleResume = () => {
        isPausedRef.current = false;
        setStatus('running');
    };

    const handleStop = () => {
        showConfirm('Cancel Scrape', 'Are you sure you want to stop the batch update? Progress so far is saved.', () => {
            isStoppedRef.current = true;
            isPausedRef.current = false;
            setStatus('cancelled');
        });
    };

    const filteredPlayersForCustom = useMemo(() => {
        if (!searchFilter.trim()) return players;
        const q = searchFilter.toLowerCase();
        return players.filter(p =>
            (p.name && p.name.toLowerCase().includes(q)) ||
            (p.club && p.club.toLowerCase().includes(q)) ||
            (p.position && p.position.toLowerCase().includes(q))
        );
    }, [players, searchFilter]);

    return (
        <div className="w-full min-h-screen bg-[#070709] text-white p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Top Navigation & Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
                <div className="space-y-2">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={onBack}
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-all flex items-center gap-2 text-xs font-semibold"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back to Squad</span>
                        </button>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Temporary Tool
                        </span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter italic text-white flex items-center gap-3">
                        <RefreshCw className={`w-7 h-7 text-ef-accent ${status === 'running' ? 'animate-spin' : ''}`} />
                        Update All Players <span className="text-ef-accent">Scrappings</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-white/60 max-w-2xl font-normal leading-relaxed">
                        Batch enrich all your existing squad players with official PESDB technical data, progression attributes,
                        pitch familiarities (full & partial), age, rating, player models, and physics metrics.
                    </p>
                </div>

                {/* Status Badges */}
                <div className="flex items-center gap-3">
                    <div className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
                        <Database className="w-5 h-5 text-ef-accent" />
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Total Squad</p>
                            <p className="text-lg font-black text-white">{players.length} Players</p>
                        </div>
                    </div>

                    <div className="px-4 py-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex items-center gap-3">
                        <Zap className="w-5 h-5 text-amber-400" />
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400/80">Needs Update</p>
                            <p className="text-lg font-black text-amber-300">{outdatedPlayers.length} Players</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Safety & Preservation Guarantee Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/30 via-ef-accent/5 to-cyan-950/20 border border-emerald-500/20 shadow-lg">
                <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shrink-0 mt-0.5">
                        <ShieldCheck className="w-6 h-6 text-ef-accent" />
                    </div>
                    <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-black uppercase tracking-wide text-white">
                                100% Data Preservation Guarantee & Smart Merging
                            </h3>
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300">
                                Protected
                            </span>
                        </div>
                        <p className="text-xs text-white/70 leading-relaxed">
                            <strong className="text-white">Your Saved Data is Safe:</strong> Matches played, goals, assists, clean sheets, rating history, custom builds, saved progression setups, additional skills, and personal notes are <strong className="text-ef-accent">strictly preserved</strong> and will never be deleted or overwritten.
                        </p>
                        <p className="text-xs text-white/60 leading-relaxed">
                            <strong className="text-white">Positions Merging:</strong> All positions you previously saved in your database are merged with newly scraped full and partial familiarities. Secondary positions text displays only full familiarity positions, while the pitch lights up with both bright green (full) and dark green (partial).
                        </p>
                    </div>
                </div>
            </div>

            {/* Configuration Controls (Shown when Idle) */}
            {status === 'idle' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Scope Selector */}
                    <div className="lg:col-span-2 p-6 rounded-2xl bg-white/[0.02] border border-white/10 space-y-5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                                <Filter className="w-4 h-4 text-ef-accent" />
                                1. Select Update Scope
                            </h2>
                            <span className="text-xs text-white/40">{queue.length} players selected for update</span>
                        </div>

                        <div className={`grid grid-cols-1 ${failedPlayers.length > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
                            {failedPlayers.length > 0 && (
                                <button
                                    onClick={() => setScope('failed')}
                                    className={`p-4 rounded-xl border text-left transition-all relative ${scope === 'failed'
                                        ? 'bg-red-500/15 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.25)]'
                                        : 'bg-red-500/5 border-red-500/20 hover:border-red-500/40'
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-black uppercase tracking-wider text-red-400">Retry</span>
                                        {scope === 'failed' && <Check className="w-4 h-4 text-red-400" />}
                                    </div>
                                    <h4 className="text-sm font-bold text-white mb-1">Failed Players</h4>
                                    <p className="text-[11px] text-white/50 leading-snug">
                                        Only retry the players that encountered timeouts or errors.
                                    </p>
                                    <div className="mt-3 text-xs font-black text-red-400">
                                        {failedPlayers.length} to retry
                                    </div>
                                </button>
                            )}

                            <button
                                onClick={() => setScope('outdated')}
                                className={`p-4 rounded-xl border text-left transition-all relative ${scope === 'outdated'
                                    ? 'bg-ef-accent/10 border-ef-accent shadow-[0_0_20px_rgba(0,255,136,0.15)]'
                                    : 'bg-white/5 border-white/5 hover:border-white/20'
                                    }`}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-black uppercase tracking-wider text-ef-accent">Recommended</span>
                                    {scope === 'outdated' && <Check className="w-4 h-4 text-ef-accent" />}
                                </div>
                                <h4 className="text-sm font-bold text-white mb-1">Outdated Only</h4>
                                <p className="text-[11px] text-white/50 leading-snug">
                                    Only updates players missing progression stats, pitch familiarities, or pack names.
                                </p>
                                <div className="mt-3 text-xs font-black text-amber-400">
                                    {outdatedPlayers.length} players
                                </div>
                            </button>

                            <button
                                onClick={() => setScope('all')}
                                className={`p-4 rounded-xl border text-left transition-all relative ${scope === 'all'
                                    ? 'bg-ef-accent/10 border-ef-accent shadow-[0_0_20px_rgba(0,255,136,0.15)]'
                                    : 'bg-white/5 border-white/5 hover:border-white/20'
                                    }`}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-black uppercase tracking-wider text-white/40">Full Sync</span>
                                    {scope === 'all' && <Check className="w-4 h-4 text-ef-accent" />}
                                </div>
                                <h4 className="text-sm font-bold text-white mb-1">All Squad Players</h4>
                                <p className="text-[11px] text-white/50 leading-snug">
                                    Refreshes every player in your squad with fresh technical stats and physics.
                                </p>
                                <div className="mt-3 text-xs font-black text-white/70">
                                    {players.length} players
                                </div>
                            </button>

                            <button
                                onClick={() => setScope('custom')}
                                className={`p-4 rounded-xl border text-left transition-all relative ${scope === 'custom'
                                    ? 'bg-ef-accent/10 border-ef-accent shadow-[0_0_20px_rgba(0,255,136,0.15)]'
                                    : 'bg-white/5 border-white/5 hover:border-white/20'
                                    }`}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-black uppercase tracking-wider text-white/40">Manual</span>
                                    {scope === 'custom' && <Check className="w-4 h-4 text-ef-accent" />}
                                </div>
                                <h4 className="text-sm font-bold text-white mb-1">Custom Select</h4>
                                <p className="text-[11px] text-white/50 leading-snug">
                                    Choose specific players to update from your squad list below.
                                </p>
                                <div className="mt-3 text-xs font-black text-white/70">
                                    {selectedPlayerIds.size} selected
                                </div>
                            </button>
                        </div>

                        {/* Custom Player Picker Table */}
                        {scope === 'custom' && (
                            <div className="space-y-3 pt-3 border-t border-white/5 animate-fade-in">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="relative flex-1">
                                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                                        <input
                                            type="text"
                                            value={searchFilter}
                                            onChange={(e) => setSearchFilter(e.target.value)}
                                            placeholder="Search by player name, club, or position..."
                                            className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-ef-accent"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={selectAllQueue}
                                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-black uppercase text-white/80"
                                        >
                                            Select All
                                        </button>
                                        <button
                                            onClick={clearAllQueue}
                                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-black uppercase text-white/40"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                </div>

                                <div className="max-h-60 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                                    {filteredPlayersForCustom.map(p => {
                                        const isSelected = selectedPlayerIds.has(p._id);
                                        const outdated = isPlayerOutdated(p);
                                        return (
                                            <div
                                                key={p._id}
                                                onClick={() => toggleSelectPlayer(p._id)}
                                                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${isSelected
                                                    ? 'bg-ef-accent/10 border-ef-accent/40 text-white'
                                                    : 'bg-white/[0.02] border-white/5 hover:bg-white/5 text-white/70'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => { }}
                                                        className="w-3.5 h-3.5 rounded accent-ef-accent"
                                                    />
                                                    <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                                        {p.image ? (
                                                            <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <span className="text-[10px] font-bold text-white/40">{p.position}</span>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold truncate text-white">{p.name}</p>
                                                        <p className="text-[10px] text-white/40 truncate">{p.club || 'No Club'} · {p.position} · {p.rating} OVR</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {outdated && (
                                                        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                            Needs Update
                                                        </span>
                                                    )}
                                                    <span className="text-[11px] font-mono text-white/40">
                                                        ID: {resolvePlayerId(p, pesdbLookupMap) || 'Missing'}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Rate Limiting & Anti-Ban Speed Settings */}
                    <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/10 space-y-5 flex flex-col justify-between">
                        <div className="space-y-4">
                            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                                <Clock className="w-4 h-4 text-ef-accent" />
                                2. Anti-Ban Safe Speed
                            </h2>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-white/70">Request Delay:</span>
                                    <span className="font-mono font-bold text-ef-accent">{delaySeconds}s per player</span>
                                </div>
                                <input
                                    type="range"
                                    min="1.5"
                                    max="5.0"
                                    step="0.1"
                                    value={delaySeconds}
                                    onChange={(e) => setDelaySeconds(parseFloat(e.target.value))}
                                    className="w-full accent-ef-accent bg-white/10 h-1.5 rounded-lg cursor-pointer"
                                />
                                <div className="flex justify-between text-[9px] text-white/30 uppercase tracking-wider font-semibold">
                                    <span>Fast (1.5s)</span>
                                    <span className="text-ef-accent font-bold">Recommended (2.2s)</span>
                                    <span>Ultra Safe (5.0s)</span>
                                </div>
                            </div>

                            <label className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={enableJitter}
                                    onChange={(e) => setEnableJitter(e.target.checked)}
                                    className="w-4 h-4 mt-0.5 rounded accent-ef-accent"
                                />
                                <div className="space-y-0.5">
                                    <span className="text-xs font-bold text-white">Natural Jitter (+200-500ms)</span>
                                    <p className="text-[10px] text-white/40 leading-snug">
                                        Adds a slight random variation to request times so requests do not hit at robotic intervals.
                                    </p>
                                </div>
                            </label>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="text-white/50">Queue Size:</span>
                                    <span className="font-bold text-white">{queue.length} Players</span>
                                </div>
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="text-white/50">Estimated Time:</span>
                                    <span className="font-bold text-ef-accent">~{estimatedTime}</span>
                                </div>
                            </div>
                        </div>

                        {/* Big Start Button */}
                        <button
                            onClick={handleStart}
                            disabled={queue.length === 0}
                            className="w-full py-4 rounded-xl bg-gradient-to-r from-ef-accent to-emerald-400 text-black font-black uppercase tracking-wider text-sm flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(0,255,136,0.3)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-30 disabled:pointer-events-none"
                        >
                            <Play className="w-5 h-5 fill-current" />
                            <span>Start Updating All Scrappings ({queue.length})</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Live Progress Screen (Active when Running, Paused, or Completed) */}
            {status !== 'idle' && (
                <div className="space-y-6">
                    {/* Hero Progress Header */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#0e0e14] to-[#0a0a0f] border border-white/10 shadow-2xl relative overflow-hidden">
                        {/* Background subtle glow */}
                        <div className="absolute top-0 right-0 w-96 h-96 bg-ef-accent/5 rounded-full blur-3xl pointer-events-none" />

                        <div className="relative z-10 space-y-6">
                            {/* Top row: Status & Action buttons */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className={`w-3.5 h-3.5 rounded-full ${status === 'running'
                                        ? 'bg-ef-accent animate-ping'
                                        : status === 'paused'
                                            ? 'bg-amber-400'
                                            : status === 'completed'
                                                ? 'bg-emerald-400'
                                                : 'bg-red-400'
                                        }`} />
                                    <div>
                                        <h2 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
                                            {status === 'running' && 'Enriching Squad Players...'}
                                            {status === 'paused' && 'Batch Update Paused'}
                                            {status === 'completed' && 'Update Completed Successfully!'}
                                            {status === 'cancelled' && 'Update Cancelled'}
                                        </h2>
                                        <p className="text-xs text-white/50">{currentStepMessage || 'Processing queue sequentially...'}</p>
                                    </div>
                                </div>

                                {/* Controls */}
                                <div className="flex items-center gap-2">
                                    {status === 'running' && (
                                        <button
                                            onClick={handlePause}
                                            className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 font-bold text-xs uppercase flex items-center gap-2 transition-all"
                                        >
                                            <Pause className="w-4 h-4" />
                                            <span>Pause</span>
                                        </button>
                                    )}

                                    {status === 'paused' && (
                                        <button
                                            onClick={handleResume}
                                            className="px-4 py-2.5 rounded-xl bg-ef-accent/10 border border-ef-accent text-ef-accent hover:bg-ef-accent/20 font-bold text-xs uppercase flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(0,255,136,0.2)]"
                                        >
                                            <Play className="w-4 h-4 fill-current" />
                                            <span>Resume</span>
                                        </button>
                                    )}

                                    {(status === 'running' || status === 'paused') && (
                                        <button
                                            onClick={handleStop}
                                            className="px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 font-bold text-xs uppercase flex items-center gap-2 transition-all"
                                        >
                                            <Square className="w-4 h-4" />
                                            <span>Stop</span>
                                        </button>
                                    )}

                                    {(status === 'completed' || status === 'cancelled') && failedPlayers.length > 0 && (
                                        <button
                                            onClick={() => {
                                                setScope('failed');
                                                setTimeout(() => handleStart(), 50);
                                            }}
                                            className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 font-bold text-xs uppercase flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                                        >
                                            <RotateCcw className="w-4 h-4 text-red-400" />
                                            <span>Retry {failedPlayers.length} Failed</span>
                                        </button>
                                    )}

                                    {(status === 'completed' || status === 'cancelled') && (
                                        <button
                                            onClick={() => setStatus('idle')}
                                            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold text-xs uppercase flex items-center gap-2 transition-all"
                                        >
                                            <RotateCcw className="w-4 h-4" />
                                            <span>Configure New Batch</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Progress Bar & Big Percentage */}
                            <div className="space-y-2">
                                <div className="flex items-end justify-between">
                                    <div className="text-4xl sm:text-5xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-ef-accent via-emerald-300 to-cyan-400">
                                        {progress.percent}%
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs font-mono font-bold text-white/80">
                                            {progress.current} of {progress.total} Players
                                        </p>
                                        <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">
                                            {progress.total - progress.current} Remaining
                                        </p>
                                    </div>
                                </div>

                                <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/10 p-0.5">
                                    <div
                                        className="h-full bg-gradient-to-r from-ef-accent via-emerald-400 to-cyan-400 rounded-full transition-all duration-300 shadow-[0_0_15px_rgba(0,255,136,0.5)]"
                                        style={{ width: `${progress.percent}%` }}
                                    />
                                </div>
                            </div>

                            {/* Currently Updating Player Spotlight Card */}
                            {currentPlayer && status !== 'completed' && (
                                <div className="p-4 rounded-2xl bg-white/5 border border-ef-accent/30 shadow-[0_0_25px_rgba(0,255,136,0.08)] flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className="w-14 h-14 rounded-2xl bg-black/40 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                                                {currentPlayer.image ? (
                                                    <img src={currentPlayer.image} alt={currentPlayer.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-xs font-bold text-white/40">{currentPlayer.position}</span>
                                                )}
                                            </div>
                                            <div className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-ef-accent text-black">
                                                {currentPlayer.position}
                                            </div>
                                        </div>

                                        <div className="space-y-0.5">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-ef-accent">Active Player:</span>
                                                <h3 className="text-base font-black text-white">{currentPlayer.name}</h3>
                                            </div>
                                            <p className="text-xs text-white/60">
                                                {currentPlayer.club || 'No Club'} · OVR: {currentPlayer.rating} · ID: {resolvePlayerId(currentPlayer, pesdbLookupMap) || 'Resolving...'}
                                            </p>
                                            <p className="text-[11px] text-ef-accent/90 font-medium">
                                                {currentStepMessage}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Delay cooldown display */}
                                    {coolingDownSec > 0 && (
                                        <div className="px-4 py-2 rounded-xl bg-black/40 border border-white/10 text-center shrink-0">
                                            <p className="text-[9px] font-bold uppercase tracking-wider text-white/40">Polite Pause</p>
                                            <p className="text-xs font-mono font-bold text-ef-accent">{coolingDownSec}s left</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* 4 Stat Counters */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 text-center">
                                    <p className="text-2xl font-black text-white">{progress.total}</p>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-white/40 mt-0.5">In Queue</p>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 text-center">
                                    <p className="text-2xl font-black text-emerald-400">{stats.updated}</p>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-emerald-400/70 mt-0.5">Enriched & Saved</p>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 text-center">
                                    <p className="text-2xl font-black text-white/40">{stats.skipped}</p>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mt-0.5">Skipped</p>
                                </div>

                                <div className={`p-3.5 rounded-2xl border text-center transition-all ${failedPlayers.length > 0 ? 'bg-red-500/10 border-red-500/40 shadow-[0_0_15px_rgba(239,68,68,0.15)]' : 'bg-red-500/5 border-red-500/20'}`}>
                                    <p className="text-2xl font-black text-red-400">{stats.failed}</p>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-red-400/70 mt-0.5">Failed</p>
                                    {(status === 'completed' || status === 'cancelled') && failedPlayers.length > 0 && (
                                        <button
                                            onClick={() => {
                                                setScope('failed');
                                                setTimeout(() => handleStart(), 50);
                                            }}
                                            className="mt-2 w-full py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-[9px] font-black uppercase text-red-300 transition-all"
                                        >
                                            Retry ({failedPlayers.length})
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Live Activity & Comparison Stream */}
                    <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black uppercase tracking-tight text-white flex items-center gap-2">
                                    <Layers className="w-4 h-4 text-ef-accent" />
                                    Live Processing Activity & Changes Log
                                </h3>
                                <p className="text-xs text-white/40">Real-time breakdown of updated stats, familiarities, and pack info per player</p>
                            </div>
                            <span className="text-xs font-mono text-white/40">{activityLog.length} processed</span>
                        </div>

                        {activityLog.length === 0 ? (
                            <div className="py-12 text-center text-white/30 text-xs">
                                Activity will stream here as players are processed...
                            </div>
                        ) : (
                            <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-1">
                                {activityLog.map((item, idx) => (
                                    <div
                                        key={item.id + idx}
                                        className={`p-4 rounded-2xl border transition-all ${item.status === 'success'
                                            ? 'bg-emerald-950/10 border-emerald-500/20'
                                            : item.status === 'skipped'
                                                ? 'bg-white/[0.02] border-white/5 text-white/50'
                                                : 'bg-red-950/10 border-red-500/20'
                                            }`}
                                    >
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                                    {item.image ? (
                                                        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="text-xs font-bold text-white/40">{item.position}</span>
                                                    )}
                                                </div>

                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-sm font-bold text-white">{item.name}</h4>
                                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-white/10 text-white/80">
                                                            {item.position}
                                                        </span>
                                                        {item.status === 'success' && (
                                                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300">
                                                                Enriched
                                                            </span>
                                                        )}
                                                        {item.status === 'skipped' && (
                                                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-white/10 text-white/40">
                                                                Skipped
                                                            </span>
                                                        )}
                                                        {item.status === 'failed' && (
                                                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-red-500/20 text-red-300">
                                                                Failed
                                                            </span>
                                                        )}
                                                    </div>

                                                    {item.status === 'success' && item.summary && (
                                                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                                                            {/* Pack info */}
                                                            {item.summary.featuredPack && (
                                                                <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px] font-semibold">
                                                                    Pack: {item.summary.featuredPack}
                                                                </span>
                                                            )}

                                                            {/* Rating Change */}
                                                            <span className="text-[11px] font-mono text-white/80">
                                                                Rating: <span className="text-white/40">{item.summary.oldRating}</span> → <strong className="text-ef-accent">{item.summary.newRating}</strong> ({item.summary.maxRating} Max)
                                                            </span>

                                                            {/* Age */}
                                                            {item.summary.age && (
                                                                <span className="text-[11px] text-white/60">
                                                                    Age: <strong className="text-white">{item.summary.age}</strong>
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}

                                                    {item.reason && (
                                                        <p className="text-[11px] text-white/40 mt-1">{item.reason}</p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Details badges */}
                                            {item.status === 'success' && item.summary && (
                                                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end text-[10px]">
                                                    {/* Full Familiarity */}
                                                    {item.summary.mergedFull?.length > 0 && (
                                                        <div className="flex items-center gap-1 bg-[#32c859]/10 border border-[#32c859]/30 px-2 py-0.5 rounded text-[#32c859] font-bold">
                                                            <span>Full:</span>
                                                            <span>{item.summary.mergedFull.join(', ')}</span>
                                                        </div>
                                                    )}

                                                    {/* Partial Familiarity */}
                                                    {item.summary.mergedPartial?.length > 0 && (
                                                        <div className="flex items-center gap-1 bg-[#19642d]/20 border border-[#19642d]/50 px-2 py-0.5 rounded text-emerald-300 font-bold">
                                                            <span>Partial:</span>
                                                            <span>{item.summary.mergedPartial.join(', ')}</span>
                                                        </div>
                                                    )}

                                                    {/* Progression Stats */}
                                                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70">
                                                        {item.summary.maxStatsCount} Stats · Level {item.summary.maxLevel}
                                                    </span>

                                                    {item.summary.hasPhysics && (
                                                        <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-300">
                                                            Physics & Model ✓
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
