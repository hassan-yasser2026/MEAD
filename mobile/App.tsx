import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { cancelLocalAlarm, openExactAlarmSettings, scheduleLocalAlarm, canScheduleExactAlarm, isNativeAlarmEngineAvailable, getAlarmSchedulingErrorMessage } from './src/services/alarmEngine';
import { AccountScreen } from './src/features/auth/AccountScreen';
import { SocialScreen } from './src/features/social/SocialScreen';
import { acceptCommunityInvitation, acceptFriendInvitation, cancelAlarm, createPersonalAlarm, getAlarms, setAlarmEnabled, updateAlarm, type MeadSession, type RemoteAlarm } from './src/services/api';
import { syncPendingAlarmEvents } from './src/services/alarmEvents';
import { Icon, iconNames, type IconName } from './src/components/Icon';

type Alarm = { id: string; title: string; time: string; timezone: string; type: 'شخصي' | 'صديق' | 'مجتمع'; enabled: boolean; days: string; canManage: boolean; localOnly?: boolean; icon?: string; theme?: string };
type Tab = 'الرئيسية' | 'منبهاتي' | 'الأصدقاء' | 'حسابي';
type PendingInvite = { kind: 'friend' | 'community'; token: string };
const purple = '#E76F36';
const alarmIcons: IconName[] = ['alarm', 'water', 'sun', 'medicine', 'run', 'book', 'coffee', 'apple', 'moon', 'briefcase', 'target', 'music'];
const alarmIconColors: Record<string, string> = {
  alarm: '#E76F36',
  water: '#318AD8',
  sun: '#F2B632',
  medicine: '#E45765',
  run: '#25A679',
  book: '#805AD5',
  coffee: '#A96542',
  apple: '#37A95A',
  moon: '#536ED1',
  briefcase: '#318D9C',
  target: '#EA5877',
  music: '#B64BBD',
  users: '#159E85',
  community: '#4782D8',
};
const legacyAlarmIcons: Record<string, IconName> = {
  '⏰': 'alarm', '💧': 'water', '☀️': 'sun', '💊': 'medicine', '🏃': 'run',
  '📚': 'book', '☕': 'coffee', '🍎': 'apple', '🌙': 'moon', '💼': 'briefcase',
  '🎯': 'target', '🎵': 'music',
};
const alarmThemes = [
  { id: 'violet', color: '#805AD5', background: '#F1ECFF' },
  { id: 'blue', color: '#318AD8', background: '#E8F3FF' },
  { id: 'teal', color: '#159E85', background: '#E5F7F2' },
  { id: 'green', color: '#2E9D59', background: '#EAF7ED' },
  { id: 'lime', color: '#78952F', background: '#F2F7E5' },
  { id: 'yellow', color: '#CC9600', background: '#FFF6D9' },
  { id: 'orange', color: '#E76F36', background: '#FFF0E5' },
  { id: 'coral', color: '#E05A4F', background: '#FFF0EC' },
  { id: 'pink', color: '#C34C91', background: '#FCEBF4' },
  { id: 'red', color: '#CF4055', background: '#FCEBED' },
  { id: 'indigo', color: '#536ED1', background: '#ECEEFF' },
  { id: 'gray', color: '#5E6B7C', background: '#EEF1F5' },
];
const initialAlarms: Alarm[] = [];
const LOCAL_ALARMS_KEY = 'mead.local-alarms';
const APPEARANCE_KEY = 'mead.alarm-appearance';

