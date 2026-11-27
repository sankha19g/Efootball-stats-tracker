import { useState, useEffect } from 'react';
import { MoreVertical, Plus, Edit2, Smartphone, Trash2, X, Image as ImageIcon } from 'lucide-react';
import { getLinks, addLink, updateLink, deleteLink } from '../services/miscService';

const EMPTY_LINK = { name: '', url: '', icon: '' };

const LinksModal = ({ user, onClose, onAddApp, showAlert, showConfirm, isFullPage }) => {
    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);

    // Add / Edit Popup Modal state
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingLinkId, setEditingLinkId] = useState(null);
    const [formData, setFormData] = useState(EMPTY_LINK);
    const [saving, setSaving] = useState(false);
    const [iconError, setIconError] = useState(false);

    // 3-dots dropdown menu state
    const [openMenuId, setOpenMenuId] = useState(null);

    const fetchLinks = async () => {
        if (!user) {
            setLinks([]);
            setLoading(false);
            return;
        }

        try {
            const data = await getLinks(user.uid);
            setLinks(data);
        } catch (err) {
            console.error('Error fetching links:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLinks();
    }, [user]);

    // Close 3-dots menu on outside click & close menus/modals on Escape
    useEffect(() => {
        const handleOutsideClick = () => setOpenMenuId(null);
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setOpenMenuId(null);
                if (isFormModalOpen) closeFormModal();
            }
        };
        window.addEventListener('click', handleOutsideClick);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('click', handleOutsideClick);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isFormModalOpen]);

    const openAddModal = () => {
        setEditingLinkId(null);
        setFormData(EMPTY_LINK);
        setIconError(false);
        setOpenMenuId(null);
        setIsFormModalOpen(true);
    };

    const openEditModal = (link) => {
        setEditingLinkId(link.id);
        setFormData({
            name: link.name || '',
            url: link.url || '',
            icon: link.icon || ''
        });
        setIconError(false);
        setOpenMenuId(null);
        setIsFormModalOpen(true);
    };

    const closeFormModal = () => {
        setIsFormModalOpen(false);
        setEditingLinkId(null);
        setFormData(EMPTY_LINK);
        setIconError(false);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setIconError(false);
            setFormData(prev => ({ ...prev, icon: reader.result }));
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim() || !formData.url.trim() || !user || saving) return;

        let url = formData.url.trim();
        if (!/^https?:\/\//i.test(url)) {
            url = 'https://' + url;
        }

        const payload = {
            name: formData.name.trim(),
            url,
            icon: formData.icon?.trim() || null
        };

        setSaving(true);
        try {
            if (editingLinkId) {
                const updated = await updateLink(user.uid, editingLinkId, payload);
                setLinks(prev => prev.map(item => (item.id === editingLinkId ? { ...item, ...updated } : item)));
                if (showAlert) showAlert('Updated', `"${payload.name}" updated successfully.`, 'success');
            } else {
                const addedLink = await addLink(user.uid, payload);
                setLinks(prev => [addedLink, ...prev]);
                if (showAlert) showAlert('Added', `"${payload.name}" added to Quick Links.`, 'success');
            }
            closeFormModal();
        } catch (err) {
            console.error('Error saving link:', err);
            if (showAlert) showAlert('Error', 'Failed to save link.', 'danger');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (index, linkId) => {
        if (!user) return;
        setOpenMenuId(null);

        showConfirm('Delete Link', 'Are you sure you want to delete this link?', async () => {
            try {
                setLinks(prev => prev.filter((_, i) => i !== index));
                await deleteLink(user.uid, linkId);
            } catch (err) {
                console.error('Error deleting link:', err);
                fetchLinks();
                if (showAlert) showAlert('Error', 'Failed to delete link.', 'danger');
            }
        }, 'danger');
    };

    if (!user) return null;

    const content = (
        <div className={`bg-ef-card w-full max-w-3xl rounded-3xl border border-white/10 flex flex-col shadow-2xl relative ${isFullPage ? 'mx-auto' : ''}`}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-ef-accent to-green-500 rounded-t-3xl"></div>

            {!isFullPage && (
                <button
                    onClick={onClose}
                    className="absolute top-4 left-4 md:left-auto md:right-4 z-50 p-2 md:p-2.5 rounded-xl bg-black/40 md:bg-white/5 hover:bg-black/60 md:hover:bg-white/10 text-white transition-all active:scale-95 border border-white/10"
                >
                    <span className="hidden md:block">✕</span>
                    <span className="md:hidden text-xl font-bold">←</span>
                </button>
            )}

            {/* Header with Top-Right Add New Link Button */}
            <div className="p-6 border-b border-white/5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white/5 rounded-t-3xl">
                <div>
                    <h2 className="text-2xl font-black flex items-center gap-3 pt-4 md:pt-0">
                        <span className="text-ef-accent text-3xl">🔗</span>
                        <span className="bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">Quick Links</span>
                    </h2>
                    <p className="text-xs opacity-40 font-bold uppercase tracking-widest mt-1">Access your favorite eFootball resources</p>
                </div>

                <button
                    type="button"
                    onClick={openAddModal}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ef-accent text-ef-dark font-black text-xs uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-ef-accent/15 cursor-pointer shrink-0 ${!isFullPage ? 'md:mr-10' : ''}`}
                >
                    <Plus size={15} strokeWidth={2.5} />
                    <span>Add New Link</span>
                </button>
            </div>

            {/* Existing Links List */}
            <div className="p-6 md:p-8">
                <div className={`space-y-3 overflow-visible ${!isFullPage ? 'max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar' : ''}`}>
                    {loading ? (
                        <div className="text-center py-12 opacity-30 font-bold text-sm">Loading Links...</div>
                    ) : links.length === 0 ? (
                        <div className="text-center py-16 border border-dashed border-white/10 rounded-2xl bg-black/20">
                            <div className="text-3xl mb-2 opacity-30">🔗</div>
                            <p className="text-sm text-white/40 font-semibold">No links added yet</p>
                            <button
                                type="button"
                                onClick={openAddModal}
                                className="mt-4 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-ef-accent transition-all cursor-pointer"
                            >
                                + Add your first link
                            </button>
                        </div>
                    ) : (
                        links.map((link, index) => {
                            const rowKey = link.id || index;
                            const isMenuOpen = openMenuId === rowKey;
                            const openUpward = index >= links.length - 1 && links.length > 2;

                            return (
                                <div
                                    key={rowKey}
                                    className="group flex items-center justify-between bg-white/5 hover:bg-white/[0.08] p-4 rounded-xl border border-white/5 hover:border-white/15 transition-all gap-4 relative"
                                >
                                    {/* Clickable Icon + Name/URL -> Opens Link */}
                                    <a
                                        href={link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer"
                                        title={`Open ${link.name}`}
                                    >
                                        <div className="w-12 h-12 rounded-xl bg-ef-accent/10 flex items-center justify-center text-xl overflow-hidden flex-shrink-0 border border-white/10 shadow-lg group-hover:border-ef-accent/40 transition-colors">
                                            {link.icon ? (
                                                <img
                                                    src={link.icon}
                                                    alt={link.name}
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            ) : (
                                                <span className="grayscale group-hover:grayscale-0 transition-all text-2xl">🌍</span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-bold text-white group-hover:text-ef-accent transition-colors truncate">{link.name}</div>
                                            <div className="text-[11px] opacity-35 truncate">{link.url}</div>
                                        </div>
                                    </a>

                                    {/* 3-Dots Dropdown Menu Button */}
                                    <div className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                                        <button
                                            type="button"
                                            onClick={() => setOpenMenuId(isMenuOpen ? null : rowKey)}
                                            className={`p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer ${
                                                isMenuOpen ? 'bg-white/10 text-white' : ''
                                            }`}
                                            title="Link options"
                                        >
                                            <MoreVertical size={18} />
                                        </button>

                                        {isMenuOpen && (
                                            <div
                                                className={`absolute right-0 w-48 bg-[#171926] border border-white/15 rounded-xl shadow-2xl py-1 z-40 text-xs font-semibold ${
                                                    openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(link)}
                                                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-white/85 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                                                >
                                                    <Edit2 size={14} className="text-white/50" />
                                                    <span>Edit</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setOpenMenuId(null);
                                                        if (onAddApp) onAddApp({ name: link.name, url: link.url, icon: link.icon });
                                                    }}
                                                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-ef-accent hover:bg-ef-accent/10 transition-colors cursor-pointer"
                                                >
                                                    <Smartphone size={14} className="text-ef-accent" />
                                                    <span>Add to Apps Drawer</span>
                                                </button>

                                                <div className="my-1 border-t border-white/10" />

                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(index, link.id)}
                                                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={14} className="text-rose-400" />
                                                    <span>Delete</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Add / Edit Link Popup Modal */}
            {isFormModalOpen && (
                <div
                    onClick={closeFormModal}
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg bg-[#141722] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
                    >
                        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.03]">
                            <div className="flex items-center gap-2.5">
                                <span className="text-lg">🔗</span>
                                <h3 className="text-base font-black text-white tracking-wide">
                                    {editingLinkId ? 'Edit Quick Link' : 'Add New Quick Link'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            {/* Icon Preview + File Upload + Image Link Input */}
                            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                                <div className="relative flex-shrink-0">
                                    <div className="w-20 h-20 bg-white/5 border border-white/15 rounded-xl overflow-hidden relative group/upload">
                                        {formData.icon && !iconError ? (
                                            <img
                                                src={formData.icon}
                                                alt="Icon preview"
                                                className="w-full h-full object-cover"
                                                onError={() => setIconError(true)}
                                            />
                                        ) : (
                                            <div className="w-full h-full flex flex-col items-center justify-center text-white/30">
                                                <ImageIcon size={22} />
                                                <span className="text-[8px] font-bold uppercase tracking-wider mt-1">Upload</span>
                                            </div>
                                        )}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageUpload}
                                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                            title="Upload image file"
                                        />
                                        <div className="absolute inset-0 bg-black/65 flex items-center justify-center opacity-0 group-hover/upload:opacity-100 transition text-[9px] font-bold text-center uppercase tracking-wider pointer-events-none">
                                            {formData.icon ? 'Change File' : 'Upload File'}
                                        </div>
                                    </div>
                                    {formData.icon && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFormData(prev => ({ ...prev, icon: '' }));
                                                setIconError(false);
                                            }}
                                            className="mt-1.5 w-full text-[10px] font-bold text-rose-400 hover:text-rose-300 text-center cursor-pointer"
                                        >
                                            Clear Icon
                                        </button>
                                    )}
                                </div>

                                <div className="flex-1 w-full space-y-3">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-white/45 mb-1.5 ml-0.5">
                                            Image URL (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="https://example.com/icon.png"
                                            value={formData.icon || ''}
                                            onChange={(e) => {
                                                setIconError(false);
                                                setFormData(prev => ({ ...prev, icon: e.target.value }));
                                            }}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder-white/25 outline-none focus:border-ef-accent transition-all"
                                        />
                                        <p className="text-[10px] text-white/30 mt-1 ml-0.5">
                                            Paste an image URL above or click the box on the left to upload a file.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Link Name & Destination URL */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-white/45 mb-1.5 ml-0.5">
                                        Link Name
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. eFootballDB"
                                        value={formData.name}
                                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder-white/25 outline-none focus:border-ef-accent transition-all"
                                        autoFocus
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-white/45 mb-1.5 ml-0.5">
                                        URL
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="efootballdb.com"
                                        value={formData.url}
                                        onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder-white/25 outline-none focus:border-ef-accent transition-all"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
                                <button
                                    type="button"
                                    onClick={closeFormModal}
                                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-white/70 hover:text-white transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || !formData.name.trim() || !formData.url.trim()}
                                    className="px-5 py-2.5 bg-ef-accent text-ef-dark font-black rounded-xl hover:opacity-90 transition-all uppercase tracking-widest text-xs shadow-lg shadow-ef-accent/15 disabled:opacity-40 cursor-pointer"
                                >
                                    {saving ? 'Saving...' : editingLinkId ? 'Save Changes' : 'Add Link'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );

    if (isFullPage) {
        return content;
    }

    return (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-fade-in">
            {content}
        </div>
    );
};

export default LinksModal;
