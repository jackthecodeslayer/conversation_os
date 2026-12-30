import React, { useEffect, useState } from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, 
    SafeAreaView, Platform, StatusBar, Share, TextInput 
} from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { WebView } from 'react-native-webview';
import { THEME } from './src/theme';

// Global Unified Hub base URL - defaults to live Render hub with optional edge override
const CVOS_BACKEND_URL = 'https://cvos-backend.onrender.com';
const CVOS_HUB_BASE_URL = process.env.EXPO_PUBLIC_CVOS_HUB_URL || `${CVOS_BACKEND_URL}/hub`;

// Stock First-Party Experiences available natively in the Play Dock
const STOCK_EXPERIENCES = [
    // Flagship Card & Board Games
    { id: '1', name: 'Chess Masters', emoji: '♟️', category: 'Classic Board', slug: 'chess', isHot: true },
    { id: '2', name: 'Uno Live', emoji: '🃏', category: 'Card Game', slug: 'uno', isHot: true },
    { id: '3', name: 'Wordle Blitz', emoji: '🟩', category: 'Word Puzzle', slug: 'wordle', isHot: true },
    { id: '4', name: 'Connect 4', emoji: '🔴', category: 'Board Game', slug: 'connect-four' },
    
    // Productivity & Collaboration Tools
    { id: '5', name: 'Whiteboard', emoji: '✏️', category: 'Productivity', slug: 'whiteboard', isHot: true },
    { id: '6', name: 'Splitter', emoji: '🧾', category: 'Productivity', slug: 'splitter', isHot: true },
    { id: '7', name: 'Planner', emoji: '📅', category: 'Productivity', slug: 'planner' },
    
    // Social Party & Arcade Games
    { id: '8', name: 'Undercover', emoji: '🕵️', category: 'Party Game', slug: 'undercover' },
    { id: '9', name: 'Scribble Chat', emoji: '🎨', category: 'Party Game', slug: 'scribble' },
    { id: '10', name: 'Trivia Blitz', emoji: '🎯', category: 'Trivia Game', slug: 'trivia' },
    { id: '11', name: 'Flick Darts', emoji: '🎯', category: 'Arcade', slug: 'darts' },
    { id: '12', name: 'Archery Clash', emoji: '🏹', category: 'Arcade', slug: 'archery' },
    { id: '13', name: 'Word Forge', emoji: '🔤', category: 'Word Game', slug: 'word-forge' },
    { id: '14', name: 'Tic-Tac-Toe', emoji: '❌', category: 'Quick Match', slug: 'tictactoe' },
];