export default function App() {
  const [showLaunchSplash, setShowLaunchSplash] = useState(true);
  const [tab, setTab] = useState<Tab>('الرئيسية');
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const [alarms, setAlarms] = useState(initialAlarms);
  const [showCreate, setShowCreate] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<Alarm | null>(null);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('07:00');
  const [alarmIcon, setAlarmIcon] = useState<IconName>('alarm');
  const [alarmTheme, setAlarmTheme] = useState('orange');
  const [days, setDays] = useState('مرة واحدة');
  const [enabled, setEnabled] = useState(true);
  const [session, setSession] = useState<MeadSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(null);
  const [alarmsRevision, setAlarmsRevision] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setShowLaunchSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!showLaunchSplash) scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [showLaunchSplash]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const upcoming = useMemo(() => alarms.reduce<{ alarm: Alarm; at: Date } | undefined>((best, alarm) => {
    if (!alarm.enabled) return best;
    const at = getNextOccurrence(alarm, now);
    return at && (!best || at < best.at) ? { alarm, at } : best;
  }, undefined), [alarms, now]);
  const nextAlarmIn = upcoming ? getTimeUntil(upcoming.at, now) : undefined;
  const heroTheme = upcoming ? themeForAlarm(upcoming.alarm) : alarmThemes[0];
  const dateLabel = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  useEffect(() => {
    if (!session) {
      setAlarms((current) => current.filter((alarm) => alarm.localOnly));
      return;
    }
    let active = true;
    Promise.all([getAlarms(session.token), AsyncStorage.getItem(APPEARANCE_KEY)]).then(([remote, storedAppearance]) => {
      if (!active) return;
      const appearance = storedAppearance ? JSON.parse(storedAppearance) as Record<string, { icon: string; theme: string }> : {};
      setAlarms((current) => [
        ...remote.map((alarm) => {
          const mapped = toAlarm(alarm, session.user.id);
          const saved = appearance[mapped.id];
          return saved ? { ...mapped, icon: saved.icon, theme: saved.theme } : mapped;
        }),
        ...current.filter((alarm) => alarm.localOnly),
      ]);
    }).catch((error) => {
      if (active) Alert.alert('تعذر تحديث المنبهات', error instanceof Error ? error.message : 'حاول مرة أخرى.');
    });
    return () => { active = false; };
  }, [session, alarmsRevision]);

  useEffect(() => {
    if (!session || !isNativeAlarmEngineAvailable()) return;
    let active = true;
    let syncing = false;
    const syncEvents = () => {
      if (syncing) return;
      syncing = true;
      syncPendingAlarmEvents(session.token).catch((error) => {
        if (active) Alert.alert('تعذرت مزامنة أحداث المنبه', `ستبقى الأحداث محفوظة على الجهاز للمحاولة لاحقًا. ${error instanceof Error ? error.message : ''}`);
      }).finally(() => { syncing = false; });
    };
    syncEvents();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncEvents();
    });
    return () => { active = false; subscription.remove(); };
  }, [session]);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_ALARMS_KEY).then((value) => {
      if (!value) return;
      const saved: unknown = JSON.parse(value);
      if (!Array.isArray(saved) || !saved.every(isStoredAlarm)) throw new Error('بيانات المنبهات المحلية غير صالحة.');
      setAlarms((current) => [...current.filter((alarm) => !alarm.localOnly), ...saved]);
    }).catch((error) => {
      Alert.alert('تعذر استعادة المنبهات المحلية', error instanceof Error ? error.message : 'تحقق من بيانات التطبيق.');
    });
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        let value = Platform.OS === 'web' ? await AsyncStorage.getItem('mead.session') : await SecureStore.getItemAsync('mead.session');
        if (!value && Platform.OS !== 'web') {
          value = await AsyncStorage.getItem('mead.session');
          if (value) {
            await SecureStore.setItemAsync('mead.session', value);
            await AsyncStorage.removeItem('mead.session');
          }
        }
        if (active && value) setSession(JSON.parse(value) as MeadSession);
      } catch (error) {
        Alert.alert('تعذر استعادة جلسة الدخول', error instanceof Error ? error.message : 'سجّل الدخول مرة أخرى.');
      } finally {
        if (active) setSessionLoaded(true);
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!sessionLoaded) return;
    if (session) {
      const value = JSON.stringify(session);
      const save = Platform.OS === 'web'
        ? AsyncStorage.setItem('mead.session', value)
        : SecureStore.setItemAsync('mead.session', value);
      save.catch((error) => Alert.alert('تعذر حفظ جلسة الدخول', error instanceof Error ? error.message : 'سجّل الدخول مرة أخرى.'));
    } else {
      const remove = Platform.OS === 'web'
        ? AsyncStorage.removeItem('mead.session')
        : SecureStore.deleteItemAsync('mead.session');
      remove.catch((error) => Alert.alert('تعذر إنهاء جلسة الدخول', error instanceof Error ? error.message : 'أعد المحاولة.'));
    }
  }, [session, sessionLoaded]);

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      const match = url?.match(/^mead:\/\/(invite|community)\/([A-Za-z0-9_-]{20,})$/);
      if (match) setPendingInvite({ kind: match[1] === 'invite' ? 'friend' : 'community', token: match[2] });
    };
    Linking.getInitialURL().then((url) => handleUrl(url ?? null)).catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!pendingInvite || !session) return;
    const invite = pendingInvite;
    Alert.alert(invite.kind === 'friend' ? 'قبول دعوة الصداقة؟' : 'الانضمام إلى المجتمع؟', invite.kind === 'friend' ? 'سيصبح صاحب الدعوة صديقًا بعد تأكيدك.' : 'ستنضم إلى المجتمع بعد تأكيدك.', [
      { text: 'لاحقًا', style: 'cancel', onPress: () => setPendingInvite(null) },
      { text: 'قبول الدعوة', onPress: async () => {
        try {
          if (invite.kind === 'friend') await acceptFriendInvitation(session.token, invite.token);
          else await acceptCommunityInvitation(session.token, invite.token);
          setPendingInvite(null);
          Alert.alert(invite.kind === 'friend' ? 'تمت إضافة الصديق' : 'تم الانضمام للمجتمع', invite.kind === 'friend' ? 'أصبحتما صديقين على ميعاد.' : 'أصبحت عضوًا في المجتمع.');
          setSession({ ...session });
        } catch (error) {
          setPendingInvite(null);
          Alert.alert('تعذر قبول الدعوة', error instanceof Error ? error.message : 'انتهت صلاحية الرابط أو استُخدم.');
        }
      } },
    ]);
  }, [pendingInvite, session]);

  const saveAlarm = async () => {
    if (!title.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      Alert.alert('راجع البيانات', 'اكتب اسم المنبه ووقتًا بصيغة 24 ساعة مثل 07:30.');
      return;
    }
    const isLocalOnly = !session || Boolean(editingAlarm?.localOnly);
    const timezone = editingAlarm?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    let newAlarm: Alarm = { id: editingAlarm?.id || `${Date.now()}`, title: title.trim(), time, timezone, type: 'شخصي', enabled, days, canManage: true, icon: alarmIcon, theme: alarmTheme, ...(isLocalOnly ? { localOnly: true } : {}) };
    let scheduleNotice = '';
    if (session && !editingAlarm?.localOnly) {
      try {
        const alarmInput = { title: title.trim(), time, timezone, recurrence: recurrenceCode(days) };
        if (editingAlarm) {
          await updateAlarm(session.token, editingAlarm.id, alarmInput);
        } else {
          const { alarm } = await createPersonalAlarm(session.token, { ...alarmInput, enabled });
          newAlarm = { ...toAlarm({ ...alarm, ownerId: session.user.id }, session.user.id), icon: alarmIcon, theme: alarmTheme };
        }
        try {
          if (isNativeAlarmEngineAvailable()) {
            if (editingAlarm) await cancelLocalAlarm(editingAlarm.id);
            if (!newAlarm.enabled) {
              await cancelLocalAlarm(newAlarm.id);
            } else {
              const exactAllowed = await canScheduleExactAlarm();
              if (!exactAllowed) {
                openExactAlarmSettings();
                scheduleNotice = 'تم حفظ المنبه. اسمح بجدولة المنبهات الدقيقة لتشغيله محليًا.';
              } else {
                await scheduleLocalAlarm(newAlarm.id, newAlarm.title, newAlarm.time, recurrenceCode(days), newAlarm.timezone);
              }
            }
          }
        } catch (error) {
          scheduleNotice = getAlarmSchedulingErrorMessage(error);
        }
      } catch (error) {
        Alert.alert('لم يُحفظ المنبه', error instanceof Error ? error.message : 'تعذر الاتصال بالخادم.');
        return;
      }
      if (!isLocalOnly) {
        try {
          const stored = await AsyncStorage.getItem(APPEARANCE_KEY);
          const appearance = stored ? JSON.parse(stored) as Record<string, { icon: string; theme: string }> : {};
          appearance[newAlarm.id] = { icon: alarmIcon, theme: alarmTheme };
          await AsyncStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
        } catch (error) {
          Alert.alert('تم حفظ المنبه مع تنبيه', `تعذر حفظ أيقونته وألوانه: ${error instanceof Error ? error.message : 'حاول مرة أخرى.'}`);
        }
      }
    } else if (isLocalOnly && isNativeAlarmEngineAvailable()) {
      try {
        if (editingAlarm) await cancelLocalAlarm(editingAlarm.id);
        if (!newAlarm.enabled) {
          await cancelLocalAlarm(newAlarm.id);
        } else if (!(await canScheduleExactAlarm())) {
          openExactAlarmSettings();
          scheduleNotice = 'حُفظ المنبه على الجهاز. اسمح بجدولة المنبهات الدقيقة لتشغيله.';
        } else {
          await scheduleLocalAlarm(newAlarm.id, newAlarm.title, newAlarm.time, recurrenceCode(days), newAlarm.timezone);
        }
      } catch (error) {
        scheduleNotice = getAlarmSchedulingErrorMessage(error);
      }
    }
    const nextAlarms = editingAlarm ? alarms.map((alarm) => alarm.id === editingAlarm.id ? newAlarm : alarm) : [...alarms, newAlarm];
    setAlarms(nextAlarms);
    let persistenceNotice = '';
    if (isLocalOnly) {
      try { await persistLocalAlarms(nextAlarms); }
      catch (error) { persistenceNotice = error instanceof Error ? error.message : 'تعذر حفظه على هذا الجهاز.'; }
    }
    setTitle(''); setEditingAlarm(null); setShowCreate(false);
    const notice = scheduleNotice || persistenceNotice;
    Alert.alert(notice ? 'تم الحفظ مع تنبيه' : editingAlarm ? 'تم تعديل المنبه' : 'تم حفظ المنبه', notice || (session && !editingAlarm?.localOnly ? (isNativeAlarmEngineAvailable() ? 'تم حفظ المنبه ومزامنته. تأكد من السماح بالتنبيهات الدقيقة.' : 'تم حفظ المنبه في الخادم. لتشغيل الرنين، افتح تطبيق ميعاد المثبت على Android واسمح بالإشعارات والمنبهات الدقيقة.') : session ? 'حُفظ هذا المنبه على الجهاز فقط ولم تتم مزامنته.' : 'حُفظ المنبه على هذا الجهاز. سجّل الدخول لمزامنته.'));
  };

  const toggleAlarm = async (alarm: Alarm) => {
    const nextEnabled = !alarm.enabled;
    if (session && alarm.canManage && !alarm.localOnly) {
      try { await setAlarmEnabled(session.token, alarm.id, nextEnabled); }
      catch (error) { Alert.alert('تعذر تعديل المنبه', error instanceof Error ? error.message : 'حاول مرة أخرى.'); return; }
    }
    let schedulingNotice = '';
    try {
      if (isNativeAlarmEngineAvailable()) {
        if (nextEnabled) {
          if (!(await canScheduleExactAlarm())) {
            openExactAlarmSettings();
            Alert.alert('صلاحية مطلوبة', 'حُفظ التغيير، لكن يلزم السماح بالمنبهات الدقيقة لتشغيل الرنين.');
          } else {
            await scheduleLocalAlarm(alarm.id, alarm.title, alarm.time, recurrenceCode(alarm.days), alarm.timezone);
          }
        } else {
          await cancelLocalAlarm(alarm.id);
        }
      }
    } catch (error) {
      schedulingNotice = getAlarmSchedulingErrorMessage(error);
    }
    const nextAlarms = alarms.map((item) => item.id === alarm.id ? { ...item, enabled: nextEnabled } : item);
    setAlarms(nextAlarms);
    if (alarm.localOnly) {
      try { await persistLocalAlarms(nextAlarms); }
      catch (error) { Alert.alert('تعذر حفظ الحالة المحلية', error instanceof Error ? error.message : 'حاول مرة أخرى.'); }
    }
    if (schedulingNotice) Alert.alert('تم تحديث المنبه دون جدولة محلية', schedulingNotice);
  };

  const removeAlarm = async (alarm: Alarm) => {
    if (session && alarm.canManage && !alarm.localOnly) {
      try { await cancelAlarm(session.token, alarm.id); }
      catch (error) { Alert.alert('تعذر إلغاء المنبه', error instanceof Error ? error.message : 'حاول مرة أخرى.'); return; }
    }
    if (isNativeAlarmEngineAvailable()) {
      try { await cancelLocalAlarm(alarm.id); }
      catch (error) {
        Alert.alert('أُلغي من الخادم', `تعذر إلغاء الجدولة على هذا الجهاز: ${error instanceof Error ? error.message : 'حاول إلغاءها من إعدادات التطبيق.'}`);
      }
    }
    const nextAlarms = alarms.filter((item) => item.id !== alarm.id);
    setAlarms(nextAlarms);
    if (alarm.localOnly) {
      try { await persistLocalAlarms(nextAlarms); }
      catch (error) { Alert.alert('تعذر تحديث المنبهات المحفوظة', error instanceof Error ? error.message : 'حاول مرة أخرى.'); }
    }
  };

  const openNewAlarm = () => {
    setEditingAlarm(null);
    setTitle('');
    setTime('07:00');
    setAlarmIcon('alarm');
    setAlarmTheme('orange');
    setDays('مرة واحدة');
    setEnabled(true);
    setShowCreate(true);
  };

  const openAlarmForEdit = (alarm: Alarm) => {
    setEditingAlarm(alarm);
    setTitle(alarm.title);
    setTime(alarm.time);
    setDays(alarm.days);
    setAlarmIcon(iconForAlarm(alarm));
    setAlarmTheme(alarm.theme || themeForAlarm(alarm).id);
    setEnabled(alarm.enabled);
    setShowCreate(true);
  };

  if (showLaunchSplash) return (
    <View style={styles.launchSplash}>
      <StatusBar style="dark" />
      <View style={styles.launchLockup}>
        <View style={styles.launchMark}><Icon name="logo" size={40} color="#FFFFFF" strokeWidth={1.8} /></View>
        <View style={styles.launchWordmark}>
          <Text style={styles.launchName}>MEAD</Text>
          <View style={styles.launchDivider} />
          <Text style={styles.launchArabic}>ميعاد</Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={[styles.app, { direction: 'rtl' }]}>
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.topbar}>
            <View style={styles.brandBlock}>
              <View style={styles.brandLine}>
                <View style={styles.brandMark}><Icon name="logo" size={26} color="#FFFFFF" strokeWidth={2.1} /></View>
                <View style={styles.brandWordmark}>
                  <Text style={styles.brand}>MEAD</Text>
                  <View style={styles.brandDivider} />
                  <Text style={styles.brandAr}>ميعاد</Text>
                </View>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={session ? 'حسابي' : 'تسجيل الدخول'} onPress={() => setTab('حسابي')} style={styles.accountShortcut}><View style={styles.accountIcon}><Icon name={session ? 'user' : 'plus'} size={19} color={purple} /></View><Text style={styles.accountShortcutText}>{session ? session.user.name : 'حسابي'}</Text></Pressable>
          </View>
          {tab === 'الرئيسية' && <>
            <View style={styles.greeting}><View style={styles.dateBadge}><Icon name="calendar" size={17} color="#E76F36" /><Text style={styles.muted}>{dateLabel}</Text></View><Text style={styles.heading}>{getGreeting(now)} <Icon name="sparkle" size={22} color="#E6A323" /></Text><Text style={styles.body}>كل موعد جميل يبدأ بخطوة صغيرة.</Text></View>
            <View style={styles.hero}>
              <View pointerEvents="none" style={styles.heroAccent} />
              <View style={styles.heroInfoRow}>
                <View style={[styles.heroOrb, { backgroundColor: heroTheme.background }]}><Icon name={upcoming ? iconForAlarm(upcoming.alarm) : 'alarm'} size={47} color={upcoming ? heroTheme.color : alarmIconColors.alarm} strokeWidth={2} filled /></View>
                <View style={styles.heroCopy}>
                  <Text style={styles.heroEyebrow}>موعدك القادم</Text>
                  {upcoming ? <><Text style={styles.heroTime}>{displayTime(upcoming.alarm.time)}</Text><Text style={styles.heroTitle}>{upcoming.alarm.title}</Text><View style={styles.heroMetaRow}><Icon name="clock" size={13} color="#FFE09A" /><Text style={styles.heroMeta}>سيرن بعد {nextAlarmIn} · {upcoming.alarm.days}</Text></View></> : <><Text style={styles.heroTitle}>لحظتك القادمة تبدأ هنا</Text><Text style={styles.heroMeta}>أنشئ منبهًا واجعل يومك على موعد</Text></>}
                </View>
              </View>
              <Pressable style={styles.heroButton} onPress={openNewAlarm}><Icon name="plus" size={17} color="#FFFFFF" strokeWidth={2.2} /><Text style={styles.heroButtonText}>إنشاء منبه</Text></Pressable>
            </View>
            <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>منبهاتي</Text><Text style={styles.sectionSub}>{alarms.length ? `${alarms.length} مواعيد مرتبة ليومك` : 'مواعيدك في مكان واحد'}</Text></View><Pressable style={styles.linkPill} onPress={() => setTab('منبهاتي')}><View style={styles.inlineLabel}><Text style={styles.link}>عرض الكل</Text><Icon name="chevron" size={17} color={purple} /></View></Pressable></View>
            {alarms.length ? alarms.slice(0, 3).map((alarm) => <AlarmRow key={alarm.id} alarm={alarm} now={now} onToggle={() => toggleAlarm(alarm)} onRemove={() => removeAlarm(alarm)} onEdit={() => openAlarmForEdit(alarm)} />) : <EmptyCard title="مساحتك هادئة" text="لا توجد منبهات بعد. أنشئ منبهك الأول وخطط ليومك." action="إنشاء منبه" onPress={openNewAlarm} />}
            <View style={styles.sectionHead}><Text style={styles.sectionTitle}>ميعاد مع أصحابك</Text><Pressable onPress={() => setTab('الأصدقاء')}><View style={styles.inlineLabel}><Text style={styles.link}>اكتشف</Text><Icon name="chevron" size={17} color={purple} /></View></Pressable></View>
            <Pressable accessibilityRole="button" onPress={() => setTab('الأصدقاء')} style={styles.socialCard}><View style={styles.socialIcon}><Icon name="users" size={28} color="#159E85" filled /></View><View style={{flex: 1}}><Text style={styles.cardTitle}>الالتزام أجمل معًا</Text><Text style={styles.cardText}>شارك المواعيد الجميلة مع أصدقائك.</Text></View><View style={styles.chevronCircle}><Icon name="chevron" size={17} color="#77798A" /></View></Pressable>
            <View style={styles.tip}><View style={styles.tipIconWrap}><Icon name="shield" size={21} color="#159E85" filled /></View><Text style={styles.tipText}>منبهاتك المحلية محفوظة على جهازك، ويمكنك تعديلها في أي وقت.</Text></View>
          </>}
          {tab === 'منبهاتي' && <><Text style={styles.heading}>منبهاتي</Text><Text style={styles.body}>مواعيدك الشخصية تبقى خاصة بك.</Text><Pressable style={styles.primaryButton} onPress={openNewAlarm}><Icon name="plus" size={19} color="#FFFFFF" strokeWidth={2.4} /><Text style={styles.primaryButtonText}>منبه جديد</Text></Pressable>{alarms.length ? alarms.map((alarm) => <AlarmRow key={alarm.id} alarm={alarm} now={now} onToggle={() => toggleAlarm(alarm)} onRemove={() => removeAlarm(alarm)} onEdit={() => openAlarmForEdit(alarm)} />) : <EmptyCard title="لا توجد منبهات" text="كل منبه شخصي لن يظهر لأصدقائك أو مجتمعك." action="إنشاء منبه شخصي" onPress={openNewAlarm} />}</>}
          {tab === 'الأصدقاء' && <SocialScreen session={session} onAlarmsChanged={() => setAlarmsRevision((revision) => revision + 1)} />}
          {tab === 'حسابي' && <AccountScreen session={session} onSession={setSession} />}
        </ScrollView>
        <View style={styles.tabbar}>{(['الرئيسية', 'منبهاتي', 'الأصدقاء', 'حسابي'] as Tab[]).map((item) => { const icon = ({ الرئيسية: 'home', منبهاتي: 'clock', الأصدقاء: 'users', حسابي: 'user' } as const)[item]; const tabColor = '#E76F36'; return <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} accessibilityLabel={item} hitSlop={6} onPress={() => setTab(item)} style={styles.tabItem}><View style={[styles.tabIconWrap, tab === item && { backgroundColor: `${tabColor}18` }]}><Icon name={icon} size={27} color={tab === item ? tabColor : '#A2AAA3'} strokeWidth={tab === item ? 2.2 : 1.7} filled={tab === item} /></View><Text style={[styles.tabLabel, tab === item && { color: tabColor, fontWeight: '800' }]}>{item}</Text></Pressable>; })}</View>
      </View>
      <Modal visible={showCreate} animationType="slide" transparent onRequestClose={() => setShowCreate(false)}>
        <View style={styles.modalShade}>
          <ScrollView style={[styles.sheetScroll, styles.sheet]} contentContainerStyle={styles.sheetContent}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{editingAlarm ? 'تعديل المنبه' : 'منبه شخصي جديد'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="إغلاق" onPress={() => { setShowCreate(false); setEditingAlarm(null); }} style={styles.closeButton}><Icon name="close" size={18} color="#6E7080" /></Pressable>
            </View>
            <Text style={styles.fieldLabel}>اسم المنبه</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="مثال: بداية يومي" placeholderTextColor="#9293A0" style={styles.input} textAlign="right" maxLength={60} />
            <Text style={styles.quickLabel}>أفكار سريعة</Text>
            <View style={styles.quickPresets}>
              {[
                { title: 'شرب الماء', time: '09:00', icon: 'water' as const, theme: 'blue' },
                { title: 'صباح الخير', time: '07:00', icon: 'sun' as const, theme: 'orange' },
                { title: 'موعد مهم', time: '12:00', icon: 'calendar' as const, theme: 'pink' },
              ].map((preset) => {
                const theme = alarmThemes.find((item) => item.id === preset.theme) || alarmThemes[0];
                return <Pressable key={preset.title} onPress={() => { setTitle(preset.title); setTime(preset.time); setAlarmIcon(preset.icon); setAlarmTheme(preset.theme); }} style={[styles.quickPreset, { backgroundColor: theme.background }]}>
                  <Icon name={preset.icon} size={24} color={theme.color} strokeWidth={2} filled />
                  <Text style={[styles.quickPresetText, { color: theme.color }]}>{preset.title}</Text>
                </Pressable>;
              })}
            </View>
            <Text style={styles.fieldLabel}>الأيقونة</Text>
            <View style={styles.iconChoices}>
              {alarmIcons.map((icon) => {
                const theme = alarmThemes.find((item) => item.id === alarmTheme) || alarmThemes[0];
                return <Pressable key={icon} accessibilityRole="button" accessibilityLabel={`اختيار أيقونة ${icon}`} accessibilityState={{ selected: alarmIcon === icon }} onPress={() => setAlarmIcon(icon)} style={[styles.iconChoice, alarmIcon === icon && { backgroundColor: theme.background, borderColor: theme.color }]}>
                  <Icon name={icon} size={32} color={alarmIcon === icon ? theme.color : alarmIconColors[icon] || theme.color} strokeWidth={alarmIcon === icon ? 2.2 : 1.8} filled />
                </Pressable>;
              })}
            </View>
            <Text style={styles.fieldLabel}>اختر اللون</Text>
            <View style={styles.colorChoices}>
              {alarmThemes.map((theme) => <Pressable key={theme.id} accessibilityRole="button" accessibilityLabel={`اختيار اللون ${theme.id}`} accessibilityState={{ selected: alarmTheme === theme.id }} onPress={() => setAlarmTheme(theme.id)} style={[styles.colorChoice, { backgroundColor: theme.color }, alarmTheme === theme.id && styles.colorChoiceActive]}>
                {alarmTheme === theme.id && <Icon name="check" size={19} color="#FFFFFF" strokeWidth={2.5} />}
              </Pressable>)}
            </View>
            <Text style={styles.fieldLabel}>وقت الرنين (24 ساعة)</Text>
            <TextInput value={time} onChangeText={setTime} placeholder="07:00" keyboardType="numbers-and-punctuation" style={[styles.input, styles.timeInput]} textAlign="center" maxLength={5} />
            <Text style={styles.fieldLabel}>التكرار</Text>
            <View style={styles.choices}>{['مرة واحدة','يوميًا','أيام الأسبوع','عطلة نهاية الأسبوع'].map((item) => <Pressable key={item} onPress={() => setDays(item)} style={[styles.choice, days === item && styles.choiceActive]}><Text style={[styles.choiceText, days === item && styles.choiceTextActive]}>{item}</Text></Pressable>)}</View>
            <View style={styles.switchRow}><Text style={styles.cardTitle}>تفعيل المنبه</Text><Switch value={enabled} disabled={Boolean(editingAlarm && !editingAlarm.localOnly)} onValueChange={setEnabled} trackColor={{true: purple}} /></View>
            <Text style={styles.disclaimer}>ستظهر لك المدة المتبقية حتى يرن المنبه. تأكد من السماح بالتنبيهات الدقيقة.</Text>
            <Pressable style={styles.primaryButton} onPress={saveAlarm}><Text style={styles.primaryButtonText}>{editingAlarm ? 'حفظ التعديلات' : 'حفظ المنبه'}</Text></Pressable>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function AlarmRow({ alarm, now, onToggle, onRemove, onEdit }: { alarm: Alarm; now: Date; onToggle: () => void; onRemove: () => void; onEdit: () => void }) {
  const theme = themeForAlarm(alarm);
  const nextAt = alarm.enabled ? getNextOccurrence(alarm, now) : undefined;
  const countdown = nextAt ? `سيرن بعد ${getTimeUntil(nextAt, now)}` : alarm.enabled ? 'لا يوجد موعد قادم' : 'المنبه متوقف';
  return <View style={[styles.alarmRow, !alarm.enabled && styles.alarmRowDisabled]}>
    <View style={[styles.alarmIcon, { backgroundColor: alarm.enabled ? theme.background : '#F1F2F5' }]}><Icon name={iconForAlarm(alarm)} size={35} color={alarm.enabled ? theme.color : '#A4A8B3'} strokeWidth={2} filled={alarm.enabled} /></View>
    <View style={styles.alarmInfo}>
      <Text style={styles.alarmName} numberOfLines={1}>{alarm.title}</Text>
      <Text style={styles.alarmMeta} numberOfLines={1}>{alarm.type} · {alarm.days}{alarm.localOnly ? ' · على هذا الجهاز' : ''}</Text>
      <View style={styles.alarmCountdownRow}>
        <Icon name="clock" size={12} color={alarm.enabled ? theme.color : '#A0A1AB'} />
        <Text style={[styles.alarmCountdown, !alarm.enabled && styles.alarmCountdownDisabled]}>{countdown}</Text>
      </View>
      {alarm.canManage && <View style={styles.alarmActions}>{alarm.type === 'شخصي' && <Pressable onPress={onEdit}><Text style={[styles.alarmEdit, { color: theme.color }]}>تعديل</Text></Pressable>}<Pressable onPress={onRemove}><Text style={styles.alarmRemove}>إزالة</Text></Pressable></View>}
    </View>
    <View style={styles.alarmRight}>
      <Text style={styles.alarmTime}>{displayTime(alarm.time)}</Text>
      {alarm.canManage && <Switch accessibilityLabel="تفعيل المنبه" value={alarm.enabled} onValueChange={onToggle} trackColor={{ true: theme.color }} thumbColor="#FFFFFF" />}
    </View>
  </View>;
}
function EmptyCard({ title, text, action, onPress }: { title: string; text: string; action: string; onPress: () => void }) {
  return <View style={styles.emptyCard}><View style={styles.emptyGlyph}><Icon name="alarm" size={34} color="#E76F36" filled /><View style={styles.emptySparkle}><Icon name="sparkle" size={12} color="#B75A20" /></View></View><Text style={styles.cardTitle}>{title}</Text><Text style={styles.cardText}>{text}</Text><Pressable style={styles.emptyAction} onPress={onPress}><Text style={styles.emptyActionText}>{action}</Text><Icon name="plus" size={15} color="#E76F36" /></Pressable></View>;
}

function getGreeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return 'صباح الخير';
  if (hour < 17) return 'مساء الخير';
  return 'أهلًا بك';
}

