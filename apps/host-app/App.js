import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView,
    SafeAreaView, Platform, StatusBar, Share, TextInput, Linking
} from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Contacts from 'expo-contacts';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { WebView } from 'react-native-webview';
import { THEME } from './src/theme';

const CVOS_BACKEND_URL = 'https://cvos-backend.onrender.com';
const CVOS_HUB_BASE_URL = process.env.EXPO_PUBLIC_CVOS_HUB_URL || `${CVOS_BACKEND_URL}/hub`;

const AVAILABILITY_OPTIONS = [
    'Down for a 5-min game',
    'Looking for 1 more',
    'Just chilling',
    'Busy',
];

const STOCK_EXPERIENCES = [
    // Flagship Card & Board Games
    { id: '1', name: 'Chess Masters', emoji: '♟️', category: 'Classic Board', group: 'board', slug: 'chess', isHot: true },
    { id: '2', name: 'Uno Live', emoji: '🃏', category: 'Card Game', group: 'board', slug: 'uno', isHot: true },
    { id: '3', name: 'Wordle Blitz', emoji: '🟩', category: 'Word Puzzle', group: 'board', slug: 'wordle', isHot: true },
    { id: '4', name: 'Connect 4', emoji: '🔴', category: 'Board Game', group: 'board', slug: 'connect-four' },

    // Productivity & Collaboration Tools
    { id: '5', name: 'Whiteboard', emoji: '✏️', category: 'Shared Canvas', group: 'productivity', slug: 'whiteboard', isHot: true },
    { id: '6', name: 'Splitter', emoji: '🧾', category: 'Bill Split', group: 'productivity', slug: 'splitter', isHot: true },
    { id: '7', name: 'Planner', emoji: '📅', category: 'Scheduling', group: 'productivity', slug: 'planner' },

    // Social Party & Arcade Games
    { id: '8', name: 'Undercover', emoji: '🕵️', category: 'Party Game', group: 'party', slug: 'undercover' },
    { id: '9', name: 'Scribble Chat', emoji: '🎨', category: 'Draw & Guess', group: 'party', slug: 'scribble' },
    { id: '10', name: 'Trivia Blitz', emoji: '🎯', category: 'Trivia', group: 'party', slug: 'trivia' },
    { id: '11', name: 'Flick Darts', emoji: '🎯', category: 'Arcade', group: 'party', slug: 'darts' },
    { id: '12', name: 'Archery Clash', emoji: '🏹', category: 'Arcade', group: 'party', slug: 'archery' },
    { id: '13', name: 'Word Forge', emoji: '🔤', category: 'Word Game', group: 'party', slug: 'word-forge' },
    { id: '14', name: 'Tic-Tac-Toe', emoji: '❌', category: 'Quick Match', group: 'party', slug: 'tictactoe' },
];

