import { db, auth } from '../firebase/firebase';
import {
    collection,
    doc,
    setDoc,
    getDoc,
    getDocs,
    deleteDoc,
    serverTimestamp
} from 'firebase/firestore';

const STORAGE_KEY = 'ef-managers-list';
const ACTIVE_MANAGER_KEY = 'ef-active-manager-id';
const MANAGERS_COLLECTION = 'managers';

const LEGACY_TEMPLATE_IDS = new Set([
    'mgr_arteta',
    'mgr_makino',
    'mgr_rodriguez',
    'mgr_kawai',
    'mgr_matsuhashi',
    'mgr_kovac',
    'mgr_oneill',
    'mgr_adachi'
]);

// Auto purge legacy template managers from browser localStorage immediately
if (typeof window !== 'undefined') {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter(m => m && !LEGACY_TEMPLATE_IDS.has(m.id));
                if (cleaned.length !== parsed.length) {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
                }
            }
        }
        const active = localStorage.getItem(ACTIVE_MANAGER_KEY);
        if (active && LEGACY_TEMPLATE_IDS.has(active)) {
            localStorage.removeItem(ACTIVE_MANAGER_KEY);
        }
    } catch (e) {
        // ignore
    }
}

export const OFFICIAL_PLAYSTYLES = [
    'Possession Game',
    'Long Ball Counter',
    'Quick Counter',
    'Long Ball',
    'Out Wide',
    'Overload'
];

export const MANAGER_BOOSTER_STATS = [
    { key: 'offensive_awareness', label: 'Attacking Awareness' },
    { key: 'ball_control', label: 'Ball Control' },
    { key: 'dribbling', label: 'Dribbling' },
    { key: 'tight_possession', label: 'Tight Possession' },
    { key: 'low_pass', label: 'Low Pass' },
    { key: 'lofted_pass', label: 'Lofted Pass' },
    { key: 'finishing', label: 'Finishing' },
    { key: 'heading', label: 'Heading' },
    { key: 'set_piece_taking', label: 'Set Piece Taking' },
    { key: 'curl', label: 'Curl' },
    { key: 'speed', label: 'Speed' },
    { key: 'acceleration', label: 'Acceleration' },
    { key: 'kicking_power', label: 'Kicking Power' },
    { key: 'jumping', label: 'Jumping' },
    { key: 'physical_contact', label: 'Physical Contact' },
    { key: 'balance', label: 'Balance' },
    { key: 'stamina', label: 'Stamina' },
    { key: 'defensive_awareness', label: 'Defensive Awareness' },
    { key: 'defensive_engagement', label: 'Defensive Engagement' },
    { key: 'tackling', label: 'Tackling' },
    { key: 'aggression', label: 'Aggression' },
    { key: 'gk_awareness', label: 'GK Awareness' },
    { key: 'gk_catching', label: 'GK Catching' },
    { key: 'gk_parrying', label: 'GK Parrying' },
    { key: 'gk_reflexes', label: 'GK Reflexes' },
    { key: 'gk_reach', label: 'GK Reach' }
];

export const getPlaystyleColor = (val) => {
    const num = Number(val) || 0;
    if (num >= 90) {
        return {
            tier: 'cyan',
            text: 'text-cyan-400',
            bg: 'bg-cyan-500/20',
            border: 'border-cyan-500/40',
            bar: 'bg-cyan-400'
        };
    }
    if (num >= 85) {
        return {
            tier: 'green',
            text: 'text-emerald-400',
            bg: 'bg-emerald-500/20',
            border: 'border-emerald-500/40',
            bar: 'bg-emerald-400'
        };
    }
    if (num >= 65) {
        return {
            tier: 'amber',
            text: 'text-amber-400',
            bg: 'bg-amber-500/20',
            border: 'border-amber-500/40',
            bar: 'bg-amber-400'
        };
    }
    return {
        tier: 'red',
        text: 'text-rose-500',
        bg: 'bg-rose-500/20',
        border: 'border-rose-500/40',
        bar: 'bg-rose-500'
    };
};

const notifyChange = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ef-managers-updated'));
    }
};

/**
 * Returns cached managers synchronously for 0ms render
 */
export const getManagers = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter(m => m && !LEGACY_TEMPLATE_IDS.has(m.id));
                if (cleaned.length !== parsed.length) {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
                }
                return cleaned;
            }
        }
        return [];
    } catch (e) {
        console.error('Failed to load managers from localStorage', e);
        return [];
    }
};

/**
 * Fetches managers from Firestore when user is authenticated,
 * falls back to localStorage.
 */