function getNextOccurrence(alarm: Alarm, now: Date) {
  const [hours, minutes] = alarm.time.split(':').map(Number);
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() + offset);
    candidate.setHours(hours, minutes, 0, 0);
    if (candidate <= now) continue;
    if (alarm.days === 'مرة واحدة' && offset > 1) return undefined;
    if (alarm.days === 'أيام الأسبوع' && [0, 6].includes(candidate.getDay())) continue;
    if (alarm.days === 'عطلة نهاية الأسبوع' && ![0, 6].includes(candidate.getDay())) continue;
    return candidate;
  }
  return undefined;
}

function getTimeUntil(target: Date, now: Date) {
  const totalMinutes = Math.floor((target.getTime() - now.getTime()) / 60_000);
  if (totalMinutes <= 0) return 'أقل من دقيقة';
  const days = Math.floor(totalMinutes / 1440);
  const hoursLeft = Math.floor((totalMinutes % 1440) / 60);
  const minutesLeft = totalMinutes % 60;
  const number = (value: number) => new Intl.NumberFormat('ar-EG').format(value);
  if (days) return `${number(days)} ${days === 1 ? 'يوم' : 'أيام'}${hoursLeft ? ` و${number(hoursLeft)} ساعة` : ''}`;
  if (hoursLeft && minutesLeft) return `${number(hoursLeft)} ${hoursLeft === 1 ? 'ساعة' : 'ساعات'} و${number(minutesLeft)} دقيقة`;
  if (hoursLeft) return `${number(hoursLeft)} ${hoursLeft === 1 ? 'ساعة' : 'ساعات'}`;
  return `${number(minutesLeft)} دقيقة`;
}

function displayTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
}

function themeForAlarm(alarm: Alarm) {
  const savedTheme = alarmThemes.find((theme) => theme.id === alarm.theme);
  if (savedTheme) return savedTheme;
  const stableIndex = Array.from(alarm.id).reduce((total, character) => total + character.charCodeAt(0), 0);
  return alarmThemes[stableIndex % alarmThemes.length];
}

function iconForAlarm(alarm: Alarm): IconName {
  if (alarm.icon && isIconName(alarm.icon)) return alarm.icon;
  if (alarm.icon && legacyAlarmIcons[alarm.icon]) return legacyAlarmIcons[alarm.icon];
  if (alarm.type === 'صديق') return 'users';
  if (alarm.type === 'مجتمع') return 'community';
  const stableIndex = Array.from(alarm.id).reduce((total, character) => total + character.charCodeAt(0), 0);
  return alarmIcons[stableIndex % alarmIcons.length];
}

function recurrenceCode(days: string) {
  if (days === 'يوميًا') return 'DAILY';
  if (days === 'أيام الأسبوع') return 'WEEKDAYS';
  if (days === 'عطلة نهاية الأسبوع') return 'WEEKENDS';
  return 'ONCE';
}

function isIconName(value: string): value is IconName {
  return iconNames.some((name) => name === value);
}