export default function App() {
    const [activeTab, setActiveTab] = useState('lobbies'); // 'lobbies' | 'explore' | 'contacts'
    const [activeSession, setActiveSession] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);

    // Profile Name & Availability Status
    const [displayName, setDisplayName] = useState('');
    const [nameDraft, setNameDraft] = useState('');
    const [showNameModal, setShowNameModal] = useState(false);
    const [availability, setAvailability] = useState(AVAILABILITY_OPTIONS[0]);

    // Live Sessions & Saved Squads
    const [activeSessions, setActiveSessions] = useState([]);
    const [savedSquads, setSavedSquads] = useState([]);

    // Lobby Text Chat & Activity Switcher (inside active session)
    const [showLobbyChat, setShowLobbyChat] = useState(false);
    const [showSwitchModal, setShowSwitchModal] = useState(false);
    const [lobbyMessages, setLobbyMessages] = useState([]);
    const [chatDraft, setChatDraft] = useState('');

    // Lobby Creator Modal
    const [lobbyDraftExp, setLobbyDraftExp] = useState(null);
    const [lobbyMode, setLobbyMode] = useState('1v1'); // '1v1' | 'group' | 'spectator'
    const [lobbyNameInput, setLobbyNameInput] = useState('');
    const [selectedContacts, setSelectedContacts] = useState([]);

    // Phone Contacts
    const [contactsPermission, setContactsPermission] = useState('undetermined');
    const [contactsList, setContactsList] = useState([]);
    const [contactSearch, setContactSearch] = useState('');

    const fetchActiveSessions = async (uid) => {
        const targetUid = uid || currentUser?.id;
        if (!targetUid) return;
        try {
            const res = await fetch(`${CVOS_BACKEND_URL}/api/sessions/active?userId=${encodeURIComponent(targetUid)}`);
            const data = await res.json();
            if (Array.isArray(data.sessions)) {
                setActiveSessions(prev => {
                    const serverIds = new Set(data.sessions.map(s => s.roomId));
                    const localOnly = prev.filter(p => !serverIds.has(p.roomId));
                    return [...data.sessions, ...localOnly].slice(0, 20);
                });
            }
        } catch (_e) {}
    };

    const loadPhoneContacts = async () => {
        try {
            const { status } = await Contacts.requestPermissionsAsync();
            setContactsPermission(status);
            if (status === 'granted') {
                const { data } = await Contacts.getContactsAsync({
                    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
                    sort: Contacts.SortTypes.FirstName,
                });
                const cleaned = (data || [])
                    .filter(c => c.name && c.name.trim().length > 0)
                    .slice(0, 150)
                    .map(c => ({
                        id: c.id || c.name,
                        name: c.name.trim(),
                        phone: c.phoneNumbers?.[0]?.number || '',
                    }));
                setContactsList(cleaned);
            }
        } catch (_e) {}
    };

    useEffect(() => {
        async function setupApp() {
            const savedName = await SecureStore.getItemAsync('cvos_display_name');
            if (savedName) {
                setDisplayName(savedName);
                setNameDraft(savedName);
            }

            const savedSquadsRaw = await SecureStore.getItemAsync('cvos_saved_squads');
            if (savedSquadsRaw) {
                try { setSavedSquads(JSON.parse(savedSquadsRaw)); } catch (_e) {}
            }

            const { status: existingContactStatus } = await Contacts.getPermissionsAsync();
            setContactsPermission(existingContactStatus);
            if (existingContactStatus === 'granted') {
                loadPhoneContacts();
            }

            let deviceId = await SecureStore.getItemAsync('cvos_device_id');
            if (!deviceId) {
                deviceId = Crypto.randomUUID();
                await SecureStore.setItemAsync('cvos_device_id', deviceId);
            }

            let userObj = null;
            try {
                const res = await fetch(`${CVOS_BACKEND_URL}/api/auth`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ deviceId })
                });
                const { user } = await res.json();
                setCurrentUser(user);
                userObj = user;
            } catch (_err) {
                userObj = { id: 'user-' + Math.floor(Math.random() * 10000) };
                setCurrentUser(userObj);
            }

            if (!savedName) {
                if (userObj?.display_name && !userObj.display_name.startsWith('Player_')) {
                    setDisplayName(userObj.display_name);
                    setNameDraft(userObj.display_name);
                } else {
                    setShowNameModal(true);
                }
            } else if (userObj?.id && userObj.display_name !== savedName) {
                fetch(`${CVOS_BACKEND_URL}/api/auth/profile`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: userObj.id, displayName: savedName })
                }).catch(() => {});
            }

            if (userObj?.id) {
                fetchActiveSessions(userObj.id);
            }

            if (Device.isDevice && userObj) {
                const { status: existingStatus } = await Notifications.getPermissionsAsync();
                let finalStatus = existingStatus;
                if (existingStatus !== 'granted') {
                    const { status } = await Notifications.requestPermissionsAsync();
                    finalStatus = status;
                }
                if (finalStatus === 'granted') {
                    try {
                        const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId ?? 'cvos-demo-project';
                        const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
                        await fetch(`${CVOS_BACKEND_URL}/api/notifications/register`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                userId: userObj.id,
                                token: tokenData.data,
                                platform: Platform.OS
                            })
                        });
                    } catch (_e) {}
                }
            }
        }
        setupApp();
    }, []);

    useEffect(() => {
        if (!currentUser?.id) return;
        const timer = setInterval(() => {
            fetchActiveSessions(currentUser.id);
        }, 12000);
        return () => clearInterval(timer);
    }, [currentUser?.id]);

    const fetchLobbyMessages = async (roomId) => {
        if (!roomId) return;
        try {
            const res = await fetch(`${CVOS_BACKEND_URL}/api/sessions/${encodeURIComponent(roomId)}/messages`);
            const data = await res.json();
            if (Array.isArray(data.messages)) {
                setLobbyMessages(data.messages);
            }
        } catch (_e) {}
    };

    useEffect(() => {
        if (!activeSession?.roomId || !showLobbyChat) return;
        fetchLobbyMessages(activeSession.roomId);
        const timer = setInterval(() => {
            fetchLobbyMessages(activeSession.roomId);
        }, 3000);
        return () => clearInterval(timer);
    }, [activeSession?.roomId, showLobbyChat]);

    const sendLobbyMessage = async (textOverride = null) => {
        const text = (textOverride !== null ? textOverride : chatDraft).trim();
        if (!text || !activeSession?.roomId) return;
        if (textOverride === null) setChatDraft('');
        const userId = currentUser?.id || 'demo-user';
        const myName = displayName || currentUser?.display_name || 'Player';
        try {
            const res = await fetch(`${CVOS_BACKEND_URL}/api/sessions/${encodeURIComponent(activeSession.roomId)}/messages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, displayName: myName, text })
            });
            const data = await res.json();
            if (data.message) {
                setLobbyMessages(prev => [...prev, data.message]);
            }
        } catch (_e) {}
    };

    const switchLobbyActivity = async (exp) => {
        if (!activeSession?.roomId) return;
        const userId = currentUser?.id || 'demo-user';
        const myName = displayName || currentUser?.display_name || 'Player';
        const baseUrl = `${CVOS_HUB_BASE_URL}/${exp.slug}/`;
        const newUrl = `${baseUrl}?roomId=${encodeURIComponent(activeSession.roomId)}&userId=${encodeURIComponent(userId)}&displayName=${encodeURIComponent(myName)}&inApp=1`;

        setShowSwitchModal(false);
        setActiveSession(prev => ({
            ...prev,
            name: exp.name,
            emoji: exp.emoji,
            target: exp.slug,
            url: newUrl,
        }));

        fetch(`${CVOS_BACKEND_URL}/api/sessions/${encodeURIComponent(activeSession.roomId)}/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                slug: exp.slug,
                gameName: exp.name,
                emoji: exp.emoji,
                userId,
                displayName: myName,
            })
        }).catch(() => {});
    };

    const cycleAvailability = () => {
        const idx = AVAILABILITY_OPTIONS.indexOf(availability);
        const next = AVAILABILITY_OPTIONS[(idx + 1) % AVAILABILITY_OPTIONS.length];
        setAvailability(next);
        if (currentUser?.id) {
            fetch(`${CVOS_BACKEND_URL}/api/auth/status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: currentUser.id, status: next })
            }).catch(() => {});
        }
    };

    const saveDisplayName = async () => {
        const cleaned = nameDraft.trim().slice(0, 24);
        if (!cleaned) return;
        setDisplayName(cleaned);
        setShowNameModal(false);
        await SecureStore.setItemAsync('cvos_display_name', cleaned);
        if (currentUser?.id) {
            fetch(`${CVOS_BACKEND_URL}/api/auth/profile`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: currentUser.id, displayName: cleaned })
            }).catch(() => {});
        }
    };

    const buildShareUrl = (target, roomId) => {
        const baseUrl = target.startsWith('http') ? target : `${CVOS_HUB_BASE_URL}/${target}/`;
        return `${baseUrl}?roomId=${encodeURIComponent(roomId)}`;
    };

    const shareInvite = async (name, emoji, target, roomId, lobbyName, viaWhatsApp = false) => {
        const inviteUrl = buildShareUrl(target, roomId);
        const titlePrefix = lobbyName ? `${lobbyName} (${emoji} ${name})` : `${emoji} ${name}`;
        const text = `Join ${titlePrefix} on Conversation OS — tap to play right away (zero install): ${inviteUrl}`;

        if (viaWhatsApp) {
            const waUrl = `whatsapp://send?text=${encodeURIComponent(text)}`;
            try {
                const supported = await Linking.canOpenURL(waUrl);
                if (supported) {
                    await Linking.openURL(waUrl);
                    return;
                }
            } catch (_e) {}
        }

        try {
            await Share.share({ title: `${titlePrefix} • Conversation OS`, message: text, url: inviteUrl });
        } catch (_err) {}
    };

    const openLobbyCreator = (exp, preselectedContact = null) => {
        setLobbyDraftExp(exp);
        setLobbyMode(preselectedContact ? '1v1' : '1v1');
        setLobbyNameInput('');
        setSelectedContacts(preselectedContact ? [preselectedContact] : []);
    };

    const toggleContactSelection = (contact) => {
        setSelectedContacts(prev => {
            const exists = prev.some(c => c.id === contact.id);
            const next = exists ? prev.filter(c => c.id !== contact.id) : [...prev, contact];
            if (next.length > 1) setLobbyMode('group');
            return next;
        });
    };

    const createAndLaunchLobby = async (deliveryMethod = 'none') => {
        if (!lobbyDraftExp) return;
        const exp = lobbyDraftExp;
        const userId = currentUser?.id || 'demo-user';
        const myName = displayName || currentUser?.display_name || 'Player';
        const roomId = `cvos-${exp.slug}-${Math.random().toString(36).slice(2, 8)}`;
        const trimmedLobbyName = lobbyNameInput.trim();
        const invitedNames = selectedContacts.map(c => c.name);

        const baseUrl = `${CVOS_HUB_BASE_URL}/${exp.slug}/`;
        const fullUrl = `${baseUrl}?roomId=${encodeURIComponent(roomId)}&userId=${encodeURIComponent(userId)}&displayName=${encodeURIComponent(myName)}&inApp=1`;

        fetch(`${CVOS_BACKEND_URL}/api/sessions/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                roomId,
                slug: exp.slug,
                gameName: exp.name,
                emoji: exp.emoji,
                userId,
                displayName: myName,
                lobbyName: trimmedLobbyName || null,
                mode: lobbyMode,
                invitedNames,
            })
        }).catch(() => {});

        const opponentLabel = invitedNames.length > 0
            ? `Invited: ${invitedNames.slice(0, 2).join(', ')}${invitedNames.length > 2 ? ` +${invitedNames.length - 2}` : ''}`
            : 'Open Lobby';

        setActiveSessions(prev => [
            {
                id: roomId,
                roomId,
                gameName: exp.name,
                emoji: exp.emoji,
                lobbyName: trimmedLobbyName || null,
                mode: lobbyMode,
                opponentName: opponentLabel,
                status: 'WAITING',
                isMyTurn: true,
                lastPlayed: 'Just now',
                target: exp.slug,
            },
            ...prev.filter(s => s.roomId !== roomId).slice(0, 19),
        ]);

        // Save Persistent Squad Room if named or multi-contact
        if (trimmedLobbyName || invitedNames.length > 1) {
            const squadName = trimmedLobbyName || invitedNames.slice(0, 2).join(' & ');
            const squadObj = {
                id: `squad-${squadName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                name: squadName,
                roomId,
                members: invitedNames,
                lastSlug: exp.slug,
                streakDays: 1,
            };
            setSavedSquads(prev => {
                const existing = prev.find(s => s.name === squadObj.name);
                const merged = existing
                    ? { ...squadObj, roomId: existing.roomId || roomId, streakDays: (existing.streakDays || 1) }
                    : squadObj;
                const updated = [merged, ...prev.filter(s => s.name !== squadObj.name)].slice(0, 6);
                SecureStore.setItemAsync('cvos_saved_squads', JSON.stringify(updated)).catch(() => {});
                return updated;
            });
        }

        setLobbyDraftExp(null);
        setActiveSession({
            name: exp.name,
            emoji: exp.emoji,
            target: exp.slug,
            roomId,
            lobbyName: trimmedLobbyName || null,
            url: fullUrl,
        });

        if (deliveryMethod === 'whatsapp') {
            shareInvite(exp.name, exp.emoji, exp.slug, roomId, trimmedLobbyName, true);
        } else if (deliveryMethod === 'share') {
            shareInvite(exp.name, exp.emoji, exp.slug, roomId, trimmedLobbyName, false);
        }
    };

    const resumeSession = (session) => {
        const userId = currentUser?.id || 'demo-user';
        const myName = displayName || currentUser?.display_name || 'Player';
        const target = session.target || session.slug;
        const baseUrl = `${CVOS_HUB_BASE_URL}/${target}/`;
        const fullUrl = `${baseUrl}?roomId=${encodeURIComponent(session.roomId)}&userId=${encodeURIComponent(userId)}&displayName=${encodeURIComponent(myName)}&inApp=1`;
        setActiveSession({
            name: session.gameName,
            emoji: session.emoji,
            target,
            roomId: session.roomId,
            lobbyName: session.lobbyName,
            url: fullUrl,
        });
    };

    const filteredContacts = contactsList.filter(c =>
        c.name.toLowerCase().includes(contactSearch.trim().toLowerCase())
    );

    const renderExperienceGrid = (groupKey, heading) => {
        const items = STOCK_EXPERIENCES.filter(e => e.group === groupKey);
        return (
            <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeading}>{heading}</Text>
                <View style={styles.bentoGrid}>
                    {items.map(exp => (
                        <TouchableOpacity
                            key={exp.id}
                            style={styles.bentoCard}
                            activeOpacity={0.8}
                            onPress={() => openLobbyCreator(exp)}
                        >
                            <View style={styles.bentoCardTop}>
                                <View style={styles.bentoIconWrap}>
                                    <Text style={styles.bentoEmoji}>{exp.emoji}</Text>
                                </View>
                                {exp.isHot && (
                                    <View style={styles.hotBadge}>
                                        <Text style={styles.hotBadgeText}>HOT</Text>
                                    </View>
                                )}
                            </View>
                            <Text style={styles.bentoTitle} numberOfLines={1}>{exp.name}</Text>
                            <Text style={styles.bentoSub} numberOfLines={1}>{exp.category}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />

            {/* Top Brand Bar */}
            <View style={styles.topBar}>
                <View style={styles.brandRow}>
                    <View style={styles.brandLogoCircle}>
                        <Text style={styles.brandLogoText}>C</Text>
                    </View>
                    <View>
                        <Text style={styles.brandTitle}>Conversation OS</Text>
                        <Text style={styles.brandSubtitle}>Lobbies • Games • Shared Tools</Text>
                    </View>
                </View>
                <TouchableOpacity
                    style={styles.profilePill}
                    activeOpacity={0.75}
                    onPress={() => {
                        setNameDraft(displayName);
                        setShowNameModal(true);
                    }}
                >
                    <View style={styles.statusLiveDot} />
                    <Text style={styles.profilePillText}>{displayName || 'Set Name'}</Text>
                </TouchableOpacity>
            </View>

            {/* Main Content Area */}
            <ScrollView style={styles.mainScroll} contentContainerStyle={styles.mainScrollContent} showsVerticalScrollIndicator={false}>
                {activeTab === 'lobbies' && (
                    <View>
                        {/* Hero Action Row */}
                        <View style={styles.heroCard}>
                            <View style={styles.heroTextWrap}>
                                <Text style={styles.heroTitle}>Start a Live Lobby</Text>
                                <Text style={styles.heroSub}>Challenge contacts, send to WhatsApp groups, or collaborate live.</Text>
                            </View>
                            <TouchableOpacity
                                style={styles.heroBtn}
                                activeOpacity={0.85}
                                onPress={() => setActiveTab('explore')}
                            >
                                <Text style={styles.heroBtnText}>+ New Lobby</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Availability Status Bar */}
                        <TouchableOpacity style={styles.availabilityBar} activeOpacity={0.8} onPress={cycleAvailability}>
                            <View style={styles.availabilityLeft}>
                                <View style={[styles.availDot, availability === 'Busy' && styles.availDotBusy]} />
                                <Text style={styles.availabilityText}>{availability}</Text>
                            </View>
                            <Text style={styles.availabilityTap}>Tap to switch</Text>
                        </TouchableOpacity>

                        {/* Saved Squads */}
                        {savedSquads.length > 0 && (
                            <View style={styles.sectionBlock}>
                                <Text style={styles.sectionHeading}>PERSISTENT SQUAD ROOMS</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.squadScroll}>
                                    {savedSquads.map(squad => (
                                        <TouchableOpacity
                                            key={squad.id}
                                            style={styles.squadChip}
                                            activeOpacity={0.8}
                                            onPress={() => {
                                                const exp = STOCK_EXPERIENCES.find(e => e.slug === squad.lastSlug) || STOCK_EXPERIENCES[0];
                                                if (squad.roomId) {
                                                    resumeSession({
                                                        roomId: squad.roomId,
                                                        target: exp.slug,
                                                        gameName: exp.name,
                                                        emoji: exp.emoji,
                                                        lobbyName: squad.name,
                                                    });
                                                } else {
                                                    setLobbyDraftExp(exp);
                                                    setLobbyMode('group');
                                                    setLobbyNameInput(squad.name);
                                                    setSelectedContacts(squad.members.map((m, idx) => ({ id: `sq-${idx}`, name: m })));
                                                }
                                            }}
                                        >
                                            <View style={styles.squadTopRow}>
                                                <Text style={styles.squadChipTitle}>👥 {squad.name}</Text>
                                                <Text style={styles.streakBadge}>🔥 {squad.streakDays || 1}d</Text>
                                            </View>
                                            <Text style={styles.squadChipSub}>{squad.members.length || 2} members • Tap to drop in</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        {/* Active Lobbies & Matches */}
                        <View style={styles.sectionTitleRow}>
                            <Text style={styles.sectionHeading}>ACTIVE LOBBIES</Text>
                            <Text style={styles.activeCountBadge}>{activeSessions.length} live</Text>
                        </View>

                        {activeSessions.length > 0 ? (
                            activeSessions.map(session => (
                                <TouchableOpacity
                                    key={session.id}
                                    style={styles.activeSessionCard}
                                    activeOpacity={0.85}
                                    onPress={() => resumeSession(session)}
                                >
                                    <View style={styles.sessionIconBox}>
                                        <Text style={styles.sessionEmoji}>{session.emoji}</Text>
                                    </View>
                                    <View style={styles.sessionMeta}>
                                        <View style={styles.sessionHeaderRow}>
                                            <Text style={styles.sessionGameTitle} numberOfLines={1}>
                                                {session.lobbyName ? `${session.lobbyName} • ${session.gameName}` : session.gameName}
                                            </Text>
                                            <View style={[styles.statusBadge, session.isMyTurn ? styles.statusBadgeTurn : styles.statusBadgeWait]}>
                                                <Text style={[styles.statusBadgeText, session.isMyTurn ? styles.statusBadgeTextTurn : styles.statusBadgeTextWait]}>
                                                    {session.status}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={styles.sessionOpponent} numberOfLines={1}>
                                            {session.opponentName} • {session.lastPlayed}
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        style={styles.sessionShareBtn}
                                        activeOpacity={0.75}
                                        onPress={() => shareInvite(session.gameName, session.emoji, session.target, session.roomId, session.lobbyName, false)}
                                    >
                                        <Text style={styles.sessionShareBtnText}>Invite</Text>
                                    </TouchableOpacity>
                                    <View style={styles.resumeButton}>
                                        <Text style={styles.resumeButtonText}>Open</Text>
                                    </View>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <View style={styles.emptySessionCard}>
                                <Text style={styles.emptySessionTitle}>No active lobbies yet</Text>
                                <Text style={styles.emptySessionSub}>
                                    Pick any of the 14 games or tools to spin up a 1v1 or group lobby and invite friends via Contacts or WhatsApp.
                                </Text>
                            </View>
                        )}
                    </View>
                )}

                {activeTab === 'explore' && (
                    <View>
                        {renderExperienceGrid('board', 'FLAGSHIP BOARD & CARD')}
                        {renderExperienceGrid('productivity', 'COLLABORATION & TOOLS')}
                        {renderExperienceGrid('party', 'SOCIAL PARTY & ARCADE')}
                    </View>
                )}

                {activeTab === 'contacts' && (
                    <View>
                        <Text style={styles.sectionHeading}>INVITE FROM CONTACTS</Text>
                        {contactsPermission !== 'granted' ? (
                            <View style={styles.contactsPromptCard}>
                                <Text style={styles.contactsPromptEmoji}>👥</Text>
                                <Text style={styles.contactsPromptTitle}>Connect Your Contacts</Text>
                                <Text style={styles.contactsPromptSub}>
                                    Pick friends straight from your address book to create 1v1 or group lobbies in one tap. Your contacts stay private on your device.
                                </Text>
                                <TouchableOpacity style={styles.contactsAllowBtn} onPress={loadPhoneContacts} activeOpacity={0.85}>
                                    <Text style={styles.contactsAllowBtnText}>Allow Contacts Access</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View>
                                <TextInput
                                    style={styles.searchInput}
                                    value={contactSearch}
                                    onChangeText={setContactSearch}
                                    placeholder="Search contacts..."
                                    placeholderTextColor="#94A3B8"
                                />
                                {filteredContacts.map(contact => (
                                    <View key={contact.id} style={styles.contactRow}>
                                        <View style={styles.contactAvatar}>
                                            <Text style={styles.contactAvatarText}>{contact.name.charAt(0).toUpperCase()}</Text>
                                        </View>
                                        <View style={styles.contactMeta}>
                                            <Text style={styles.contactName} numberOfLines={1}>{contact.name}</Text>
                                            {!!contact.phone && <Text style={styles.contactPhone}>{contact.phone}</Text>}
                                        </View>
                                        <TouchableOpacity
                                            style={styles.challengeBtn}
                                            activeOpacity={0.8}
                                            onPress={() => openLobbyCreator(STOCK_EXPERIENCES[0], contact)}
                                        >
                                            <Text style={styles.challengeBtnText}>Create Lobby</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                                {filteredContacts.length === 0 && (
                                    <Text style={styles.emptyContactsText}>No matching contacts found.</Text>
                                )}
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Bottom Navigation Bar */}
            <View style={styles.bottomNav}>
                <TouchableOpacity
                    style={[styles.navItem, activeTab === 'lobbies' && styles.navItemActive]}
                    onPress={() => setActiveTab('lobbies')}
                >
                    <Text style={styles.navIcon}>🎮</Text>
                    <Text style={[styles.navLabel, activeTab === 'lobbies' && styles.navLabelActive]}>Lobbies</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.navItem, activeTab === 'explore' && styles.navItemActive]}
                    onPress={() => setActiveTab('explore')}
                >
                    <Text style={styles.navIcon}>✨</Text>
                    <Text style={[styles.navLabel, activeTab === 'explore' && styles.navLabelActive]}>14 Apps</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.navItem, activeTab === 'contacts' && styles.navItemActive]}
                    onPress={() => setActiveTab('contacts')}
                >
                    <Text style={styles.navIcon}>👥</Text>
                    <Text style={[styles.navLabel, activeTab === 'contacts' && styles.navLabelActive]}>Contacts</Text>
                </TouchableOpacity>
            </View>

            {/* Create Lobby Modal */}
            <Modal visible={!!lobbyDraftExp} transparent animationType="slide">
                <View style={styles.sheetOverlay}>
                    <View style={styles.sheetCard}>
                        {lobbyDraftExp && (
                            <View>
                                <View style={styles.sheetHeader}>
                                    <Text style={styles.sheetTitle}>{lobbyDraftExp.emoji} {lobbyDraftExp.name}</Text>
                                    <TouchableOpacity onPress={() => setLobbyDraftExp(null)}>
                                        <Text style={styles.sheetClose}>✕</Text>
                                    </TouchableOpacity>
                                </View>

                                {/* Switch Experience Quick Chips if came from Contacts */}
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.expPickerRow}>
                                    {STOCK_EXPERIENCES.map(exp => (
                                        <TouchableOpacity
                                            key={exp.id}
                                            style={[styles.expMiniChip, exp.slug === lobbyDraftExp.slug && styles.expMiniChipActive]}
                                            onPress={() => setLobbyDraftExp(exp)}
                                        >
                                            <Text style={styles.expMiniText}>{exp.emoji} {exp.name}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>

                                {/* Mode Selector */}
                                <Text style={styles.fieldLabel}>LOBBY TYPE</Text>
                                <View style={styles.modeRow}>
                                    {[
                                        { key: '1v1', label: '1v1 Match' },
                                        { key: 'group', label: 'Group Lobby' },
                                        { key: 'spectator', label: 'Open + Spectators' },
                                    ].map(m => (
                                        <TouchableOpacity
                                            key={m.key}
                                            style={[styles.modePill, lobbyMode === m.key && styles.modePillActive]}
                                            onPress={() => setLobbyMode(m.key)}
                                        >
                                            <Text style={[styles.modePillText, lobbyMode === m.key && styles.modePillTextActive]}>
                                                {m.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                {/* Optional Lobby Name */}
                                <Text style={styles.fieldLabel}>LOBBY / SQUAD NAME (OPTIONAL)</Text>
                                <TextInput
                                    style={styles.nameInput}
                                    value={lobbyNameInput}
                                    onChangeText={setLobbyNameInput}
                                    placeholder="e.g. Friday Night Crew"
                                    maxLength={32}
                                />

                                {/* Quick Contacts Picker */}
                                <View style={styles.contactPickHeader}>
                                    <Text style={styles.fieldLabel}>INVITE CONTACTS ({selectedContacts.length})</Text>
                                    {contactsPermission !== 'granted' && (
                                        <TouchableOpacity onPress={loadPhoneContacts}>
                                            <Text style={styles.linkText}>Connect Contacts</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                                {contactsList.length > 0 && (
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.contactChipsRow}>
                                        {contactsList.slice(0, 20).map(c => {
                                            const active = selectedContacts.some(s => s.id === c.id);
                                            return (
                                                <TouchableOpacity
                                                    key={c.id}
                                                    style={[styles.contactChip, active && styles.contactChipActive]}
                                                    onPress={() => toggleContactSelection(c)}
                                                >
                                                    <Text style={[styles.contactChipText, active && styles.contactChipTextActive]}>
                                                        {active ? '✓ ' : '+ '}{c.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                )}

                                {/* Launch Buttons */}
                                <View style={styles.sheetActions}>
                                    <TouchableOpacity
                                        style={styles.whatsappBtn}
                                        activeOpacity={0.85}
                                        onPress={() => createAndLaunchLobby('whatsapp')}
                                    >
                                        <Text style={styles.whatsappBtnText}>💬 Create & Send to WhatsApp</Text>
                                    </TouchableOpacity>
                                    <View style={styles.secondaryActionRow}>
                                        <TouchableOpacity
                                            style={styles.shareBtn}
                                            activeOpacity={0.85}
                                            onPress={() => createAndLaunchLobby('share')}
                                        >
                                            <Text style={styles.shareBtnText}>Share Link</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.soloBtn}
                                            activeOpacity={0.85}
                                            onPress={() => createAndLaunchLobby('none')}
                                        >
                                            <Text style={styles.soloBtnText}>Open Lobby</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>

            {/* 1-Time Display Name Modal */}
            <Modal visible={showNameModal} transparent animationType="fade">
                <View style={styles.infoOverlay}>
                    <View style={styles.infoCard}>
                        <Text style={styles.infoTitle}>👋 What name should friends see?</Text>
                        <Text style={styles.infoBody}>
                            Your name shows up on lobbies and turn alerts so your friends always know who they are playing with.
                        </Text>
                        <TextInput
                            style={styles.nameInput}
                            value={nameDraft}
                            onChangeText={setNameDraft}
                            placeholder="e.g. Alex"
                            maxLength={24}
                            autoFocus
                            returnKeyType="done"
                            onSubmitEditing={saveDisplayName}
                        />
                        <TouchableOpacity
                            style={styles.infoCloseBtn}
                            onPress={saveDisplayName}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.infoCloseBtnText}>Save Name</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Full-Screen Experience WebView */}
            <Modal visible={!!activeSession} animationType="slide">
                <SafeAreaView style={styles.modalFullContainer}>
                    <View style={styles.webviewHeader}>
                        <View style={styles.webviewTitleWrap}>
                            <Text style={styles.webviewTitle} numberOfLines={1}>
                                {activeSession
                                    ? (activeSession.lobbyName
                                        ? `${activeSession.emoji} ${activeSession.lobbyName}`
                                        : `${activeSession.emoji} ${activeSession.name}`)
                                    : 'CVOS Lobby'}
                            </Text>
                        </View>
                        <View style={styles.webviewActions}>
                            {activeSession && (
                                <>
                                    <TouchableOpacity
                                        style={styles.chatBtnWrap}
                                        onPress={() => setShowLobbyChat(true)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.chatBtnText}>💬 Chat</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.switchBtnWrap}
                                        onPress={() => setShowSwitchModal(true)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.switchBtnText}>Switch</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.inviteBtnWrap}
                                        onPress={() => shareInvite(activeSession.name, activeSession.emoji, activeSession.target, activeSession.roomId, activeSession.lobbyName, false)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.inviteBtnText}>Invite</Text>
                                    </TouchableOpacity>
                                </>
                            )}
                            <TouchableOpacity
                                style={styles.doneBtnWrap}
                                onPress={() => {
                                    setActiveSession(null);
                                    setShowLobbyChat(false);
                                    setShowSwitchModal(false);
                                    fetchActiveSessions();
                                }}
                                activeOpacity={0.75}
                            >
                                <Text style={styles.doneBtnText}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    {activeSession && (
                        <WebView
                            source={{ uri: activeSession.url }}
                            style={{ flex: 1 }}
                            allowsInlineMediaPlayback
                            injectedJavaScriptBeforeContentLoaded="window.CVOS_IN_APP = true;"
                        />
                    )}

                    {/* Switch Activity Drawer (stay in same lobby room) */}
                    <Modal visible={showSwitchModal} transparent animationType="slide">
                        <View style={styles.sheetOverlay}>
                            <View style={styles.sheetCard}>
                                <View style={styles.sheetHeader}>
                                    <Text style={styles.sheetTitle}>Switch Activity (Same Lobby)</Text>
                                    <TouchableOpacity onPress={() => setShowSwitchModal(false)}>
                                        <Text style={styles.sheetClose}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                                <ScrollView style={{ maxHeight: 340 }}>
                                    <View style={styles.bentoGrid}>
                                        {STOCK_EXPERIENCES.map(exp => (
                                            <TouchableOpacity
                                                key={exp.id}
                                                style={styles.switchGridItem}
                                                onPress={() => switchLobbyActivity(exp)}
                                            >
                                                <Text style={styles.switchEmoji}>{exp.emoji}</Text>
                                                <Text style={styles.switchName} numberOfLines={1}>{exp.name}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </ScrollView>
                            </View>
                        </View>
                    </Modal>

                    {/* Lobby Text Chat Drawer */}
                    <Modal visible={showLobbyChat} transparent animationType="slide">
                        <View style={styles.sheetOverlay}>
                            <View style={styles.chatSheetCard}>
                                <View style={styles.sheetHeader}>
                                    <Text style={styles.sheetTitle}>💬 Lobby Chat</Text>
                                    <TouchableOpacity onPress={() => setShowLobbyChat(false)}>
                                        <Text style={styles.sheetClose}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                                <ScrollView style={styles.chatScroll} contentContainerStyle={{ paddingBottom: 10 }}>
                                    {lobbyMessages.length === 0 ? (
                                        <Text style={styles.chatEmpty}>No messages yet — say hi or drop a quick reaction!</Text>
                                    ) : (
                                        lobbyMessages.map(m => (
                                            <View key={m.id} style={[styles.chatMsgRow, m.isSystem && styles.chatMsgSystem]}>
                                                {!m.isSystem && <Text style={styles.chatMsgSender}>{m.displayName}</Text>}
                                                <Text style={[styles.chatMsgText, m.isSystem && styles.chatMsgSystemText]}>{m.text}</Text>
                                            </View>
                                        ))
                                    )}
                                </ScrollView>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickReactRow}>
                                    {['🔥', '😂', 'GG!', 'Rematch?', 'Wait for me!'].map(q => (
                                        <TouchableOpacity key={q} style={styles.quickReactChip} onPress={() => sendLobbyMessage(q)}>
                                            <Text style={styles.quickReactText}>{q}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                                <View style={styles.chatInputRow}>
                                    <TextInput
                                        style={styles.chatInput}
                                        value={chatDraft}
                                        onChangeText={setChatDraft}
                                        placeholder="Message the lobby..."
                                        returnKeyType="send"
                                        onSubmitEditing={() => sendLobbyMessage(null)}
                                    />
                                    <TouchableOpacity style={styles.chatSendBtn} onPress={() => sendLobbyMessage(null)}>
                                        <Text style={styles.chatSendBtnText}>Send</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    </Modal>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.colors.bgApp },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: THEME.spacing.lg,
        paddingTop: Platform.OS === 'android' ? 14 : 6,
        paddingBottom: THEME.spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: THEME.colors.borderSubtle,
        backgroundColor: THEME.colors.surfaceElevated,
    },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    brandLogoCircle: {
        width: 34, height: 34, borderRadius: 12,
        backgroundColor: THEME.colors.brandPrimary,
        alignItems: 'center', justifyContent: 'center',
    },
    brandLogoText: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
    brandTitle: { fontSize: 15, fontWeight: '800', color: THEME.colors.textPrimary, letterSpacing: -0.2 },
    brandSubtitle: { fontSize: 11, color: THEME.colors.textSecondary, fontWeight: '500' },
    profilePill: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 5,
        borderRadius: THEME.radii.pill, borderWidth: 1, borderColor: '#A7F3D0',
    },
    statusLiveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: THEME.colors.success },
    profilePillText: { fontSize: 12, fontWeight: '800', color: '#065F46' },

    mainScroll: { flex: 1 },
    mainScrollContent: { padding: THEME.spacing.lg, paddingBottom: 32 },

    heroCard: {
        backgroundColor: THEME.colors.brandPrimary,
        borderRadius: THEME.radii.card,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 18,
        ...THEME.shadows.card,
    },
    heroTextWrap: { flex: 1, paddingRight: 10 },
    heroTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginBottom: 3 },
    heroSub: { fontSize: 12, color: '#DBEAFE', lineHeight: 16 },
    heroBtn: {
        backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 9,
        borderRadius: THEME.radii.pill,
    },
    heroBtnText: { color: THEME.colors.brandPrimary, fontSize: 12, fontWeight: '800' },

    sectionBlock: { marginBottom: 20 },
    sectionHeading: {
        fontSize: 11, fontWeight: '800', color: THEME.colors.textSecondary,
        letterSpacing: 0.8, marginBottom: 10,
    },
    sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    activeCountBadge: {
        fontSize: 11, fontWeight: '700', color: THEME.colors.brandPrimary,
        backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: THEME.radii.pill,
    },

    squadScroll: { gap: 10, paddingBottom: 4 },
    squadChip: {
        backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, ...THEME.shadows.soft,
    },
    squadChipTitle: { fontSize: 13, fontWeight: '700', color: THEME.colors.textPrimary },
    squadChipSub: { fontSize: 11, color: THEME.colors.textSecondary, marginTop: 2 },

    activeSessionCard: {
        backgroundColor: THEME.colors.surfaceCard, padding: 14, borderRadius: THEME.radii.card,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, flexDirection: 'row', alignItems: 'center',
        ...THEME.shadows.card, marginBottom: 10,
    },
    sessionIconBox: {
        width: 44, height: 44, borderRadius: 14, backgroundColor: '#EFF6FF',
        alignItems: 'center', justifyContent: 'center', marginRight: 12,
        borderWidth: 1, borderColor: '#DBEAFE',
    },
    sessionEmoji: { fontSize: 22 },
    sessionMeta: { flex: 1, marginRight: 6 },
    sessionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    sessionGameTitle: { fontSize: 14, fontWeight: '700', color: THEME.colors.textPrimary, flexShrink: 1 },
    statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
    statusBadgeTurn: { backgroundColor: THEME.colors.successBg },
    statusBadgeWait: { backgroundColor: THEME.colors.surfaceMuted },
    statusBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
    statusBadgeTextTurn: { color: THEME.colors.success },
    statusBadgeTextWait: { color: THEME.colors.textSecondary },
    sessionOpponent: { fontSize: 12, color: THEME.colors.textSecondary, marginTop: 3 },
    sessionShareBtn: {
        backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 7,
        borderRadius: THEME.radii.pill, marginRight: 6, borderWidth: 1, borderColor: '#BFDBFE',
    },
    sessionShareBtnText: { color: THEME.colors.brandPrimary, fontSize: 12, fontWeight: '700' },
    resumeButton: {
        backgroundColor: THEME.colors.brandPrimary, paddingHorizontal: 13, paddingVertical: 7,
        borderRadius: THEME.radii.pill,
    },
    resumeButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

    emptySessionCard: {
        backgroundColor: THEME.colors.surfaceCard, padding: 18, borderRadius: THEME.radii.card,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    emptySessionTitle: { fontSize: 14, fontWeight: '700', color: THEME.colors.textPrimary, marginBottom: 4 },
    emptySessionSub: { fontSize: 12, color: THEME.colors.textSecondary, lineHeight: 17 },

    // Bento Grid for Explore Tab
    bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    bentoCard: {
        width: '48%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, ...THEME.shadows.soft,
    },
    bentoCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    bentoIconWrap: {
        width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9',
        alignItems: 'center', justifyContent: 'center',
    },
    bentoEmoji: { fontSize: 20 },
    hotBadge: { backgroundColor: '#FEF2F2', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
    hotBadgeText: { fontSize: 9, fontWeight: '800', color: '#DC2626' },
    bentoTitle: { fontSize: 14, fontWeight: '700', color: THEME.colors.textPrimary },
    bentoSub: { fontSize: 11, color: THEME.colors.textSecondary, marginTop: 2 },

    // Contacts Tab
    contactsPromptCard: {
        backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, alignItems: 'center',
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, ...THEME.shadows.card,
    },
    contactsPromptEmoji: { fontSize: 36, marginBottom: 8 },
    contactsPromptTitle: { fontSize: 16, fontWeight: '800', color: THEME.colors.textPrimary, marginBottom: 6 },
    contactsPromptSub: { fontSize: 13, color: THEME.colors.textSecondary, textAlign: 'center', lineHeight: 19, marginBottom: 16 },
    contactsAllowBtn: {
        backgroundColor: THEME.colors.brandPrimary, borderRadius: 14,
        paddingHorizontal: 20, paddingVertical: 12,
    },
    contactsAllowBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
    searchInput: {
        backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, marginBottom: 12, fontSize: 14,
        color: THEME.colors.textPrimary,
    },
    contactRow: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
        padding: 12, borderRadius: 16, marginBottom: 8,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    contactAvatar: {
        width: 38, height: 38, borderRadius: 19, backgroundColor: '#EFF6FF',
        alignItems: 'center', justifyContent: 'center', marginRight: 12,
    },
    contactAvatarText: { fontSize: 15, fontWeight: '800', color: THEME.colors.brandPrimary },
    contactMeta: { flex: 1 },
    contactName: { fontSize: 14, fontWeight: '700', color: THEME.colors.textPrimary },
    contactPhone: { fontSize: 11, color: THEME.colors.textSecondary, marginTop: 1 },
    challengeBtn: {
        backgroundColor: '#EFF6FF', paddingHorizontal: 12, paddingVertical: 7,
        borderRadius: THEME.radii.pill, borderWidth: 1, borderColor: '#BFDBFE',
    },
    challengeBtnText: { fontSize: 12, fontWeight: '700', color: THEME.colors.brandPrimary },
    emptyContactsText: { textAlign: 'center', color: THEME.colors.textSecondary, marginTop: 20, fontSize: 13 },

    // Bottom Navigation
    bottomNav: {
        flexDirection: 'row', backgroundColor: '#FFFFFF',
        borderTopWidth: 1, borderTopColor: THEME.colors.borderSubtle,
        paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 20 : 10,
        paddingHorizontal: 12,
    },
    navItem: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12 },
    navItemActive: { backgroundColor: '#EFF6FF' },
    navIcon: { fontSize: 18, marginBottom: 2 },
    navLabel: { fontSize: 11, fontWeight: '600', color: THEME.colors.textSecondary },
    navLabelActive: { color: THEME.colors.brandPrimary, fontWeight: '800' },

    // Create Lobby Sheet
    sheetOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
    sheetCard: {
        backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26,
        padding: 20, paddingBottom: Platform.OS === 'ios' ? 34 : 22,
    },
    sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sheetTitle: { fontSize: 18, fontWeight: '800', color: THEME.colors.textPrimary },
    sheetClose: { fontSize: 18, color: THEME.colors.textSecondary, padding: 4 },
    expPickerRow: { marginBottom: 14 },
    expMiniChip: {
        backgroundColor: '#F1F5F9', paddingHorizontal: 11, paddingVertical: 6,
        borderRadius: 999, marginRight: 8,
    },
    expMiniChipActive: { backgroundColor: '#DBEAFE' },
    expMiniText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textPrimary },
    fieldLabel: { fontSize: 10, fontWeight: '800', color: THEME.colors.textSecondary, letterSpacing: 0.7, marginBottom: 6 },
    modeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    modePill: {
        flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 8, borderRadius: 12, alignItems: 'center',
    },
    modePillActive: { backgroundColor: THEME.colors.brandPrimary },
    modePillText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textSecondary },
    modePillTextActive: { color: '#FFFFFF' },
    contactPickHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    linkText: { fontSize: 12, fontWeight: '700', color: THEME.colors.brandPrimary },
    contactChipsRow: { marginBottom: 14 },
    contactChip: {
        backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 7,
        borderRadius: 999, marginRight: 8,
    },
    contactChipActive: { backgroundColor: '#DBEAFE' },
    contactChipText: { fontSize: 12, fontWeight: '600', color: THEME.colors.textPrimary },
    contactChipTextActive: { color: THEME.colors.brandPrimary, fontWeight: '700' },
    sheetActions: { gap: 8, marginTop: 4 },
    whatsappBtn: {
        backgroundColor: '#16A34A', borderRadius: 14, paddingVertical: 13, alignItems: 'center',
    },
    whatsappBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    secondaryActionRow: { flexDirection: 'row', gap: 8 },
    shareBtn: {
        flex: 1, backgroundColor: '#EFF6FF', borderRadius: 14, paddingVertical: 12,
        alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE',
    },
    shareBtnText: { color: THEME.colors.brandPrimary, fontSize: 13, fontWeight: '700' },
    soloBtn: {
        flex: 1, backgroundColor: '#0F172A', borderRadius: 14, paddingVertical: 12, alignItems: 'center',
    },
    soloBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

    // Modals & WebView
    infoOverlay: {
        flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)',
        justifyContent: 'center', alignItems: 'center', padding: 24,
    },
    infoCard: {
        backgroundColor: '#FFFFFF', borderRadius: 24, padding: 22,
        width: '100%', maxWidth: 380, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    infoTitle: { fontSize: 17, fontWeight: '800', color: THEME.colors.textPrimary, marginBottom: 10 },
    infoBody: { fontSize: 13, lineHeight: 19, color: THEME.colors.textSecondary, marginBottom: 10 },
    infoCloseBtn: {
        marginTop: 6, backgroundColor: THEME.colors.brandPrimary,
        borderRadius: 14, paddingVertical: 11, alignItems: 'center',
    },
    infoCloseBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
    nameInput: {
        borderWidth: 1.5, borderColor: THEME.colors.borderProminent, borderRadius: 14,
        paddingHorizontal: 14, paddingVertical: 11, fontSize: 15,
        color: THEME.colors.textPrimary, backgroundColor: '#F8FAFC', marginBottom: 12,
    },
    modalFullContainer: { flex: 1, backgroundColor: '#0F172A' },
    webviewHeader: {
        height: 48, backgroundColor: '#1E293B', flexDirection: 'row',
        justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16,
        borderBottomWidth: 1, borderBottomColor: '#334155',
    },
    webviewTitleWrap: { flex: 1 },
    webviewTitle: { fontSize: 14, fontWeight: '700', color: '#F8FAFC' },
    webviewActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    inviteBtnWrap: {
        paddingHorizontal: 12, paddingVertical: 5,
        backgroundColor: THEME.colors.brandPrimary, borderRadius: THEME.radii.pill,
    },
    inviteBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
    doneBtnWrap: {
        paddingHorizontal: 12, paddingVertical: 5,
        backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: THEME.radii.pill,
    },
    doneBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
    availabilityBar: {
        backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, marginBottom: 16,
    },
    availabilityLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    availDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: THEME.colors.success },
    availDotBusy: { backgroundColor: '#F59E0B' },
    availabilityText: { fontSize: 13, fontWeight: '700', color: THEME.colors.textPrimary },
    availabilityTap: { fontSize: 11, fontWeight: '600', color: THEME.colors.brandPrimary },
    squadTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    streakBadge: { fontSize: 11, fontWeight: '800', color: '#EA580C', backgroundColor: '#FFF7ED', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
    chatBtnWrap: {
        paddingHorizontal: 10, paddingVertical: 5,
        backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: THEME.radii.pill,
    },
    chatBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
    switchBtnWrap: {
        paddingHorizontal: 10, paddingVertical: 5,
        backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: THEME.radii.pill,
    },
    switchBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
    switchGridItem: {
        width: '48%', backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12,
        flexDirection: 'row', alignItems: 'center', gap: 8,
        borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    switchEmoji: { fontSize: 18 },
    switchName: { fontSize: 13, fontWeight: '700', color: THEME.colors.textPrimary, flex: 1 },
    chatSheetCard: {
        backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26,
        padding: 18, paddingBottom: Platform.OS === 'ios' ? 30 : 18, maxHeight: '75%',
    },
    chatScroll: { maxHeight: 260, marginBottom: 10 },
    chatEmpty: { textAlign: 'center', color: THEME.colors.textSecondary, fontSize: 13, paddingVertical: 28 },
    chatMsgRow: {
        backgroundColor: '#F1F5F9', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
        marginBottom: 8, alignSelf: 'flex-start', maxWidth: '88%',
    },
    chatMsgSystem: { alignSelf: 'center', backgroundColor: '#EFF6FF' },
    chatMsgSender: { fontSize: 11, fontWeight: '800', color: THEME.colors.brandPrimary, marginBottom: 2 },
    chatMsgText: { fontSize: 13, color: THEME.colors.textPrimary },
    chatMsgSystemText: { fontSize: 12, color: '#1E40AF', fontWeight: '600' },
    quickReactRow: { marginBottom: 10, maxHeight: 34 },
    quickReactChip: {
        backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: THEME.colors.borderSubtle,
        borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
    },
    quickReactText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textPrimary },
    chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    chatInput: {
        flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: THEME.colors.borderSubtle,
        borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: THEME.colors.textPrimary,
    },
    chatSendBtn: {
        backgroundColor: THEME.colors.brandPrimary, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 11,
    },
    chatSendBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
