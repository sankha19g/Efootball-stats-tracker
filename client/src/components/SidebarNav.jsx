import {
    Users,
    Trophy,
    Layout,
    Zap,
    PlusSquare,
    ClipboardList,
    BarChart3,
    BookOpen,
    Camera,
    Link2,
    Shield,
    Settings,
    History,
    LogOut,
    X,
    GitCompare,
    Shuffle,
    Wrench,
    Puzzle,
    RefreshCw,
    Flame,
    UserCheck
} from 'lucide-react';

const SidebarNav = ({
    isOpen,
    setIsOpen,
    view,
    setView,
    setShowDatabase,
    user,
    setShowLogin,
    handleLogout,
    showAlert,
    setShowSocial
}) => {

    const isSubView = view !== 'list';

    const menuItems = [
        {
            label: 'Squad',
            icon: Users,
            onClick: () => { setView('list'); },
            view: 'list'
        },
        {
            label: 'Ranks',
            icon: Trophy,
            onClick: () => { setView('leaderboard'); },
            view: 'leaderboard'
        },
        {
            label: 'POTW ranker',
            icon: Flame,
            onClick: () => { setView('potw-ranker'); },
            view: 'potw-ranker'
        },
        {
            label: 'Tactics',
            icon: Layout,
            onClick: () => { setView('squad-builder'); },
            view: 'squad-builder'
        },
        {
            label: 'Builds',
            icon: Wrench,
            onClick: () => { setView('builds'); },
            view: 'builds'
        },
        {
            label: 'Manager',
            icon: UserCheck,
            onClick: () => { setView('managers'); },
            view: 'managers'
        },
        {
            label: 'Quick stats update',
            icon: Zap,
            onClick: () => { setView('quick-stats'); },
            view: 'quick-stats'
        },
        {
            label: 'Update all players scrappings',
            icon: RefreshCw,
            onClick: () => { setView('update-scrappings'); setIsOpen(false); },
            view: 'update-scrappings'
        },
        {
            label: 'Add player from db',
            icon: PlusSquare,
            onClick: () => { setShowDatabase(true); setIsOpen(false); }
        },
        {
            label: 'My squad db',
            icon: ClipboardList,
            onClick: () => { setView('squad-db'); },
            view: 'squad-db'
        },

        {
            label: 'My profile statistics',
            icon: BarChart3,
            onClick: () => { setView('profile-stats'); },
            view: 'profile-stats'
        },
        {
            label: 'Brochure',
            icon: BookOpen,
            onClick: () => { setView('brochure'); },
            view: 'brochure'
        },
        {
            label: 'Screenshots',
            icon: Camera,
            onClick: () => { setView('screenshots'); },
            view: 'screenshots'
        },
        {
            label: 'Quick links',
            icon: Link2,
            onClick: () => { setView('quick-links'); },
            view: 'quick-links'
        },
        {
            label: 'Badges',
            icon: Shield,
            onClick: () => { setView('badges'); },
            view: 'badges'
        },
        {
            label: 'Compare',
            icon: GitCompare,
            onClick: () => { setView('compare'); },
            view: 'compare'
        },
        {
            label: 'Random Chooser',
            icon: Shuffle,
            onClick: () => { setView('random-chooser'); },
            view: 'random-chooser'
        },
        {
            label: 'Extensions',
            icon: Puzzle,
            onClick: () => { setView('extensions'); },
            view: 'extensions'
        },
        {
            label: 'Settings',
            icon: Settings,
            onClick: () => { setView('settings'); },
            view: 'settings'
        }
    ];

    return (
        <>
            {/* Side Drawer Wrapper (Push Layout) */}
            <div className={`fixed inset-y-0 left-0 z-[110] md:z-[90] pointer-events-none transition-all duration-300 ${isOpen ? 'pointer-events-auto' : ''}`}>
                {/* Drawer Content */}
                <div className={`
                    absolute inset-y-0 left-0 w-[200px] bg-[#0a0a0c] border-r border-white/5 pt-0 md:pt-16
                    transform transition-transform duration-300 cubic-bezier(0.16, 1, 0.3, 1)
                    ${isOpen ? 'translate-x-0' : '-translate-x-full'}
                    flex flex-col shadow-2xl
                `}>
                    {/* Header with Close Button (Mobile Only) */}
                    <div className="md:hidden flex items-center justify-between p-4 border-b border-white/5">
                        <span className="text-xs font-black text-ef-accent uppercase italic">Menu</span>
                        <button
                            onClick={() => setIsOpen(false)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-white"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Navigation Items */}
                    <div className="flex-1 overflow-y-auto px-0 py-0 space-y-0 custom-scrollbar">
                        {menuItems.map((item, index) => {
                            const Icon = item.icon;
                            const isActive = item.view && item.view === view;
                            return (
                                <button
                                    key={index}
                                    onClick={item.onClick}
                                    className={`
                                        w-full group relative flex items-center gap-3 px-[10px] h-[26px] transition-all duration-300
                                        ${isActive ? 'bg-ef-accent/10 border-l-4 border-ef-accent shadow-[inset_0_0_20px_rgba(0,255,136,0.05)]' :
                                            'hover:bg-white/5 border-l-4 border-transparent'}
                                        text-left whitespace-nowrap
                                    `}
                                >
                                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-ef-accent' : 'text-white/40 group-hover:text-ef-accent'} transition-colors flex-shrink-0`} />
                                    <div className="flex flex-col flex-1 min-w-0">
                                        <span className={`text-[13px] font-medium tracking-tight truncate ${isActive ? 'text-white' : 'text-white/80 group-hover:text-ef-accent'} transition-colors font-inter`}>
                                            {item.label}
                                        </span>
                                    </div>

                                    {isActive && (
                                        <div className="ml-auto w-1 h-3 rounded-full bg-ef-accent hidden sm:group-hover:block transition-all animate-pulse"></div>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Bottom Actions Section */}
                    {user && (
                        <div className="p-4 sm:p-5 border-t border-white/5">
                            <button
                                onClick={() => { handleLogout(); setIsOpen(false); }}
                                className="w-full flex items-center justify-center gap-3 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white transition-all duration-300 font-inter font-medium text-[12px] tracking-tight shadow-lg shadow-red-500/10 group"
                            >
                                <LogOut className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                <span>Log out</span>
                            </button>
                        </div>
                    )}

                    {/* Simple Footer */}
                    <div className="p-0 border-t border-white/5 bg-black/20 text-center">
                        <p className="m-0 p-0 text-[10px] font-inter font-medium tracking-[0.1em] opacity-40">Version 1.0.4</p>
                    </div>
                </div>
            </div>
        </>
    );
};

export default SidebarNav;