function isStoredAlarm(value: unknown): value is Alarm {
  if (!value || typeof value !== 'object') return false;
  const alarm = value as Partial<Alarm>;
  return alarm.localOnly === true && typeof alarm.id === 'string' && typeof alarm.title === 'string' &&
    typeof alarm.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time) && typeof alarm.timezone === 'string' &&
    alarm.type === 'شخصي' && typeof alarm.enabled === 'boolean' && typeof alarm.days === 'string' &&
    alarm.canManage === true && (alarm.icon === undefined || (typeof alarm.icon === 'string' && (isIconName(alarm.icon) || legacyAlarmIcons[alarm.icon] !== undefined))) &&
    (alarm.theme === undefined || (typeof alarm.theme === 'string' && alarmThemes.some((theme) => theme.id === alarm.theme)));
}

function persistLocalAlarms(alarms: Alarm[]) {
  return AsyncStorage.setItem(LOCAL_ALARMS_KEY, JSON.stringify(alarms.filter((alarm) => alarm.localOnly)));
}

function toAlarm(remote: RemoteAlarm, viewerId: string): Alarm {
  const type = remote.type === 'FRIEND' ? 'صديق' : remote.type === 'COMMUNITY' ? 'مجتمع' : 'شخصي';
  const days: Record<string, string> = { DAILY: 'يوميًا', WEEKDAYS: 'أيام الأسبوع', WEEKENDS: 'عطلة نهاية الأسبوع', ONCE: 'مرة واحدة' };
  const personallyAccepted = remote.type === 'PERSONAL' || remote.ownerId === viewerId || (remote.myResponse === 'ACCEPTED' && remote.acceptedVersion === remote.version);
  return { id: remote.id, title: remote.title, time: remote.time, timezone: remote.timezone, type, days: days[remote.recurrence] || remote.recurrence, enabled: remote.status === 'ACTIVE' && personallyAccepted, canManage: remote.ownerId === viewerId };
}

