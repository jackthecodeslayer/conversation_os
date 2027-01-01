import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView,
    SafeAreaView, Platform, StatusBar, Share, TextInput, Linking, Animated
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
    { id: '1', name: 'Chess', fullName: 'Chess Masters', emoji: '♟️', category: 'Board', group: 'board', slug: 'chess', pill: 'Active Turn', tint: '#E7EFE9', isHot: true },
    { id: '2', name: 'Uno', fullName: 'Uno Live', emoji: '🃏', category: 'Party', group: 'party', slug: 'uno', pill: 'Your turn', tint: '#F5EAE4', isHot: true },
    { id: '3', name: 'Whiteboard', fullName: 'Whiteboard', emoji: '✏️', category: 'Tools', group: 'tools', slug: 'whiteboard', pill: 'Your turn', tint: '#F4EFE4', isHot: true },
    { id: '4', name: 'Wordle Blitz', fullName: 'Wordle Blitz', emoji: '🟩', category: 'Board', group: 'board', slug: 'wordle', pill: 'Quick', tint: '#E8F0E8', isHot: true },
    { id: '5', name: 'Connect 4', fullName: 'Connect 4', emoji: '🔴', category: 'Board', group: 'board', slug: 'connect-four', pill: '2 Players', tint: '#F5E8E8' },

    // Productivity & Collaboration Tools
    { id: '6', name: 'Splitter', fullName: 'Bill Splitter', emoji: '🧾', category: 'Tools', group: 'tools', slug: 'splitter', pill: 'Receipt OCR', tint: '#E8EFEF', isHot: true },
    { id: '7', name: 'Planner', fullName: 'Group Planner', emoji: '📅', category: 'Tools', group: 'tools', slug: 'planner', pill: 'Schedule', tint: '#EAEBF4' },

    // Social Party & Arcade Games
    { id: '8', name: 'Undercover', fullName: 'Undercover', emoji: '🕵️', category: 'Party', group: 'party', slug: 'undercover', pill: 'Bluffing', tint: '#ECEAF2' },
    { id: '9', name: 'Scribble', fullName: 'Scribble Chat', emoji: '🎨', category: 'Party', group: 'party', slug: 'scribble', pill: 'Draw & Guess', tint: '#F5EDE4' },
    { id: '10', name: 'Trivia Blitz', fullName: 'Trivia Blitz', emoji: '🎯', category: 'Party', group: 'party', slug: 'trivia', pill: '10s Rounds', tint: '#F4E8EE' },
    { id: '11', name: 'Flick Darts', fullName: 'Flick Darts', emoji: '🎯', category: 'Board', group: 'board', slug: 'darts', pill: 'Arcade', tint: '#EFECE6' },
    { id: '12', name: 'Archery', fullName: 'Archery Clash', emoji: '🏹', category: 'Board', group: 'board', slug: 'archery', pill: 'Arcade', tint: '#E9EFEA' },
    { id: '13', name: 'Word Forge', fullName: 'Word Forge', emoji: '🔤', category: 'Board', group: 'board', slug: 'word-forge', pill: 'Word Grid', tint: '#F2EFE4' },
    { id: '14', name: 'Tic-Tac-Toe', fullName: 'Tic-Tac-Toe', emoji: '❌', category: 'Board', group: 'board', slug: 'tictactoe', pill: '1 Min', tint: '#EFE9E9' },
];

const PEEK_FRIENDS = [
    { id: 'p1', init: 'S', bg: '#FDE2D8', bubble: 'Your move!' },
    { id: 'p2', init: 'M', bg: '#FDF3D0', bubble: null },
    { id: 'p3', init: 'L', bg: '#DCEEFB', bubble: 'On it' },
    { id: 'p4', init: 'A', bg: '#FBE4DF', bubble: 'Sketching' },
];