export default function App() {
    const [activeSession, setActiveSession] = useState(null);
    const [showKeyboardInfo, setShowKeyboardInfo] = useState(false);
    const [showNameModal, setShowNameModal] = useState(false);
    const [displayName, setDisplayName] = useState('');
    const [nameDraft, setNameDraft] = useState('');
    const [currentUser, setCurrentUser] = useState(null);
    
    // Live active sessions tracking
    const [activeSessions, setActiveSessions] = useState([]);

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
                    return [...data.sessions, ...localOnly].slice(0, 15);
                });
            }
        } catch (_e) {
            // Silent offline fallback
        }
    };

    useEffect(() => {
        async function setupPushAndUser() {
            const savedName = await SecureStore.getItemAsync('cvos_display_name');
            if (savedName) {
                setDisplayName(savedName);
                setNameDraft(savedName);
            }

            let deviceId = await SecureStore.getItemAsync('cvos_device_id');
            if (!deviceId) {
                deviceId = Crypto.randomUUID();
                await SecureStore.setItemAsync('cvos_device_id', deviceId);
            }
            
            let userObj = null;
            try {
                const res = await fetch('https://cvos-backend.onrender.com/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ deviceId })
                });
                const { user } = await res.json();
                setCurrentUser(user);
                userObj = user;
            } catch (_err) {
                userObj = { id: 'user-' + Math.floor(Math.random()*1000) };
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

            // Register for Push Notifications
            if (Device.isDevice && userObj) {
                const { status: existingStatus } = await Notifications.getPermissionsAsync();
                let finalStatus = existingStatus;
                if (existingStatus !== 'granted') {
                    const { status } = await Notifications.requestPermissionsAsync();
                    finalStatus = status;
                }
                
                if (finalStatus === 'granted') {
                    try {
                        const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId ?? "cvos-demo-project";
                        const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
                        
                        await fetch('https://cvos-backend.onrender.com/api/notifications/register', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                userId: userObj.id,
                                token: tokenData.data,
                                platform: Platform.OS
                            })
                        });
                    } catch (_e) {
                        // Silent push registration fallback
                    }
                }
            }
        }
        setupPushAndUser();
    }, []);

    useEffect(() => {
        if (!currentUser?.id) return;
        const timer = setInterval(() => {
            fetchActiveSessions(currentUser.id);
        }, 12000);
        return () => clearInterval(timer);
    }, [currentUser?.id]);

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
        const baseUrl = target.startsWith('http')
            ? target
            : `${CVOS_HUB_BASE_URL}/${target}/`;
        return `${baseUrl}?roomId=${encodeURIComponent(roomId)}`;
    };

    const shareExperienceInvite = async (name, emoji, target, roomId, isTurnNudge = false) => {
        const inviteUrl = buildShareUrl(target, roomId);
        const message = isTurnNudge
            ? `Your turn in ${emoji} ${name}! Tap to see my move (no install needed): ${inviteUrl}`
            : `Join me in ${emoji} ${name}! Tap to play right in chat (no install needed): ${inviteUrl}`;
        try {
            await Share.share({
                title: `${emoji} ${name} • Conversation OS`,
                message,
                url: inviteUrl,
            });
        } catch (_err) {
            // User dismissed share sheet
        }
    };

    const launchExperience = (appOrSession) => {
        const userId = currentUser?.id || 'demo-user';
        const myName = displayName || currentUser?.display_name || 'Player';
        const target = appOrSession.slug || appOrSession.target || appOrSession.url;
        const name = appOrSession.name || appOrSession.gameName || 'CVOS Session';
        const emoji = appOrSession.emoji || '🎮';

        const roomId = appOrSession.roomId || `cvos-${target}-${Math.random().toString(36).slice(2, 8)}`;
        const baseUrl = target.startsWith('http') ? target : `${CVOS_HUB_BASE_URL}/${target}/`;
        const fullUrl = `${baseUrl}?roomId=${encodeURIComponent(roomId)}&userId=${encodeURIComponent(userId)}&displayName=${encodeURIComponent(myName)}&inApp=1`;

        fetch(`${CVOS_BACKEND_URL}/api/sessions/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, slug: target, gameName: name, emoji, userId, displayName: myName })
        }).catch(() => {});

        if (!appOrSession.roomId) {
            setActiveSessions(prev => [
                {
                    id: roomId,
                    roomId,
                    gameName: name,
                    emoji,
                    opponentName: 'Waiting for friend',
                    status: 'WAITING',
                    isMyTurn: true,
                    lastPlayed: 'Just now',
                    target,
                },
                ...prev.filter(s => s.roomId !== roomId).slice(0, 14),
            ]);
        }

        setActiveSession({ name, emoji, target, roomId, url: fullUrl });
    };

    // Tactile Bubble Component for the Keyboard Play Dock
    const AppBubble = ({ app }) => (
        <TouchableOpacity 
            style={styles.bubble} 
            activeOpacity={0.78}
            onPress={() => launchExperience(app)}
        >
            <View style={styles.bubbleIconWrap}>
                <Text style={styles.bubbleEmoji}>{app.emoji}</Text>
                {app.isHot && <View style={styles.bubbleHotDot} />}
            </View>
            <View style={styles.bubbleTextContainer}>
                <Text style={styles.bubbleTitle} numberOfLines={1}>{app.name}</Text>
                <Text style={styles.bubbleSub} numberOfLines={1}>{app.category}</Text>
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />

            {/* Navigation / Brand Header */}
            <View style={styles.topBar}>
                <View style={styles.brandRow}>
                    <View style={styles.brandLogoCircle}>
                        <Text style={styles.brandLogoText}>C</Text>
                    </View>
                    <View>
                        <Text style={styles.brandTitle}>Conversation OS</Text>
                        <Text style={styles.brandSubtitle}>Play in chat • Zero-install multiplayer</Text>
                    </View>
                </View>
                <TouchableOpacity
                    style={styles.statusPill}
                    activeOpacity={0.75}
                    onPress={() => {
                        setNameDraft(displayName);
                        setShowNameModal(true);
                    }}
                >
                    <View style={styles.statusLiveDot} />
                    <Text style={styles.statusPillText}>{displayName || 'Set Name'}</Text>
                </TouchableOpacity>
            </View>

            {/* Top Viewport: In-Chat Live Activity Hub */}
            <View style={styles.chatArea}>
                <View style={styles.sectionTitleRow}>
                    <Text style={styles.sectionBadge}>ACTIVE SESSIONS</Text>
                    <Text style={styles.activeCountBadge}>{activeSessions.length} live</Text>
                </View>

                {activeSessions.length > 0 ? (
                    activeSessions.map((session) => (
                        <TouchableOpacity 
                            key={session.id} 
                            style={styles.activeSessionCard}
                            activeOpacity={0.85}
                            onPress={() => launchExperience(session)}
                        >
                            <View style={styles.sessionIconBox}>
                                <Text style={styles.sessionEmoji}>{session.emoji}</Text>
                            </View>
                            <View style={styles.sessionMeta}>
                                <View style={styles.sessionHeaderRow}>
                                    <Text style={styles.sessionGameTitle}>{session.gameName}</Text>
                                    <View style={[styles.statusBadge, session.isMyTurn ? styles.statusBadgeTurn : styles.statusBadgeWait]}>
                                        <Text style={[styles.statusBadgeText, session.isMyTurn ? styles.statusBadgeTextTurn : styles.statusBadgeTextWait]}>
                                            {session.status}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.sessionOpponent}>vs. {session.opponentName} • {session.lastPlayed}</Text>
                            </View>
                            <TouchableOpacity
                                style={styles.sessionShareBtn}
                                activeOpacity={0.75}
                                onPress={() => shareExperienceInvite(session.gameName, session.emoji, session.target, session.roomId || 'demo-room-uno-101')}
                            >
                                <Text style={styles.sessionShareBtnText}>Send</Text>
                            </TouchableOpacity>
                            <View style={styles.resumeButton}>
                                <Text style={styles.resumeButtonText}>Play</Text>
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptySessionCard}>
                        <Text style={styles.emptySessionTitle}>No active games</Text>
                        <Text style={styles.emptySessionSub}>Tap any experience in the Play Dock below to challenge someone in your conversation.</Text>
                    </View>
                )}

                {/* Simulated Conversation Hint */}
                <View style={styles.chatPreviewBubble}>
                    <Text style={styles.chatPreviewSender}>Sarah K.</Text>
                    <Text style={styles.chatPreviewText}>"Rematch in Uno? Let's go! 🚀"</Text>
                </View>
            </View>

            {/* Bottom Viewport: The "Play Dock" (All First-Party Stock Experiences) */}
            <View style={styles.dockContainer}>
                {/* Dock Header */}
                <View style={styles.dockHeader}>
                    <View style={styles.dockHeaderLeft}>
                        <Text style={styles.dockTitle}>CVOS PLAY DOCK</Text>
                    </View>
                    <Text style={styles.dockCountBadge}>{STOCK_EXPERIENCES.length} Experiences</Text>
                </View>

                {/* Horizontal App Bubbles Carousel */}
                <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.bubbleScroll}
                >
                    {STOCK_EXPERIENCES.map(app => <AppBubble key={app.id} app={app} />)}
                </ScrollView>

                {/* Quick Share / Optional Keyboard Banner */}
                <View style={styles.inviteCardSection}>
                    <TouchableOpacity
                        style={styles.inviteCard}
                        activeOpacity={0.8}
                        onPress={() => setShowKeyboardInfo(true)}
                    >
                        <View style={styles.inviteIconBox}>
                            <Text style={styles.inviteEmoji}>💬</Text>
                        </View>
                        <View style={styles.inviteTextWrap}>
                            <Text style={styles.inviteCardTitle}>Share to Any Chat • Keyboard Optional</Text>
                            <Text style={styles.inviteCardSub}>Tap any game to play & share to WhatsApp, iMessage, or Telegram. Tap here for optional keyboard info.</Text>
                        </View>
                    </TouchableOpacity>
                </View>
            </View>

            {/* 1-Time Display Name Modal */}
            <Modal visible={showNameModal} transparent animationType="fade">
                <View style={styles.infoOverlay}>
                    <View style={styles.infoCard}>
                        <Text style={styles.infoTitle}>👋 What name should friends see?</Text>
                        <Text style={styles.infoBody}>
                            Your name shows up on your friends' Active Sessions list and turn alerts so they always know who they are playing with.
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

            {/* Optional Keyboard Info Modal */}
            <Modal visible={showKeyboardInfo} transparent animationType="fade">
                <View style={styles.infoOverlay}>
                    <View style={styles.infoCard}>
                        <Text style={styles.infoTitle}>⌨️ Optional Play Dock Keyboard</Text>
                        <Text style={styles.infoBody}>
                            You do not need to install or enable a custom keyboard to use Conversation OS. You can launch any experience right here and send it to WhatsApp, iMessage, Telegram, or Instagram via the Share button.
                        </Text>
                        <Text style={styles.infoBody}>
                            If you ever choose to enable the optional CVOS Keyboard in your device settings, your normal keyboard—along with all your stickers, GIFs, and autocorrect—stays completely untouched. Just tap the 🌐 icon to switch back anytime.
                        </Text>
                        <TouchableOpacity
                            style={styles.infoCloseBtn}
                            onPress={() => setShowKeyboardInfo(false)}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.infoCloseBtnText}>Got it</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Full-Screen Web View Modal for Active Games */}
            <Modal visible={!!activeSession} animationType="slide">
                <SafeAreaView style={styles.modalFullContainer}>
                    <View style={styles.webviewHeader}>
                        <View style={styles.webviewTitleWrap}>
                            <Text style={styles.webviewTitle} numberOfLines={1}>
                                {activeSession ? `${activeSession.emoji} ${activeSession.name}` : 'CVOS Session'}
                            </Text>
                        </View>
                        <View style={styles.webviewActions}>
                            {activeSession && (
                                <TouchableOpacity 
                                    style={styles.inviteBtnWrap}
                                    onPress={() => shareExperienceInvite(activeSession.name, activeSession.emoji, activeSession.target, activeSession.roomId, false)}
                                    activeOpacity={0.75}
                                >
                                    <Text style={styles.inviteBtnText}>Invite</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity 
                                style={styles.doneBtnWrap}
                                onPress={() => {
                                    setActiveSession(null);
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
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: THEME.colors.bgApp 
    },
    
    // Top Bar Brand
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: THEME.spacing.lg,
        paddingTop: Platform.OS === 'android' ? 12 : 6,
        paddingBottom: THEME.spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: THEME.colors.borderSubtle,
        backgroundColor: THEME.colors.surfaceElevated,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    brandLogoCircle: {
        width: 34,
        height: 34,
        borderRadius: 12,
        backgroundColor: THEME.colors.brandPrimary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandLogoText: {
        color: '#FFFFFF',
        fontWeight: '900',
        fontSize: 18,
    },
    brandTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: THEME.colors.textPrimary,
        letterSpacing: -0.2,
    },
    brandSubtitle: {
        fontSize: 11,
        color: THEME.colors.textSecondary,
        fontWeight: '500',
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: THEME.radii.pill,
        borderWidth: 1,
        borderColor: '#A7F3D0',
    },
    statusLiveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: THEME.colors.success,
    },
    statusPillText: {
        fontSize: 11,
        fontWeight: '800',
        color: '#065F46',
    },

    // Upper Chat Area
    chatArea: { 
        flex: 1, 
        paddingHorizontal: THEME.spacing.lg,
        paddingTop: THEME.spacing.lg,
        backgroundColor: THEME.colors.bgApp,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    sectionBadge: { 
        fontSize: 11, 
        fontWeight: '800', 
        color: THEME.colors.textSecondary, 
        letterSpacing: 0.8,
    },
    activeCountBadge: {
        fontSize: 11,
        fontWeight: '700',
        color: THEME.colors.brandPrimary,
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: THEME.radii.pill,
    },
    
    // Active Match Card
    activeSessionCard: { 
        backgroundColor: THEME.colors.surfaceCard, 
        padding: 14, 
        borderRadius: THEME.radii.card, 
        borderWidth: 1, 
        borderColor: THEME.colors.borderSubtle,
        flexDirection: 'row',
        alignItems: 'center',
        ...THEME.shadows.card,
        marginBottom: 12,
    },
    sessionIconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: '#EFF6FF',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
        borderWidth: 1,
        borderColor: '#DBEAFE',
    },
    sessionEmoji: {
        fontSize: 22,
    },
    sessionMeta: {
        flex: 1,
    },
    sessionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    sessionGameTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: THEME.colors.textPrimary,
    },
    statusBadge: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
    },
    statusBadgeTurn: {
        backgroundColor: THEME.colors.successBg,
    },
    statusBadgeWait: {
        backgroundColor: THEME.colors.surfaceMuted,
    },
    statusBadgeText: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.4,
    },
    statusBadgeTextTurn: {
        color: THEME.colors.success,
    },
    statusBadgeTextWait: {
        color: THEME.colors.textSecondary,
    },
    sessionOpponent: {
        fontSize: 12,
        color: THEME.colors.textSecondary,
        marginTop: 3,
    },
    sessionShareBtn: {
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: THEME.radii.pill,
        marginRight: 6,
        borderWidth: 1,
        borderColor: '#BFDBFE',
    },
    sessionShareBtnText: {
        color: THEME.colors.brandPrimary,
        fontSize: 12,
        fontWeight: '700',
    },
    resumeButton: {
        backgroundColor: THEME.colors.brandPrimary,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: THEME.radii.pill,
    },
    resumeButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },

    emptySessionCard: {
        backgroundColor: THEME.colors.surfaceCard,
        padding: 16,
        borderRadius: THEME.radii.card,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        marginBottom: 12,
    },
    emptySessionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: THEME.colors.textPrimary,
        marginBottom: 4,
    },
    emptySessionSub: {
        fontSize: 12,
        color: THEME.colors.textSecondary,
        lineHeight: 16,
    },

    // Chat Bubble Hint
    chatPreviewBubble: {
        alignSelf: 'flex-start',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        borderBottomLeftRadius: 4,
        padding: 12,
        marginTop: 8,
        maxWidth: '82%',
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    chatPreviewSender: {
        fontSize: 11,
        fontWeight: '700',
        color: THEME.colors.brandPrimary,
        marginBottom: 2,
    },
    chatPreviewText: {
        fontSize: 14,
        color: THEME.colors.textPrimary,
    },

    // Bottom Play Dock (Keyboard Drawer)
    dockContainer: { 
        backgroundColor: '#F1F5F9',
        paddingTop: 12,
        paddingBottom: Platform.OS === 'ios' ? 18 : 12,
        borderTopWidth: 1,
        borderTopColor: THEME.colors.borderProminent,
        ...THEME.shadows.dock,
    },
    dockHeader: { 
        flexDirection: 'row', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        paddingHorizontal: THEME.spacing.lg, 
        marginBottom: 10,
    },
    dockHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    dockTitle: { 
        fontSize: 12, 
        fontWeight: '800', 
        color: THEME.colors.textSecondary, 
        letterSpacing: 0.6,
    },
    dockCountBadge: {
        fontSize: 11,
        fontWeight: '700',
        color: THEME.colors.textSecondary,
        backgroundColor: THEME.colors.surfaceCard,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: THEME.radii.pill,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
    },

    // Bubbles
    bubbleScroll: { 
        paddingHorizontal: THEME.spacing.lg, 
        gap: 10, 
        paddingBottom: 12,
    },
    bubble: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: THEME.colors.surfaceCard,
        borderRadius: THEME.radii.bubble,
        paddingRight: 14,
        paddingLeft: 6,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    bubbleIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        position: 'relative',
    },
    bubbleEmoji: { 
        fontSize: 18, 
    },
    bubbleHotDot: {
        position: 'absolute',
        top: 0,
        right: 0,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: THEME.colors.brandSecondary,
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    },
    bubbleTextContainer: {
        justifyContent: 'center',
    },
    bubbleTitle: { 
        fontSize: 13, 
        fontWeight: '700', 
        color: THEME.colors.textPrimary,
    },
    bubbleSub: {
        fontSize: 10,
        fontWeight: '500',
        color: THEME.colors.textSecondary,
    },

    // Invite Card Section
    inviteCardSection: {
        paddingHorizontal: THEME.spacing.lg,
        marginTop: 2,
    },
    inviteCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: THEME.radii.card,
        padding: 12,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
        ...THEME.shadows.soft,
    },
    inviteIconBox: {
        width: 40, 
        height: 40, 
        borderRadius: 12, 
        backgroundColor: '#EFF6FF',
        justifyContent: 'center', 
        alignItems: 'center', 
        marginRight: 12,
        borderWidth: 1,
        borderColor: '#DBEAFE',
    },
    inviteEmoji: { 
        fontSize: 20, 
    },
    inviteTextWrap: {
        flex: 1,
    },
    inviteCardTitle: { 
        fontSize: 13, 
        fontWeight: '800', 
        color: THEME.colors.textPrimary,
    },
    inviteCardSub: { 
        fontSize: 11, 
        color: THEME.colors.textSecondary, 
        marginTop: 2,
        lineHeight: 15,
    },

    // Webview Full-screen Modal
    modalFullContainer: { 
        flex: 1, 
        backgroundColor: '#0F172A' 
    },
    webviewHeader: { 
        height: 48, 
        backgroundColor: '#1E293B', 
        flexDirection: 'row',
        justifyContent: 'space-between', 
        alignItems: 'center', 
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#334155'
    },
    webviewTitleWrap: {
        flex: 1,
    },
    webviewTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#F8FAFC',
    },
    webviewActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    inviteBtnWrap: {
        paddingHorizontal: 12,
        paddingVertical: 5,
        backgroundColor: THEME.colors.brandPrimary,
        borderRadius: THEME.radii.pill,
    },
    inviteBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    doneBtnWrap: {
        paddingHorizontal: 12,
        paddingVertical: 5,
        backgroundColor: 'rgba(255,255,255,0.12)',
        borderRadius: THEME.radii.pill,
    },
    doneBtnText: { 
        fontSize: 13, 
        fontWeight: '700', 
        color: '#FFFFFF' 
    },
    infoOverlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    infoCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 22,
        width: '100%',
        maxWidth: 380,
        borderWidth: 1,
        borderColor: THEME.colors.borderSubtle,
    },
    infoTitle: {
        fontSize: 17,
        fontWeight: '800',
        color: THEME.colors.textPrimary,
        marginBottom: 10,
    },
    infoBody: {
        fontSize: 13,
        lineHeight: 19,
        color: THEME.colors.textSecondary,
        marginBottom: 10,
    },
    infoCloseBtn: {
        marginTop: 6,
        backgroundColor: THEME.colors.brandPrimary,
        borderRadius: 14,
        paddingVertical: 11,
        alignItems: 'center',
    },
    infoCloseBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
    },
    nameInput: {
        borderWidth: 1.5,
        borderColor: THEME.colors.borderProminent,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 15,
        color: THEME.colors.textPrimary,
        backgroundColor: '#F8FAFC',
        marginBottom: 10,
    },
});