export const fetchManagers = async (userId) => {
    const uid = userId || auth.currentUser?.uid;
    if (!uid) {
        return getManagers();
    }

    try {
        const managersCol = collection(db, `users/${uid}/${MANAGERS_COLLECTION}`);
        const snapshot = await getDocs(managersCol);

        const firestoreManagers = snapshot.docs
            .map(docSnap => ({
                id: docSnap.id,
                ...docSnap.data()
            }))
            .filter(m => m && !LEGACY_TEMPLATE_IDS.has(m.id));

        localStorage.setItem(STORAGE_KEY, JSON.stringify(firestoreManagers));
        notifyChange();
        return firestoreManagers;
    } catch (err) {
        console.error('Error fetching managers from Firestore:', err);
        return getManagers();
    }
};

/**
 * Saves or updates a manager in both localStorage and Firestore (if authenticated).
 */
export const saveManager = async (managerData, userId) => {
    const uid = userId || auth.currentUser?.uid;
    const id = managerData.id || `mgr_${Date.now()}`;
    const cleanManager = {
        ...managerData,
        id,
        name: managerData.name?.trim() || 'Unnamed Manager',
        image: managerData.image?.trim() || '',
        boosters: Array.isArray(managerData.boosters) ? managerData.boosters.filter(b => b.stat) : [],
        playstyles: managerData.playstyles || {}
    };

    // 1. Immediately update localStorage for instant UI response
    try {
        const currentList = getManagers();
        const existingIdx = currentList.findIndex(m => m.id === id);
        let updatedList;
        if (existingIdx >= 0) {
            updatedList = [...currentList];
            updatedList[existingIdx] = cleanManager;
        } else {
            updatedList = [cleanManager, ...currentList];
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
        notifyChange();
    } catch (localErr) {
        console.error('Failed to update local cache', localErr);
    }

    // 2. Persist to Firestore if user is authenticated
    if (uid) {
        try {
            const docRef = doc(db, `users/${uid}/${MANAGERS_COLLECTION}`, id);
            await setDoc(docRef, {
                ...cleanManager,
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (dbErr) {
            console.error('Failed to save manager to Firestore:', dbErr);
            throw dbErr;
        }
    }

    return cleanManager;
};

/**
 * Deletes a manager from both localStorage and Firestore (if authenticated).
 */
export const deleteManager = async (id, userId) => {
    const uid = userId || auth.currentUser?.uid;

    // 1. If active manager is deleted, clear active
    if (getActiveManagerId() === id) {
        await setActiveManagerId('', userId);
    }

    // 2. Immediately update local storage
    try {
        const currentList = getManagers();
        const updatedList = currentList.filter(m => m.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
        notifyChange();
    } catch (localErr) {
        console.error('Failed to update local cache on delete', localErr);
    }

    // 3. Delete from Firestore if authenticated
    if (uid) {
        try {
            const docRef = doc(db, `users/${uid}/${MANAGERS_COLLECTION}`, id);
            await deleteDoc(docRef);
        } catch (dbErr) {
            console.error('Failed to delete manager from Firestore:', dbErr);
            throw dbErr;
        }
    }
};

/**
 * Active Manager state management
 */
export const getActiveManagerId = () => {
    try {
        return localStorage.getItem(ACTIVE_MANAGER_KEY) || '';
    } catch {
        return '';
    }
};

export const setActiveManagerId = async (managerId, userId) => {
    const uid = userId || auth.currentUser?.uid;
    const cleanId = managerId || '';

    try {
        localStorage.setItem(ACTIVE_MANAGER_KEY, cleanId);
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('ef-active-manager-updated', { detail: cleanId }));
        }
        notifyChange();
    } catch (e) {
        console.error('Failed to set active manager in localStorage', e);
    }

    if (uid) {
        try {
            const docRef = doc(db, `users/${uid}/settings`, 'active_manager');
            await setDoc(docRef, {
                managerId: cleanId,
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (err) {
            console.error('Failed to persist active manager to Firestore:', err);
        }
    }
};

export const fetchActiveManagerId = async (userId) => {
    const uid = userId || auth.currentUser?.uid;
    if (!uid) {
        return getActiveManagerId();
    }

    try {
        const docRef = doc(db, `users/${uid}/settings`, 'active_manager');
        const snap = await getDoc(docRef);
        if (snap.exists() && snap.data()?.managerId !== undefined) {
            const activeId = snap.data().managerId || '';
            localStorage.setItem(ACTIVE_MANAGER_KEY, activeId);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ef-active-manager-updated', { detail: activeId }));
            }
            return activeId;
        }
    } catch (err) {
        console.error('Failed to fetch active manager from Firestore:', err);
    }

    return getActiveManagerId();
};