export default function App() {
    const [activeTab, setActiveTab] = useState('deck'); // 'deck' | 'crew' | 'lounge'
    const [loungeFilter, setLoungeFilter] = useState('all'); // 'all' | 'board' | 'party' | 'tools'
    const [centerIdx, setCenterIdx] = useState(0); // Centered card in the 3-card fan
    const deckScaleAnim = useRef(new Animated.Value(1)).current;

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

    // Card Action / Deal Sheet
    const [lobbyDraftExp, setLobbyDraftExp] = useState(null);
    const [lobbyDraftExisting, setLobbyDraftExisting] = useState(null);
    const [lobbyMode, setLobbyMode] = useState('1v1');
    const [lobbyNameInput, setLobbyNameInput] = useState('');
    const [selectedContacts, setSelectedContacts] = useState([]);

    // Active Table Drawers (Chat & Switch Card)
    const [showLobbyChat, setShowLobbyChat] = useState(false);
    const [showSwitchModal, setShowSwitchModal] = useState(false);
    const [lobbyMessages, setLobbyMessages] = useState([]);
    const [chatDraft, setChatDraft] = useState('');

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

    const openDealSheet = (exp, preselectedContact = null, existingSession = null) => {
        setLobbyDraftExp(exp);
        setLobbyDraftExisting(existingSession);
        setLobbyMode(preselectedContact ? '1v1' : '1v1');
        setLobbyNameInput(existingSession?.lobbyName || '');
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
        const roomId = lobbyDraftExisting?.roomId || `cvos-${exp.slug}-${Math.random().toString(36).slice(2, 8)}`;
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
                gameName: exp.fullName || exp.name,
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
            : (lobbyDraftExisting?.opponentName || 'Open Table');

        setActiveSessions(prev => [
            {
                id: roomId,
                roomId,
                gameName: exp.fullName || exp.name,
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
        setLobbyDraftExisting(null);
        setActiveSession({
            name: exp.fullName || exp.name,
            emoji: exp.emoji,
            target: exp.slug,
            roomId,
            lobbyName: trimmedLobbyName || null,
            url: fullUrl,
        });

        if (deliveryMethod === 'whatsapp') {
            shareInvite(exp.fullName || exp.name, exp.emoji, exp.slug, roomId, trimmedLobbyName, true);
        } else if (deliveryMethod === 'share') {
            shareInvite(exp.fullName || exp.name, exp.emoji, exp.slug, roomId, trimmedLobbyName, false);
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
            name: exp.fullName || exp.name,
            emoji: exp.emoji,
            target: exp.slug,
            url: newUrl,
        }));

        fetch(`${CVOS_BACKEND_URL}/api/sessions/${encodeURIComponent(activeSession.roomId)}/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                slug: exp.slug,
                gameName: exp.fullName || exp.name,
                emoji: exp.emoji,
                userId,
                displayName: myName,
            })
        }).catch(() => {});
    };

    // Build the 3-card hand for the Home Deck (live sessions first, then flagship stock cards)
    const deckHand = (() => {
        const mappedSessions = activeSessions.slice(0, 3).map(s => {
            const stock = STOCK_EXPERIENCES.find(e => e.slug === s.target) || STOCK_EXPERIENCES[0];
            return {
                id: s.roomId,
                title: stock.name,
                fullName: s.gameName,
                emoji: s.emoji || stock.emoji,
                pill: s.isMyTurn ? 'Active Turn' : 'Waiting',
                sub: s.opponentName,
                tint: stock.tint,
                exp: stock,
                session: s,
            };
        });
        const defaults = [STOCK_EXPERIENCES[0], STOCK_EXPERIENCES[1], STOCK_EXPERIENCES[2]].map(e => ({
            id: `stock-${e.slug}`,
            title: e.name,
            fullName: e.fullName,
            emoji: e.emoji,
            pill: e.pill,
            sub: e.category,
            tint: e.tint,
            exp: e,
            session: null,
        }));
        const merged = [...mappedSessions];
        for (const d of defaults) {
            if (merged.length < 3 && !merged.some(m => m.exp.slug === d.exp.slug)) {
                merged.push(d);
            }
        }
        return merged.slice(0, 3);
    })();

    const safeCenter = centerIdx % deckHand.length;
    const leftIdx = (safeCenter + 2) % 3;
    const rightIdx = (safeCenter + 1) % 3;

    const handleCardPress = (idx) => {
        if (idx === safeCenter) {
            const item = deckHand[idx];
            if (item.session) {
                openDealSheet(item.exp, null, item.session);
            } else {
                openDealSheet(item.exp);
            }
        } else {
            deckScaleAnim.setValue(0.95);
            setCenterIdx(idx);
            Animated.spring(deckScaleAnim, {
                toValue: 1,
                friction: 6,
                tension: 90,
                useNativeDriver: true,
            }).start();
        }
    };

    const filteredLounge = loungeFilter === 'all'
        ? STOCK_EXPERIENCES
        : STOCK_EXPERIENCES.filter(e => e.group === loungeFilter);

    const filteredContacts = contactsList.filter(c =>
        c.name.toLowerCase().includes(contactSearch.trim().toLowerCase())
    );

    const activeSquadLabel = savedSquads[0]?.name?.toUpperCase() || (displayName ? `${displayName.toUpperCase()}'S DECK` : 'SUNDAY CREW');

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />

            {/* MAIN CONTENT */}
            <View style={styles.mainWrap}>
                {activeTab === 'deck' && (
                    <View style={styles.deckScreen}>
                        {/* Editorial Tabletop Header */}
                        <View style={styles.editorialHeader}>
                            <View style={styles.headerTopRow}>
                                <TouchableOpacity
                                    style={styles.eyebrowPill}
                                    activeOpacity={0.75}
                                    onPress={() => {
                                        setNameDraft(displayName);
                                        setShowNameModal(true);
                                    }}
                                >
                                    <Text style={styles.eyebrowText}>{activeSquadLabel}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.dealNewPill}
                                    activeOpacity={0.8}
                                    onPress={() => setActiveTab('lounge')}
                                >
                                    <Text style={styles.dealNewPillText}>+ Deal Card</Text>
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.heroDisplayTitle}>Your Turn</Text>
                        </View>

                        {/* Peeking Friends & Speech Bubbles */}
                        <View style={styles.peekSection}>
                            <View style={styles.speechRow}>
                                {PEEK_FRIENDS.map((f, i) => (
                                    <View key={f.id} style={styles.speechSlot}>
                                        {f.bubble ? (
                                            <View style={[styles.speechBubble, i === 2 && styles.speechBubbleHigh]}>
                                                <Text style={styles.speechText}>{f.bubble}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                ))}
                            </View>
                            <View style={styles.avatarRow}>
                                {PEEK_FRIENDS.map((f) => (
                                    <View key={f.id} style={[styles.peekAvatar, { backgroundColor: f.bg }]}>
                                        <Text style={styles.peekAvatarText}>{f.init}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>

                        {/* Fanned 3-Card Hand */}
                        <View style={styles.fanStage}>
                            {[
                                { idx: leftIdx, style: styles.cardLeft },
                                { idx: rightIdx, style: styles.cardRight },
                                { idx: safeCenter, style: styles.cardCenter },
                            ].map(({ idx, style }) => {
                                const card = deckHand[idx];
                                const isCenter = idx === safeCenter;
                                return (
                                    <Animated.View
                                        key={card.id}
                                        style={[
                                            styles.playingCard,
                                            style,
                                            isCenter && { transform: [{ scale: deckScaleAnim }] },
                                        ]}
                                    >
                                        <TouchableOpacity
                                            style={styles.playingCardInner}
                                            activeOpacity={0.92}
                                            onPress={() => handleCardPress(idx)}
                                        >
                                            <View style={[styles.cardArtWindow, { backgroundColor: card.tint }]}>
                                                <View style={styles.cardBadgePill}>
                                                    <Text style={styles.cardBadgeText}>{card.pill}</Text>
                                                </View>
                                                <Text style={styles.cardArtPlaceholderEmoji}>{card.emoji}</Text>
                                                <Text style={styles.cardArtSub}>{card.sub}</Text>
                                            </View>
                                            <Text style={styles.cardTitle} numberOfLines={1}>{card.title}</Text>
                                        </TouchableOpacity>
                                    </Animated.View>
                                );
                            })}
                        </View>

                        <Text style={styles.fanHint}>Tap side cards to fan • Tap center card to play</Text>
                    </View>
                )}

                {activeTab === 'crew' && (
                    <ScrollView style={styles.scrollTab} contentContainerStyle={styles.scrollTabContent} showsVerticalScrollIndicator={false}>
                        <View style={styles.tabHeaderBlock}>
                            <View style={styles.eyebrowPill}>
                                <Text style={styles.eyebrowText}>YOUR CREW</Text>
                            </View>
                            <Text style={styles.tabDisplayTitle}>Friends</Text>
                        </View>

                        {/* Availability Status Card */}
                        <TouchableOpacity style={styles.availCard} activeOpacity={0.8} onPress={cycleAvailability}>
                            <View style={styles.availLeft}>
                                <View style={[styles.availDot, availability === 'Busy' && styles.availDotBusy]} />
                                <Text style={styles.availText}>{availability}</Text>
                            </View>
                            <Text style={styles.availTap}>Tap</Text>
                        </TouchableOpacity>

                        {/* Persistent Squad Decks */}
                        {savedSquads.length > 0 && (
                            <View style={styles.sectionBlock}>
                                <Text style={styles.sectionLabel}>SQUAD DECKS</Text>
                                <View style={styles.twoColGrid}>
                                    {savedSquads.map(sq => (
                                        <TouchableOpacity
                                            key={sq.id}
                                            style={styles.miniDeckCard}
                                            activeOpacity={0.85}
                                            onPress={() => {
                                                const exp = STOCK_EXPERIENCES.find(e => e.slug === sq.lastSlug) || STOCK_EXPERIENCES[0];
                                                resumeSession({
                                                    roomId: sq.roomId,
                                                    target: exp.slug,
                                                    gameName: exp.fullName,
                                                    emoji: exp.emoji,
                                                    lobbyName: sq.name,
                                                });
                                            }}
                                        >
                                            <View style={styles.miniDeckPillRow}>
                                                <Text style={styles.miniDeckPill}>Squad</Text>
                                                <Text style={styles.miniDeckStreak}>🔥 {sq.streakDays || 1}d</Text>
                                            </View>
                                            <Text style={styles.miniDeckTitle} numberOfLines={1}>{sq.name}</Text>
                                            <Text style={styles.miniDeckSub}>{sq.members?.length || 2} friends</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* Contacts Section */}
                        <View style={styles.sectionBlock}>
                            <Text style={styles.sectionLabel}>CONTACTS</Text>
                            {contactsPermission !== 'granted' ? (
                                <View style={styles.contactsPromptCard}>
                                    <Text style={styles.contactsPromptTitle}>Connect Phone Contacts</Text>
                                    <Text style={styles.contactsPromptSub}>
                                        Pick friends from your address book to deal a 1v1 or group card in one tap.
                                    </Text>
                                    <TouchableOpacity style={styles.darkPillBtn} onPress={loadPhoneContacts} activeOpacity={0.85}>
                                        <Text style={styles.darkPillBtnText}>Allow Contacts Access</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View>
                                    <TextInput
                                        style={styles.searchInput}
                                        value={contactSearch}
                                        onChangeText={setContactSearch}
                                        placeholder="Search contacts..."
                                        placeholderTextColor={THEME.colors.textMuted}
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
                                                style={styles.dealRowBtn}
                                                activeOpacity={0.8}
                                                onPress={() => openDealSheet(STOCK_EXPERIENCES[0], contact)}
                                            >
                                                <Text style={styles.dealRowBtnText}>Deal</Text>
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>
                    </ScrollView>
                )}

                {activeTab === 'lounge' && (
                    <View style={styles.loungeTab}>
                        <View style={styles.tabHeaderBlock}>
                            <View style={styles.eyebrowPill}>
                                <Text style={styles.eyebrowText}>14 CARDS</Text>
                            </View>
                            <Text style={styles.tabDisplayTitle}>Game Lounge</Text>
                        </View>

                        {/* Filter Pills */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterRowContent}>
                            {[
                                { k: 'all', l: 'All Cards' },
                                { k: 'board', l: 'Board' },
                                { k: 'party', l: 'Party' },
                                { k: 'tools', l: 'Tools' },
                            ].map(f => {
                                const active = loungeFilter === f.k;
                                return (
                                    <TouchableOpacity
                                        key={f.k}
                                        style={[styles.filterPill, active && styles.filterPillActive]}
                                        onPress={() => setLoungeFilter(f.k)}
                                    >
                                        <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>{f.l}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        {/* Collectible Playing Cards Grid */}
                        <ScrollView style={styles.loungeScroll} contentContainerStyle={styles.loungeGrid} showsVerticalScrollIndicator={false}>
                            {filteredLounge.map(exp => (
                                <TouchableOpacity
                                    key={exp.id}
                                    style={styles.loungeCard}
                                    activeOpacity={0.88}
                                    onPress={() => openDealSheet(exp)}
                                >
                                    <View style={[styles.loungeArtWindow, { backgroundColor: exp.tint }]}>
                                        <View style={styles.loungeCardPill}>
                                            <Text style={styles.loungeCardPillText}>{exp.pill}</Text>
                                        </View>
                                        <Text style={styles.loungeCardEmoji}>{exp.emoji}</Text>
                                    </View>
                                    <Text style={styles.loungeCardTitle} numberOfLines={1}>{exp.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}
            </View>

            {/* Floating Pill Bottom Dock (Exact Reference Match: Deck / Crew / Lounge) */}
            <View style={styles.floatingDockOuter}>
                <View style={styles.floatingDock}>
                    {[
                        { key: 'deck', icon: '🃏', label: 'Deck' },
                        { key: 'crew', icon: '👥', label: 'Crew' },
                        { key: 'lounge', icon: '🛋️', label: 'Lounge' },
                    ].map(tab => {
                        const active = activeTab === tab.key;
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                style={[styles.dockItem, active && styles.dockItemActive]}
                                activeOpacity={0.8}
                                onPress={() => setActiveTab(tab.key)}
                            >
                                <Text style={[styles.dockIcon, !active && styles.dockIconMuted]}>{tab.icon}</Text>
                                <Text style={[styles.dockLabel, active && styles.dockLabelActive]}>{tab.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* LAYER 2: Cream Card Action / Deal Sheet */}
            <Modal visible={!!lobbyDraftExp} transparent animationType="slide">
                <View style={styles.sheetOverlay}>
                    <View style={styles.sheetCard}>
                        {lobbyDraftExp && (
                            <View>
                                <View style={styles.sheetHandle} />
                                <View style={styles.sheetHeader}>
                                    <View style={[styles.sheetThumb, { backgroundColor: lobbyDraftExp.tint }]}>
                                        <Text style={styles.sheetThumbEmoji}>{lobbyDraftExp.emoji}</Text>
                                    </View>
                                    <View style={styles.sheetHeaderMeta}>
                                        <Text style={styles.sheetPill}>{lobbyDraftExp.pill}</Text>
                                        <Text style={styles.sheetTitle}>{lobbyDraftExp.fullName || lobbyDraftExp.name}</Text>
                                    </View>
                                    <TouchableOpacity
                                        style={styles.sheetCloseBtn}
                                        onPress={() => { setLobbyDraftExp(null); setLobbyDraftExisting(null); }}
                                    >
                                        <Text style={styles.sheetCloseText}>✕</Text>
                                    </TouchableOpacity>
                                </View>

                                {/* Switch Experience Chips if picking from Contacts */}
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.expPickerRow}>
                                    {STOCK_EXPERIENCES.map(exp => (
                                        <TouchableOpacity
                                            key={exp.id}
                                            style={[styles.expMiniChip, exp.slug === lobbyDraftExp.slug && styles.expMiniChipActive]}
                                            onPress={() => setLobbyDraftExp(exp)}
                                        >
                                            <Text style={[styles.expMiniText, exp.slug === lobbyDraftExp.slug && styles.expMiniTextActive]}>
                                                {exp.emoji} {exp.name}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>

                                <Text style={styles.fieldLabel}>TABLE TYPE</Text>
                                <View style={styles.modeRow}>
                                    {[
                                        { key: '1v1', label: '1v1 Match' },
                                        { key: 'group', label: 'Group Deck' },
                                        { key: 'spectator', label: 'Open Table' },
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

                                <Text style={styles.fieldLabel}>SQUAD / TABLE NAME (OPTIONAL)</Text>
                                <TextInput
                                    style={styles.paperInput}
                                    value={lobbyNameInput}
                                    onChangeText={setLobbyNameInput}
                                    placeholder="e.g. Sunday Crew"
                                    placeholderTextColor={THEME.colors.textMuted}
                                    maxLength={32}
                                />

                                <View style={styles.contactPickHeader}>
                                    <Text style={styles.fieldLabel}>INVITE CREW ({selectedContacts.length})</Text>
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

                                <View style={styles.sheetActions}>
                                    <TouchableOpacity
                                        style={styles.primaryTableBtn}
                                        activeOpacity={0.85}
                                        onPress={() => createAndLaunchLobby('none')}
                                    >
                                        <Text style={styles.primaryTableBtnText}>Play on Table →</Text>
                                    </TouchableOpacity>
                                    <View style={styles.secondaryActionRow}>
                                        <TouchableOpacity
                                            style={styles.whatsappBtn}
                                            activeOpacity={0.85}
                                            onPress={() => createAndLaunchLobby('whatsapp')}
                                        >
                                            <Text style={styles.whatsappBtnText}>Send to WhatsApp</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.shareBtn}
                                            activeOpacity={0.85}
                                            onPress={() => createAndLaunchLobby('share')}
                                        >
                                            <Text style={styles.shareBtnText}>Share Link</Text>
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
                        <Text style={styles.infoTitle}>What name should your crew see?</Text>
                        <Text style={styles.infoBody}>
                            Your name appears on your cards and turn alerts so friends always know whose move it is.
                        </Text>
                        <TextInput
                            style={styles.paperInput}
                            value={nameDraft}
                            onChangeText={setNameDraft}
                            placeholder="e.g. Alex"
                            placeholderTextColor={THEME.colors.textMuted}
                            maxLength={24}
                            autoFocus
                            returnKeyType="done"
                            onSubmitEditing={saveDisplayName}
                        />
                        <TouchableOpacity style={styles.primaryTableBtn} onPress={saveDisplayName} activeOpacity={0.85}>
                            <Text style={styles.primaryTableBtnText}>Save Name</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* LAYER 3: Full-Screen Active Table (Game + Chat & Switch Card Drawers) */}
            <Modal visible={!!activeSession} animationType="slide">
                <SafeAreaView style={styles.tableModalContainer}>
                    <View style={styles.tableHeader}>
                        <TouchableOpacity
                            style={styles.tableHeaderPill}
                            onPress={() => {
                                setActiveSession(null);
                                setShowLobbyChat(false);
                                setShowSwitchModal(false);
                                fetchActiveSessions();
                            }}
                            activeOpacity={0.75}
                        >
                            <Text style={styles.tableHeaderPillText}>← Deck</Text>
                        </TouchableOpacity>

                        <View style={styles.tableTitleWrap}>
                            <Text style={styles.tableTitle} numberOfLines={1}>
                                {activeSession
                                    ? (activeSession.lobbyName
                                        ? `${activeSession.emoji} ${activeSession.lobbyName}`
                                        : `${activeSession.emoji} ${activeSession.name}`)
                                    : 'Table'}
                            </Text>
                        </View>

                        <View style={styles.tableActions}>
                            {activeSession && (
                                <>
                                    <TouchableOpacity
                                        style={styles.tableHeaderPill}
                                        onPress={() => setShowLobbyChat(true)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.tableHeaderPillText}>Chat</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.tableHeaderPill}
                                        onPress={() => setShowSwitchModal(true)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.tableHeaderPillText}>Switch</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.tableInvitePill}
                                        onPress={() => shareInvite(activeSession.name, activeSession.emoji, activeSession.target, activeSession.roomId, activeSession.lobbyName, false)}
                                        activeOpacity={0.75}
                                    >
                                        <Text style={styles.tableInvitePillText}>Invite</Text>
                                    </TouchableOpacity>
                                </>
                            )}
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

                    {/* Switch Card Drawer (same roomId) */}
                    <Modal visible={showSwitchModal} transparent animationType="slide">
                        <View style={styles.sheetOverlay}>
                            <View style={styles.sheetCard}>
                                <View style={styles.sheetHandle} />
                                <View style={styles.switchHeader}>
                                    <Text style={styles.sheetTitle}>Deal Different Card</Text>
                                    <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setShowSwitchModal(false)}>
                                        <Text style={styles.sheetCloseText}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                                <ScrollView style={{ maxHeight: 360 }}>
                                    <View style={styles.twoColGrid}>
                                        {STOCK_EXPERIENCES.map(exp => (
                                            <TouchableOpacity
                                                key={exp.id}
                                                style={styles.switchCardItem}
                                                onPress={() => switchLobbyActivity(exp)}
                                            >
                                                <View style={[styles.switchArtMini, { backgroundColor: exp.tint }]}>
                                                    <Text style={{ fontSize: 18 }}>{exp.emoji}</Text>
                                                </View>
                                                <Text style={styles.switchCardTitle} numberOfLines={1}>{exp.name}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </ScrollView>
                            </View>
                        </View>
                    </Modal>

                    {/* Lobby Chat Drawer */}
                    <Modal visible={showLobbyChat} transparent animationType="slide">
                        <View style={styles.sheetOverlay}>
                            <View style={styles.chatSheetCard}>
                                <View style={styles.sheetHandle} />
                                <View style={styles.switchHeader}>
                                    <Text style={styles.sheetTitle}>Table Chat</Text>
                                    <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setShowLobbyChat(false)}>
                                        <Text style={styles.sheetCloseText}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                                <ScrollView style={styles.chatScroll} contentContainerStyle={{ paddingBottom: 10 }}>
                                    {lobbyMessages.length === 0 ? (
                                        <Text style={styles.chatEmpty}>No messages yet — drop a note or quick reaction!</Text>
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
                                    {['🔥', '😂', 'GG!', 'Rematch?', 'Your move!'].map(q => (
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
                                        placeholder="Message the table..."
                                        placeholderTextColor={THEME.colors.textMuted}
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
    mainWrap: { flex: 1 },

    // Deck Screen (Home)
    deckScreen: { flex: 1, justifyContent: 'space-between', paddingTop: Platform.OS === 'android' ? 18 : 8, paddingBottom: 8 },
    editorialHeader: { paddingHorizontal: 24 },
    headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    eyebrowPill: {
        alignSelf: 'flex-start',
        backgroundColor: THEME.colors.surfaceElevated,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: THEME.radii.pill,
    },
    eyebrowText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: THEME.colors.textPrimary },
    dealNewPill: {
        backgroundColor: THEME.colors.brandPrimary,
        paddingHorizontal: 13,
        paddingVertical: 6,
        borderRadius: THEME.radii.pill,
    },
    dealNewPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
    heroDisplayTitle: { fontSize: 40, fontWeight: '900', color: THEME.colors.textPrimary, letterSpacing: -1 },

    // Peeking Avatars & Speech Bubbles
    peekSection: { alignItems: 'center', marginTop: 6, zIndex: 5 },
    speechRow: { flexDirection: 'row', gap: 10, marginBottom: 4, paddingHorizontal: 16 },
    speechSlot: { minWidth: 56, alignItems: 'center' },
    speechBubble: {
        backgroundColor: THEME.colors.surfaceCard,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: THEME.radii.pill,
        ...THEME.shadows.soft,
    },
    speechBubbleHigh: { transform: [{ translateY: -6 }] },
    speechText: { fontSize: 10, fontWeight: '700', color: THEME.colors.textPrimary },
    avatarRow: { flexDirection: 'row', justifyContent: 'center' },
    peekAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        borderWidth: 2.5,
        borderColor: THEME.colors.surfaceCard,
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: -6,
        ...THEME.shadows.soft,
    },
    peekAvatarText: { fontSize: 16, fontWeight: '900', color: THEME.colors.textPrimary },

    // Fanned 3-Card Hand
    fanStage: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: -12, position: 'relative' },
    playingCard: {
        position: 'absolute',
        width: 210,
        height: 292,
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: THEME.radii.card,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.card,
    },
    playingCardInner: { flex: 1, padding: 12, justifyContent: 'space-between' },
    cardLeft: { left: 14, transform: [{ rotate: '-8deg' }, { scale: 0.9 }], zIndex: 1 },
    cardRight: { right: 14, transform: [{ rotate: '7deg' }, { scale: 0.9 }], zIndex: 1 },
    cardCenter: { zIndex: 10 },
    cardArtWindow: {
        flex: 1,
        borderRadius: 14,
        padding: 12,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    cardBadgePill: {
        alignSelf: 'flex-start',
        backgroundColor: THEME.colors.surfaceCard,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: THEME.radii.pill,
    },
    cardBadgeText: { fontSize: 10, fontWeight: '700', color: THEME.colors.textPrimary },
    cardArtPlaceholderEmoji: { fontSize: 56 },
    cardArtSub: { fontSize: 11, fontWeight: '700', color: THEME.colors.textSecondary },
    cardTitle: { fontSize: 22, fontWeight: '900', color: THEME.colors.textPrimary, paddingHorizontal: 4, letterSpacing: -0.4 },
    fanHint: { textAlign: 'center', fontSize: 11, fontWeight: '600', color: THEME.colors.textMuted, marginBottom: 4 },

    // Floating Pill Bottom Dock
    floatingDockOuter: { paddingHorizontal: 22, paddingBottom: Platform.OS === 'ios' ? 12 : 16, paddingTop: 4 },
    floatingDock: {
        flexDirection: 'row',
        backgroundColor: THEME.colors.dockBg,
        borderRadius: 26,
        padding: 6,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.dock,
    },
    dockItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 20 },
    dockItemActive: { backgroundColor: THEME.colors.dockActivePill },
    dockIcon: { fontSize: 18, marginBottom: 2 },
    dockIconMuted: { opacity: 0.55 },
    dockLabel: { fontSize: 11, fontWeight: '700', color: THEME.colors.textSecondary },
    dockLabelActive: { color: THEME.colors.textPrimary, fontWeight: '800' },

    // Crew & Lounge Shared Headers
    scrollTab: { flex: 1 },
    scrollTabContent: { padding: 22, paddingBottom: 28 },
    tabHeaderBlock: { marginBottom: 16 },
    tabDisplayTitle: { fontSize: 34, fontWeight: '900', color: THEME.colors.textPrimary, letterSpacing: -0.8, marginTop: 8 },
    sectionBlock: { marginBottom: 22 },
    sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: THEME.colors.textSecondary, marginBottom: 10 },
    twoColGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

    // Crew Tab
    availCard: {
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        marginBottom: 20,
        ...THEME.shadows.soft,
    },
    availLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    availDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: THEME.colors.success },
    availDotBusy: { backgroundColor: THEME.colors.warning },
    availText: { fontSize: 13, fontWeight: '800', color: THEME.colors.textPrimary },
    availTap: { fontSize: 12, fontWeight: '700', color: THEME.colors.textSecondary },

    miniDeckCard: {
        width: '48%',
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: 20,
        padding: 14,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    miniDeckPillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    miniDeckPill: {
        fontSize: 10, fontWeight: '800', color: THEME.colors.textPrimary,
        backgroundColor: THEME.colors.surfaceFrame, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
    },
    miniDeckStreak: { fontSize: 11, fontWeight: '800', color: '#D97706' },
    miniDeckTitle: { fontSize: 15, fontWeight: '900', color: THEME.colors.textPrimary },
    miniDeckSub: { fontSize: 11, fontWeight: '600', color: THEME.colors.textSecondary, marginTop: 2 },

    contactsPromptCard: {
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: 22,
        padding: 22,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    contactsPromptTitle: { fontSize: 16, fontWeight: '900', color: THEME.colors.textPrimary, marginBottom: 6 },
    contactsPromptSub: { fontSize: 13, color: THEME.colors.textSecondary, textAlign: 'center', lineHeight: 19, marginBottom: 16 },
    darkPillBtn: { backgroundColor: THEME.colors.brandPrimary, borderRadius: THEME.radii.pill, paddingHorizontal: 20, paddingVertical: 12 },
    darkPillBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
    searchInput: {
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        marginBottom: 12,
        fontSize: 14,
        color: THEME.colors.textPrimary,
    },
    contactRow: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.colors.surfaceCard,
        padding: 12, borderRadius: 20, marginBottom: 10, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    contactAvatar: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: THEME.colors.surfaceFrame,
        alignItems: 'center', justifyContent: 'center', marginRight: 12,
    },
    contactAvatarText: { fontSize: 15, fontWeight: '900', color: THEME.colors.textPrimary },
    contactMeta: { flex: 1 },
    contactName: { fontSize: 14, fontWeight: '800', color: THEME.colors.textPrimary },
    contactPhone: { fontSize: 11, color: THEME.colors.textSecondary, marginTop: 1 },
    dealRowBtn: {
        backgroundColor: THEME.colors.brandPrimary, paddingHorizontal: 15, paddingVertical: 8, borderRadius: THEME.radii.pill,
    },
    dealRowBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },

    // Lounge Tab (14 Cards)
    loungeTab: { flex: 1, paddingTop: Platform.OS === 'android' ? 18 : 8, paddingHorizontal: 22 },
    filterRow: { maxHeight: 42, marginBottom: 12 },
    filterRowContent: { gap: 8, alignItems: 'center' },
    filterPill: {
        backgroundColor: THEME.colors.surfaceCard,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: THEME.radii.pill,
    },
    filterPillActive: { backgroundColor: THEME.colors.brandPrimary, borderColor: THEME.colors.brandPrimary },
    filterPillText: { fontSize: 12, fontWeight: '800', color: THEME.colors.textSecondary },
    filterPillTextActive: { color: '#FFFFFF' },
    loungeScroll: { flex: 1 },
    loungeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingBottom: 24 },
    loungeCard: {
        width: '48%',
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: 22,
        padding: 10,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    loungeArtWindow: {
        height: 112,
        borderRadius: 14,
        padding: 8,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    loungeCardPill: {
        alignSelf: 'flex-start',
        backgroundColor: THEME.colors.surfaceCard,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: THEME.radii.pill,
    },
    loungeCardPillText: { fontSize: 9, fontWeight: '800', color: THEME.colors.textPrimary },
    loungeCardEmoji: { fontSize: 36, marginBottom: 8 },
    loungeCardTitle: { fontSize: 15, fontWeight: '900', color: THEME.colors.textPrimary, paddingHorizontal: 4, paddingBottom: 2 },

    // Layer 2: Cream Card Sheet
    sheetOverlay: { flex: 1, backgroundColor: 'rgba(26, 26, 26, 0.38)', justifyContent: 'flex-end' },
    sheetCard: {
        backgroundColor: THEME.colors.surfaceCard,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 20,
        paddingBottom: Platform.OS === 'ios' ? 34 : 22,
        borderTopWidth: 1,
        borderColor: THEME.colors.borderSubtle,
    },
    sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: THEME.colors.borderProminent, alignSelf: 'center', marginBottom: 14 },
    sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
    sheetThumb: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: THEME.colors.borderSubtle },
    sheetThumbEmoji: { fontSize: 28 },
    sheetHeaderMeta: { flex: 1 },
    sheetPill: { fontSize: 10, fontWeight: '800', color: THEME.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
    sheetTitle: { fontSize: 20, fontWeight: '900', color: THEME.colors.textPrimary },
    sheetCloseBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: THEME.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
    sheetCloseText: { fontSize: 15, fontWeight: '800', color: THEME.colors.textPrimary },

    expPickerRow: { marginBottom: 14 },
    expMiniChip: {
        backgroundColor: THEME.colors.surfaceMuted, paddingHorizontal: 12, paddingVertical: 7,
        borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    expMiniChipActive: { backgroundColor: THEME.colors.brandPrimary, borderColor: THEME.colors.brandPrimary },
    expMiniText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textPrimary },
    expMiniTextActive: { color: '#FFFFFF' },

    fieldLabel: { fontSize: 10, fontWeight: '800', color: THEME.colors.textSecondary, letterSpacing: 0.7, marginBottom: 6 },
    modeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    modePill: {
        flex: 1, backgroundColor: THEME.colors.surfaceMuted, paddingVertical: 9, borderRadius: 14,
        alignItems: 'center', borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    modePillActive: { backgroundColor: THEME.colors.brandPrimary, borderColor: THEME.colors.brandPrimary },
    modePillText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textSecondary },
    modePillTextActive: { color: '#FFFFFF' },

    paperInput: {
        borderWidth: 1, borderColor: THEME.colors.borderSubtle, borderRadius: 14,
        paddingHorizontal: 14, paddingVertical: 11, fontSize: 14,
        color: THEME.colors.textPrimary, backgroundColor: THEME.colors.bgApp, marginBottom: 12,
    },
    contactPickHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    linkText: { fontSize: 12, fontWeight: '800', color: THEME.colors.brandSecondary },
    contactChipsRow: { marginBottom: 14 },
    contactChip: {
        backgroundColor: THEME.colors.surfaceMuted, paddingHorizontal: 12, paddingVertical: 7,
        borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    contactChipActive: { backgroundColor: THEME.colors.brandPrimary, borderColor: THEME.colors.brandPrimary },
    contactChipText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textPrimary },
    contactChipTextActive: { color: '#FFFFFF' },

    sheetActions: { gap: 10, marginTop: 4 },
    primaryTableBtn: { backgroundColor: THEME.colors.brandPrimary, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
    primaryTableBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    secondaryActionRow: { flexDirection: 'row', gap: 10 },
    whatsappBtn: { flex: 1, backgroundColor: THEME.colors.brandSecondary, borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
    whatsappBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
    shareBtn: {
        flex: 1, backgroundColor: THEME.colors.surfaceFrame, borderRadius: 16, paddingVertical: 12,
        alignItems: 'center', borderWidth: 1, borderColor: THEME.colors.borderProminent,
    },
    shareBtnText: { color: THEME.colors.textPrimary, fontSize: 13, fontWeight: '800' },

    // Display Name Modal
    infoOverlay: { flex: 1, backgroundColor: 'rgba(26, 26, 26, 0.42)', justifyContent: 'center', alignItems: 'center', padding: 24 },
    infoCard: {
        backgroundColor: THEME.colors.surfaceCard, borderRadius: 26, padding: 22, width: '100%',
        maxWidth: 380, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    infoTitle: { fontSize: 18, fontWeight: '900', color: THEME.colors.textPrimary, marginBottom: 8 },
    infoBody: { fontSize: 13, lineHeight: 19, color: THEME.colors.textSecondary, marginBottom: 14 },

    // Layer 3: Active Table View
    tableModalContainer: { flex: 1, backgroundColor: THEME.colors.bgApp },
    tableHeader: {
        height: 54, backgroundColor: THEME.colors.bgApp, flexDirection: 'row',
        alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14,
        borderBottomWidth: 1, borderBottomColor: THEME.colors.borderSubtle, gap: 8,
    },
    tableTitleWrap: { flex: 1, alignItems: 'center' },
    tableTitle: { fontSize: 14, fontWeight: '900', color: THEME.colors.textPrimary },
    tableActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    tableHeaderPill: {
        paddingHorizontal: 11, paddingVertical: 6, backgroundColor: THEME.colors.surfaceCard,
        borderRadius: THEME.radii.pill, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    tableHeaderPillText: { fontSize: 12, fontWeight: '800', color: THEME.colors.textPrimary },
    tableInvitePill: {
        paddingHorizontal: 12, paddingVertical: 6, backgroundColor: THEME.colors.brandPrimary,
        borderRadius: THEME.radii.pill,
    },
    tableInvitePillText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },

    switchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    switchCardItem: {
        width: '48%', backgroundColor: THEME.colors.bgApp, borderRadius: 16, padding: 10,
        flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    switchArtMini: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    switchCardTitle: { fontSize: 13, fontWeight: '800', color: THEME.colors.textPrimary, flex: 1 },

    chatSheetCard: {
        backgroundColor: THEME.colors.surfaceCard, borderTopLeftRadius: 30, borderTopRightRadius: 30,
        padding: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 20, maxHeight: '75%',
        borderTopWidth: 1, borderColor: THEME.colors.borderSubtle,
    },
    chatScroll: { maxHeight: 260, marginBottom: 10 },
    chatEmpty: { textAlign: 'center', color: THEME.colors.textSecondary, fontSize: 13, paddingVertical: 28 },
    chatMsgRow: {
        backgroundColor: THEME.colors.surfaceMuted, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8,
        marginBottom: 8, alignSelf: 'flex-start', maxWidth: '88%',
    },
    chatMsgSystem: { alignSelf: 'center', backgroundColor: THEME.colors.surfaceFrame },
    chatMsgSender: { fontSize: 11, fontWeight: '800', color: THEME.colors.brandSecondary, marginBottom: 2 },
    chatMsgText: { fontSize: 13, color: THEME.colors.textPrimary },
    chatMsgSystemText: { fontSize: 12, color: THEME.colors.textSecondary, fontWeight: '700' },
    quickReactRow: { marginBottom: 10, maxHeight: 36 },
    quickReactChip: {
        backgroundColor: THEME.colors.bgApp, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
        borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
    },
    quickReactText: { fontSize: 12, fontWeight: '700', color: THEME.colors.textPrimary },
    chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    chatInput: {
        flex: 1, backgroundColor: THEME.colors.bgApp, borderWidth: 1, borderColor: THEME.colors.borderSubtle,
        borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: THEME.colors.textPrimary,
    },
    chatSendBtn: { backgroundColor: THEME.colors.brandPrimary, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 11 },
    chatSendBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
