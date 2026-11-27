import { useState, useEffect, useMemo } from 'react';
import { 
    Search, 
    Plus, 
    Edit2, 
    Trash2, 
    X, 
    Filter, 
    User, 
    Check, 
    Sparkles, 
    ArrowLeft,
    MoreVertical
} from 'lucide-react';
import { 
    getManagers, 
    fetchManagers,
    saveManager, 
    deleteManager, 
    getActiveManagerId,
    setActiveManagerId,
    fetchActiveManagerId,
    OFFICIAL_PLAYSTYLES, 
    MANAGER_BOOSTER_STATS, 
    getPlaystyleColor 
} from '../services/managerService';

export default function ManagersView({ onBack, user, showAlert, showConfirm }) {
    const [managers, setManagers] = useState(() => getManagers());
    const [activeManagerId, setActiveManagerIdState] = useState(() => getActiveManagerId());
    const [openMenuId, setOpenMenuId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPlaystyleFilter, setSelectedPlaystyleFilter] = useState('ALL');
    const [showFiltersModal, setShowFiltersModal] = useState(false);
    
    // Modal state for Add / Edit
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingManager, setEditingManager] = useState(null);

    // Form fields
    const [formName, setFormName] = useState('');
    const [formImage, setFormImage] = useState('');
    const [formBooster1Stat, setFormBooster1Stat] = useState('');
    const [formBooster1Value, setFormBooster1Value] = useState(1);
    const [formBooster2Stat, setFormBooster2Stat] = useState('');
    const [formBooster2Value, setFormBooster2Value] = useState(1);
    const [formPlaystyles, setFormPlaystyles] = useState({});

    // Load managers from storage & sync with Firestore DB
    const loadManagers = async () => {
        const cached = getManagers();
        setManagers(cached);
        if (user?.uid) {
            try {
                const cloudList = await fetchManagers(user.uid);
                if (cloudList && cloudList.length > 0) {
                    setManagers(cloudList);
                }
            } catch (err) {
                console.error("Failed to sync managers from Firestore:", err);
            }
        }
    };

    useEffect(() => {
        loadManagers();
        if (user?.uid) {
            fetchActiveManagerId(user.uid).then(id => {
                if (id) setActiveManagerIdState(id);
            }).catch(console.error);
        }
        const handleUpdate = () => {
            setManagers(getManagers());
            setActiveManagerIdState(getActiveManagerId());
        };
        const handleActiveUpdate = (e) => {
            setActiveManagerIdState(e?.detail || getActiveManagerId());
        };
        const handleOutsideClick = () => setOpenMenuId(null);

        window.addEventListener('ef-managers-updated', handleUpdate);
        window.addEventListener('ef-active-manager-updated', handleActiveUpdate);
        window.addEventListener('click', handleOutsideClick);

        return () => {
            window.removeEventListener('ef-managers-updated', handleUpdate);
            window.removeEventListener('ef-active-manager-updated', handleActiveUpdate);
            window.removeEventListener('click', handleOutsideClick);
        };
    }, [user?.uid]);

    // Handle Set as Active Manager
    const handleSetAsActive = async (manager) => {
        try {
            await setActiveManagerId(manager.id, user?.uid);
            setActiveManagerIdState(manager.id);
            setOpenMenuId(null);
            if (showAlert) showAlert(`"${manager.name}" set as your Active Manager`);
        } catch (err) {
            console.error('Error setting active manager:', err);
        }
    };

    // Open Modal for Add
    const handleOpenAdd = () => {
        setEditingManager(null);
        setFormName('');
        setFormImage('');
        setFormBooster1Stat('');
        setFormBooster1Value(1);
        setFormBooster2Stat('');
        setFormBooster2Value(1);
        setFormPlaystyles({});
        setIsModalOpen(true);
    };

    // Open Modal for Edit
    const handleOpenEdit = (m) => {
        setEditingManager(m);
        setFormName(m.name || '');
        setFormImage(m.image || '');
        
        const b1 = m.boosters?.[0];
        const b2 = m.boosters?.[1];
        setFormBooster1Stat(b1?.stat || '');
        setFormBooster1Value(b1?.value || 1);
        setFormBooster2Stat(b2?.stat || '');
        setFormBooster2Value(b2?.value || 1);

        setFormPlaystyles({ ...(m.playstyles || {}) });
        setIsModalOpen(true);
    };

    // Handle Form Save
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            if (showAlert) showAlert('Please enter a manager name');
            return;
        }

        // Build boosters array
        const boosters = [];
        if (formBooster1Stat) {
            const statDef = MANAGER_BOOSTER_STATS.find(s => s.key === formBooster1Stat);
            boosters.push({
                stat: formBooster1Stat,
                label: statDef ? statDef.label : formBooster1Stat,
                value: Number(formBooster1Value) || 1
            });
        }
        if (formBooster2Stat) {
            const statDef = MANAGER_BOOSTER_STATS.find(s => s.key === formBooster2Stat);
            boosters.push({
                stat: formBooster2Stat,
                label: statDef ? statDef.label : formBooster2Stat,
                value: Number(formBooster2Value) || 1
            });
        }

        // Build playstyles object (fill missing with default 60)
        const finalPlaystyles = {};
        OFFICIAL_PLAYSTYLES.forEach(style => {
            const userVal = formPlaystyles[style];
            if (userVal !== undefined && userVal !== null && String(userVal).trim() !== '') {
                finalPlaystyles[style] = Number(userVal);
            } else {
                finalPlaystyles[style] = 60; // default for unfilled
            }
        });

        const newManager = {
            id: editingManager?.id,
            name: formName.trim(),
            image: formImage.trim(),
            boosters,
            playstyles: finalPlaystyles
        };

        try {
            await saveManager(newManager, user?.uid);
            setIsModalOpen(false);
            if (showAlert) showAlert(editingManager ? 'Manager updated in database' : 'Manager saved to database');
        } catch (err) {
            console.error('Save manager error:', err);
            setIsModalOpen(false);
            if (showAlert) showAlert('Manager saved locally (check network for cloud)');
        }
    };

    // Handle Delete
    const handleDelete = (id, name) => {
        const doDelete = async () => {
            try {
                await deleteManager(id, user?.uid);
                if (showAlert) showAlert(`Manager "${name}" deleted from database`);
            } catch (err) {
                console.error('Delete manager error:', err);
                if (showAlert) showAlert(`Manager "${name}" deleted`);
            }
        };

        if (showConfirm) {
            showConfirm(`Are you sure you want to delete "${name}"?`, doDelete);
        } else if (window.confirm(`Are you sure you want to delete "${name}"?`)) {
            doDelete();
        }
    };

    // Filter and Search
    const filteredManagers = useMemo(() => {
        return managers.filter(m => {
            // Search text
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase().trim();
                const nameMatch = m.name?.toLowerCase().includes(query);
                const boosterMatch = m.boosters?.some(b => 
                    b.label?.toLowerCase().includes(query) || b.stat?.toLowerCase().includes(query)
                );
                if (!nameMatch && !boosterMatch) return false;
            }

            // Playstyle filter
            if (selectedPlaystyleFilter !== 'ALL') {
                const rating = m.playstyles?.[selectedPlaystyleFilter] || 0;
                if (rating < 85) return false; // Filter for high ratings in this playstyle
            }

            return true;
        });
    }, [managers, searchQuery, selectedPlaystyleFilter]);

    return (
        <div className="w-full max-w-7xl mx-auto pb-16 px-2 sm:px-4 text-white">
            {/* Top Navigation & Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                    {onBack && (
                        <button
                            onClick={onBack}
                            className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-white/70 hover:text-white"
                            title="Back"
                        >
                            <ArrowLeft size={18} />
                        </button>
                    )}
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                            <span>Managers</span>
                            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                                {filteredManagers.length}
                            </span>
                        </h1>
                        <p className="text-xs text-white/40">
                            Configure manager proficiency and boosters for your squad
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                    {/* Search Bar */}
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={15} />
                        <input
                            type="text"
                            placeholder="Search..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-[#141622] border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-500/50 transition-colors"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {/* Filters Dropdown */}
                    <div className="relative">
                        <select
                            value={selectedPlaystyleFilter}
                            onChange={(e) => setSelectedPlaystyleFilter(e.target.value)}
                            className="bg-[#141622] border border-white/10 rounded-xl px-3 py-2 text-xs text-white/80 focus:outline-none focus:border-cyan-500/50 cursor-pointer appearance-none pr-8"
                        >
                            <option value="ALL">All Playstyles</option>
                            {OFFICIAL_PLAYSTYLES.map(p => (
                                <option key={p} value={p}>{p} (85+)</option>
                            ))}
                        </select>
                        <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" size={12} />
                    </div>

                    {/* Add Manager Button */}
                    <button
                        onClick={handleOpenAdd}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xs shadow-lg shadow-cyan-500/20 active:scale-95 transition-all"
                    >
                        <Plus size={15} className="stroke-[3]" />
                        <span>Add Manager</span>
                    </button>
                </div>
            </div>

            {/* Managers Card Grid (Matches eFHUB UI) */}
            {filteredManagers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-[#12141e]/50 border border-white/5 rounded-3xl text-center">
                    <User size={48} className="text-white/20 mb-3" />
                    <h3 className="text-base font-bold text-white mb-1">No managers found</h3>
                    <p className="text-xs text-white/40 mb-4 max-w-sm">
                        {searchQuery ? 'Try clearing your search or filters.' : 'Add your first manager using the Add Manager button above.'}
                    </p>
                    <button
                        onClick={handleOpenAdd}
                        className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-400 font-bold text-xs hover:bg-cyan-500/30 transition-colors"
                    >
                        + Add Manager
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredManagers.map((manager) => {
                        const isActive = manager.id === activeManagerId;
                        return (
                            <div
                                key={manager.id}
                                className={`bg-[#12141f] border ${isActive ? 'border-cyan-400 shadow-lg shadow-cyan-500/15 ring-1 ring-cyan-400/30' : 'border-white/10 hover:border-cyan-500/30'} rounded-2xl p-4 flex flex-col justify-between shadow-lg transition-all relative`}
                            >
                                {/* Card Top: Photo, Name, Boosters, 3-dots menu */}
                                <div>
                                    <div className="flex items-start gap-3 mb-4">
                                        {/* Manager Photo with Booster Badge underneath */}
                                        <div className="relative flex-shrink-0">
                                            <div className="w-14 h-14 rounded-2xl bg-[#1c2030] border border-white/15 overflow-hidden flex items-center justify-center shadow-md">
                                                {manager.image ? (
                                                    <img
                                                        src={manager.image}
                                                        alt={manager.name}
                                                        className="w-full h-full object-cover object-top"
                                                        onError={(e) => {
                                                            e.target.style.display = 'none';
                                                            e.target.parentElement.classList.add('flex', 'items-center', 'justify-center');
                                                        }}
                                                    />
                                                ) : (
                                                    <User size={24} className="text-white/40" />
                                                )}
                                            </div>
                                            {/* eFHUB Style Double Booster Badge on Avatar */}
                                            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 flex items-center justify-center bg-[#0d0f17] border border-cyan-400/40 rounded-full px-1.5 py-0.5 shadow-sm">
                                                <div className="flex items-center gap-0.5">
                                                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 flex items-center justify-center text-[7px] font-black text-black">
                                                        e
                                                    </div>
                                                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 flex items-center justify-center text-[7px] font-black text-black">
                                                        e
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Name & Boosters */}
                                        <div className="flex-1 min-w-0 pr-1">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-1.5 min-w-0 pr-1">
                                                    <h3 className="font-bold text-white text-sm truncate" title={manager.name}>
                                                        {manager.name}
                                                    </h3>
                                                    {isActive && (
                                                        <span className="px-1.5 py-0.5 rounded-md bg-cyan-400 text-black text-[9px] font-black uppercase tracking-wider flex-shrink-0 shadow-sm">
                                                            Active
                                                        </span>
                                                    )}
                                                </div>

                                                {/* 3-dots Menu Button */}
                                                <div className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenMenuId(openMenuId === manager.id ? null : manager.id)}
                                                        className={`p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors ${
                                                            openMenuId === manager.id ? 'bg-white/10 text-white' : ''
                                                        }`}
                                                        title="Options"
                                                    >
                                                        <MoreVertical size={16} />
                                                    </button>

                                                    {/* 3-dots Dropdown Popup Menu */}
                                                    {openMenuId === manager.id && (
                                                        <div className="absolute right-0 top-full mt-1 w-52 bg-[#171926] border border-white/15 rounded-xl shadow-2xl py-1 z-30 animate-fade-in text-xs font-semibold">
                                                            {/* Option 1: Choose as Active Manager */}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSetAsActive(manager)}
                                                                className={`w-full px-3 py-2 text-left flex items-center gap-2.5 hover:bg-cyan-500/15 transition-colors ${
                                                                    isActive ? 'text-cyan-400 font-bold' : 'text-white/80 hover:text-cyan-400'
                                                                }`}
                                                            >
                                                                <Check size={14} className={isActive ? 'text-cyan-400 stroke-[3]' : 'text-white/40'} />
                                                                <span>{isActive ? 'Active Manager (Selected)' : 'Choose as active manager'}</span>
                                                            </button>

                                                            <div className="my-1 border-t border-white/10" />

                                                            {/* Option 2: Edit */}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenMenuId(null);
                                                                    handleOpenEdit(manager);
                                                                }}
                                                                className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-white/80 hover:text-white hover:bg-white/5 transition-colors"
                                                            >
                                                                <Edit2 size={13} className="text-white/50" />
                                                                <span>Edit</span>
                                                            </button>

                                                            {/* Option 3: Delete */}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenMenuId(null);
                                                                    handleDelete(manager.id, manager.name);
                                                                }}
                                                                className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                                                            >
                                                                <Trash2 size={13} className="text-rose-400" />
                                                                <span>Delete</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Booster Pills */}
                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                {manager.boosters && manager.boosters.length > 0 ? (
                                                    manager.boosters.map((b, idx) => (
                                                        <span
                                                            key={idx}
                                                            className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#162338] text-[#38bdf8] border border-[#38bdf8]/30 text-[10px] font-bold tracking-tight shadow-sm"
                                                        >
                                                            {b.label || b.stat} +{b.value || 1}
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="text-[10px] text-white/30 italic">No booster</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* 6 Playstyles List with Tier Badges & Progress Bars (eFHUB Style) */}
                                    <div className="space-y-2 mt-2 pt-2 border-t border-white/5">
                                        {OFFICIAL_PLAYSTYLES.map((style) => {
                                            const rating = manager.playstyles?.[style] ?? 60;
                                            const colors = getPlaystyleColor(rating);
                                            return (
                                                <div key={style} className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        {/* Rating Badge */}
                                                        <div className={`w-7 h-5 rounded flex items-center justify-center font-mono font-bold text-xs ${colors.bg} ${colors.text} ${colors.border} border`}>
                                                            {rating}
                                                        </div>
                                                        {/* Style Name */}
                                                        <span className={`text-xs font-semibold truncate ${colors.text}`}>
                                                            {style}
                                                        </span>
                                                    </div>
                                                    {/* Progress Bar */}
                                                    <div className="w-full h-1 bg-[#1a1d2c] rounded-full overflow-hidden mt-1">
                                                        <div
                                                            className={`h-full rounded-full transition-all ${colors.bar}`}
                                                            style={{ width: `${Math.min(100, Math.max(0, rating))}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ADD / EDIT MANAGER MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
                    <div 
                        className="bg-[#151722] border border-white/15 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl my-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-5 border-b border-white/10 bg-[#191c2b]">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                                    <Sparkles size={16} />
                                </div>
                                <div>
                                    <h2 className="font-black text-white text-base">
                                        {editingManager ? 'Edit Manager' : 'Add New Manager'}
                                    </h2>
                                    <p className="text-[11px] text-white/50">
                                        Set playstyle proficiencies and boosters
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Modal Form */}
                        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            {/* Manager Name & Image */}
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">
                                        Manager Name <span className="text-rose-400">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Mikel Arteta, Pep Guardiola"
                                        value={formName}
                                        onChange={(e) => setFormName(e.target.value)}
                                        className="w-full bg-[#10121a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-cyan-500 transition-colors"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">
                                        Manager Image Link (URL)
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="url"
                                            placeholder="https://.../manager.png (optional)"
                                            value={formImage}
                                            onChange={(e) => setFormImage(e.target.value)}
                                            className="flex-1 bg-[#10121a] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-cyan-500 transition-colors"
                                        />
                                        {/* Image Preview Box */}
                                        <div className="w-10 h-10 rounded-xl bg-[#1c2030] border border-white/15 overflow-hidden flex items-center justify-center flex-shrink-0">
                                            {formImage ? (
                                                <img
                                                    src={formImage}
                                                    alt="Preview"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            ) : (
                                                <User size={18} className="text-white/30" />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Manager Boosters (Up to 2) */}
                            <div className="pt-2 border-t border-white/10">
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-[11px] font-bold text-white/70 uppercase tracking-wider">
                                        Manager Boosters (Up to 2)
                                    </label>
                                    <span className="text-[10px] text-cyan-400 font-mono font-bold">+1 to +2 per stat</span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {/* Booster Slot 1 */}
                                    <div className="bg-[#10121a] p-3 rounded-xl border border-white/10 space-y-2">
                                        <span className="text-[10px] font-black uppercase text-cyan-400">Booster Slot 1</span>
                                        <select
                                            value={formBooster1Stat}
                                            onChange={(e) => setFormBooster1Stat(e.target.value)}
                                            className="w-full bg-[#181a26] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
                                        >
                                            <option value="">None (Empty)</option>
                                            {MANAGER_BOOSTER_STATS.map(s => (
                                                <option key={s.key} value={s.key}>{s.label}</option>
                                            ))}
                                        </select>
                                        {formBooster1Stat && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-white/40">Boost Value:</span>
                                                <select
                                                    value={formBooster1Value}
                                                    onChange={(e) => setFormBooster1Value(Number(e.target.value))}
                                                    className="bg-[#181a26] border border-white/10 rounded px-2 py-0.5 text-xs text-cyan-400 font-bold"
                                                >
                                                    <option value={1}>+1</option>
                                                    <option value={2}>+2</option>
                                                </select>
                                            </div>
                                        )}
                                    </div>

                                    {/* Booster Slot 2 */}
                                    <div className="bg-[#10121a] p-3 rounded-xl border border-white/10 space-y-2">
                                        <span className="text-[10px] font-black uppercase text-cyan-400">Booster Slot 2</span>
                                        <select
                                            value={formBooster2Stat}
                                            onChange={(e) => setFormBooster2Stat(e.target.value)}
                                            className="w-full bg-[#181a26] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
                                        >
                                            <option value="">None (Empty)</option>
                                            {MANAGER_BOOSTER_STATS.map(s => (
                                                <option key={s.key} value={s.key}>{s.label}</option>
                                            ))}
                                        </select>
                                        {formBooster2Stat && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-white/40">Boost Value:</span>
                                                <select
                                                    value={formBooster2Value}
                                                    onChange={(e) => setFormBooster2Value(Number(e.target.value))}
                                                    className="bg-[#181a26] border border-white/10 rounded px-2 py-0.5 text-xs text-cyan-400 font-bold"
                                                >
                                                    <option value={1}>+1</option>
                                                    <option value={2}>+2</option>
                                                </select>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Manager Playstyles (Proficiency Ratings) */}
                            <div className="pt-2 border-t border-white/10">
                                <div className="mb-2.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[11px] font-bold text-white/70 uppercase tracking-wider">
                                            Playstyle Proficiencies
                                        </label>
                                        <span className="text-[10px] text-cyan-400 font-mono">Fill main playstyle (88-90)</span>
                                    </div>
                                    <p className="text-[10px] text-white/40 mt-0.5">
                                        You only need to enter ratings for the main 1 or 2 playstyles. Unfilled ones default to 60.
                                    </p>
                                </div>

                                <div className="space-y-2.5">
                                    {OFFICIAL_PLAYSTYLES.map((style) => {
                                        const currentVal = formPlaystyles[style] ?? '';
                                        return (
                                            <div
                                                key={style}
                                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-[#10121a] border border-white/5"
                                            >
                                                <span className="text-xs font-bold text-white truncate min-w-[140px]">
                                                    {style}
                                                </span>

                                                <div className="flex items-center gap-2">
                                                    {/* Quick Presets */}
                                                    <div className="flex items-center gap-1">
                                                        {[85, 88, 89, 90].map((preset) => (
                                                            <button
                                                                key={preset}
                                                                type="button"
                                                                onClick={() => {
                                                                    setFormPlaystyles(prev => ({
                                                                        ...prev,
                                                                        [style]: preset
                                                                    }));
                                                                }}
                                                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                                                    Number(currentVal) === preset
                                                                        ? 'bg-cyan-500 text-black font-black'
                                                                        : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                                                                }`}
                                                            >
                                                                {preset}
                                                            </button>
                                                        ))}
                                                    </div>

                                                    {/* Number Input */}
                                                    <input
                                                        type="number"
                                                        min="40"
                                                        max="99"
                                                        placeholder="60"
                                                        value={currentVal}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setFormPlaystyles(prev => ({
                                                                ...prev,
                                                                [style]: val === '' ? '' : Number(val)
                                                            }));
                                                        }}
                                                        className="w-16 bg-[#181a26] border border-white/10 rounded-lg px-2 py-1 text-xs text-center font-mono font-bold text-cyan-400 focus:outline-none focus:border-cyan-500"
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs font-bold transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xs shadow-lg shadow-cyan-500/20 active:scale-95 transition-all"
                                >
                                    {editingManager ? 'Update Manager' : 'Save Manager'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