const styles = StyleSheet.create({
  launchSplash: { flex: 1, backgroundColor: '#D95F2D', alignItems: 'center', justifyContent: 'center' },
  launchLockup: { alignItems: 'center' },
  launchMark: { width: 76, height: 76, borderRadius: 25, backgroundColor: '#F08B52', alignItems: 'center', justifyContent: 'center' },
  launchWordmark: { flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: 12, marginTop: 16 },
  launchName: { color: '#F8F5EC', fontSize: 25, fontWeight: '900', letterSpacing: 2 },
  launchDivider: { width: 1, height: 24, backgroundColor: 'rgba(248,245,236,0.42)' },
  launchArabic: { color: '#FFD067', fontSize: 18, fontWeight: '800' },
  safe: { flex: 1, backgroundColor: '#FFF8F2' },
  app: { flex: 1, backgroundColor: '#FFF8F2' },
  content: { paddingHorizontal: 21, paddingTop: 28, paddingBottom: 28 },
  topbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  brandBlock: { alignItems: 'flex-start', paddingVertical: 3 },
  brandLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandWordmark: { flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: 9 },
  brandDivider: { width: 1, height: 18, backgroundColor: '#D9D7CE' },
  brandMark: { width: 36, height: 36, borderRadius: 13, backgroundColor: '#E76F36', alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  brand: { fontSize: 22, letterSpacing: 1.35, color: '#4B3025', fontWeight: '900' },
  brandAr: { color: '#E76F36', fontWeight: '800', letterSpacing: 0.2, fontSize: 15 },
  kicker: { fontSize: 11, color: '#8A8B99', marginTop: 4 },
  accountShortcut: { minHeight: 44, borderRadius: 23, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, borderColor: '#F0E3D8', borderWidth: 1, paddingHorizontal: 13 },
  accountShortcutText: { color: '#65483A', fontSize: 12, fontWeight: '700' },
  accountIcon: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  accountIconText: { color: '#E76F36', fontSize: 14, fontWeight: '800' },
  greeting: { marginBottom: 19, padding: 2 },
  dateBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFF0E5', borderRadius: 18 },
  muted: { color: '#7B6B61', fontSize: 12, fontWeight: '600' },
  heading: { color: '#4B3025', fontWeight: '800', fontSize: 28, marginTop: 12 },
  body: { color: '#7B6B61', fontSize: 13, lineHeight: 21, marginTop: 5, marginBottom: 19 },
  hero: { backgroundColor: '#D95F2D', borderRadius: 26, padding: 20, borderWidth: 1, borderColor: '#D95F2D', overflow: 'hidden', marginBottom: 27, elevation: 5, shadowColor: '#D95F2D', shadowOpacity: 0.2, shadowRadius: 15, shadowOffset: {width: 0, height: 7} },
  heroAccent: { position: 'absolute', top: 0, right: 22, width: 58, height: 5, backgroundColor: '#FFD067', borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
  heroInfoRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroOrb: { borderRadius: 21, width: 72, height: 72, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heroCopy: { flex: 1, direction: 'rtl', alignItems: 'flex-start' },
  heroEyebrow: { color: '#FFE0CE', fontSize: 12, marginBottom: 3 },
  heroTime: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', letterSpacing: 0.4 },
  heroTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginTop: 2 },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  heroMeta: { color: '#FFE09A', fontSize: 11, lineHeight: 17, fontWeight: '700' },
  heroButton: { backgroundColor: '#FFD067', paddingVertical: 13, paddingHorizontal: 18, borderRadius: 15, marginTop: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  heroButtonText: { color: '#4B3025', fontWeight: '800', fontSize: 13 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 2 },
  sectionTitle: { color: '#4B3025', fontSize: 18, fontWeight: '800' },
  sectionSub: { color: '#8B7B71', fontSize: 11, marginTop: 4 },
  linkPill: { backgroundColor: '#FFF0E5', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 18 },
  inlineLabel: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  link: { color: purple, fontSize: 11, fontWeight: '700' },
  emptyCard: { backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 22, alignItems: 'center', padding: 22, marginBottom: 25 },
  emptyGlyph: { width: 62, height: 62, borderRadius: 21, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  emptySparkle: { position: 'absolute', top: 5, right: 9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: '#4B3025', fontWeight: '800', fontSize: 14 },
  cardText: { color: '#7B6B61', fontSize: 12, lineHeight: 19, textAlign: 'center', marginVertical: 7 },
  emptyAction: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 15, backgroundColor: '#FFF0E5', marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyActionText: { color: purple, fontSize: 12, fontWeight: '700' },
  socialCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#F0E3D8', padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  socialIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  chevronCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#F8EFE8', alignItems: 'center', justifyContent: 'center' },
  chevron: { color: '#77798A', fontSize: 22 },
  tip: { backgroundColor: '#F8EFE8', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 17, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  tipIconWrap: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#FFE3CF', alignItems: 'center', justifyContent: 'center' },
  tipText: { flex: 1, color: '#5F746A', fontSize: 11, lineHeight: 18 },
  alarmRow: { backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 11, elevation: 1, shadowColor: '#1E332E', shadowOpacity: 0.04, shadowRadius: 7, shadowOffset: {width: 0, height: 3} },
  alarmRowDisabled: { backgroundColor: '#F0F0EB', opacity: 0.8 },
  alarmIcon: { width: 58, height: 58, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  alarmInfo: { flex: 1 },
  alarmName: { color: '#4B3025', fontWeight: '700', fontSize: 14 },
  alarmMeta: { color: '#8B7B71', fontSize: 10, marginTop: 4 },
  alarmCountdownRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  alarmCountdown: { color: purple, fontSize: 10, fontWeight: '700' },
  alarmCountdownDisabled: { color: '#A0A1AB' },
  alarmActions: { flexDirection: 'row', gap: 14, marginTop: 7 },
  alarmEdit: { color: purple, fontSize: 10, fontWeight: '700' },
  alarmRemove: { color: '#D87575', fontSize: 10, marginTop: 0 },
  alarmRight: { alignItems: 'center', gap: 5 },
  alarmTime: { color: '#4B3025', fontSize: 16, fontWeight: '800', minWidth: 64, textAlign: 'center' },
  tabbar: { width: '92%', alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-around', paddingTop: 9, paddingBottom: 7, marginBottom: 8, backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 23, elevation: 8, shadowColor: '#4B3025', shadowOpacity: 0.09, shadowRadius: 12, shadowOffset: {width: 0, height: 4} },
  tabItem: { minWidth: 68, alignItems: 'center', gap: 3 },
  tabIconWrap: { width: 48, height: 36, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tabIconWrapActive: { backgroundColor: '#FFE8D9' },
  tabLabel: { fontSize: 10, color: '#9293A0' },
  tabLabelActive: { color: purple, fontWeight: '700' },
  primaryButton: { backgroundColor: '#E76F36', minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, marginBottom: 16 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  featureCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#F0E3D8', marginBottom: 14 },
  outlineButton: { borderWidth: 1, borderColor: '#F0CDBB', borderRadius: 13, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  outlineText: { color: '#E76F36', fontWeight: '700' },
  profileCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#F0E3D8', padding: 15, flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 14 },
  avatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#FFE8D9', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#E76F36', fontSize: 22, fontWeight: '800' },
  menuRow: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F0E3D8', paddingVertical: 17, paddingHorizontal: 14, flexDirection: 'row', justifyContent: 'space-between' },
  menuLabel: { color: '#39384C', fontSize: 13, fontWeight: '600' },
  modalShade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,45,40,0.48)' },
  sheet: { backgroundColor: '#FFF9F4', paddingHorizontal: 22, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: '#F0E3D8' },
  sheetContent: { paddingTop: 10, paddingBottom: 25 },
  sheetHandle: { width: 40, height: 5, backgroundColor: '#D5D9CE', borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#4B3025' },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F8EFE8', alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { color: '#65483A', fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 8 },
  input: { backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 15, height: 50, paddingHorizontal: 14, color: '#4B3025', fontSize: 14 },
  quickLabel: { color: '#858694', fontSize: 10, fontWeight: '700', marginTop: 10 },
  quickPresets: { flexDirection: 'row', gap: 7, marginTop: 7, marginBottom: 3 },
  quickPreset: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF8F2', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 7 },
  quickPresetText: { color: '#59586A', fontSize: 10, fontWeight: '700' },
  iconChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 7 },
  iconChoice: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F0E3D8' },
  iconChoiceActive: { backgroundColor: '#FFE8D9', borderColor: purple, borderWidth: 2 },
  colorChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8, marginBottom: 3 },
  colorChoice: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  colorChoiceActive: { borderColor: '#3B394D', transform: [{scale: 1.12}] },
  sheetScroll: { width: '100%', maxHeight: '90%' },
  timeInput: { fontSize: 22, fontWeight: '800', width: 140, alignSelf: 'flex-start' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  choice: { borderWidth: 1, borderColor: '#E2E1E9', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  choiceActive: { borderColor: purple, backgroundColor: '#FFE8D9' },
  choiceText: { color: '#7E7F8D', fontSize: 11 },
  choiceTextActive: { color: purple, fontWeight: '700' },
  switchRow: { marginTop: 12, marginBottom: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  disclaimer: { color: '#858694', fontSize: 10, lineHeight: 17, marginBottom: 14 },
});
