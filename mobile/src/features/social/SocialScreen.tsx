import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { acceptCommunityInvitation, acceptFriendInvitation, createCommunity, createCommunityInvitation, createFriendInvitation, createSocialAlarm, getAlarms, getCommunities, getFriends, respondToAlarm, type MeadCommunity, type MeadFriend, type MeadSession, type RemoteAlarm } from '../../services/api';
import { canScheduleExactAlarm, getAlarmSchedulingErrorMessage, isNativeAlarmEngineAvailable, openExactAlarmSettings, scheduleLocalAlarm } from '../../services/alarmEngine';
import { Icon } from '../../components/Icon';

export function SocialScreen({ session, onAlarmsChanged }: { session: MeadSession | null; onAlarmsChanged: () => void }) {
  const [friends, setFriends] = useState<MeadFriend[]>([]);
  const [communities, setCommunities] = useState<MeadCommunity[]>([]);
  const [alarms, setAlarms] = useState<RemoteAlarm[]>([]);
  const [communityName, setCommunityName] = useState('');
  const [showAlarm, setShowAlarm] = useState(false);
  const [alarmType, setAlarmType] = useState<'FRIEND' | 'COMMUNITY'>('FRIEND');
  const [targetId, setTargetId] = useState('');
  const [alarmTitle, setAlarmTitle] = useState('');
  const [alarmTime, setAlarmTime] = useState('07:00');
  const [alarmMessage, setAlarmMessage] = useState('');
  const [invitationLink, setInvitationLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshRevision, setRefreshRevision] = useState(0);

  useEffect(() => {
    if (!session) { setFriends([]); setCommunities([]); setAlarms([]); return; }
    let active = true;
    Promise.all([getFriends(session.token), getCommunities(session.token), getAlarms(session.token)]).then(([friendList, communityList, alarmList]) => {
      if (active) { setFriends(friendList); setCommunities(communityList); setAlarms(alarmList); }
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل البيانات الاجتماعية.'); });
    return () => { active = false; };
  }, [session, refreshRevision]);

  const acceptInvitation = async () => {
    if (!session) { setError('سجّل الدخول لقبول الدعوة.'); return; }
    const match = invitationLink.trim().match(/^mead:\/\/(invite|community)\/([A-Za-z0-9_-]{20,})$/);
    if (!match) { setError('الصق رابط دعوة ميعاد كاملًا، ويجب أن يبدأ بـ mead://.'); return; }
    setLoading(true); setError('');
    try {
      if (match[1] === 'invite') await acceptFriendInvitation(session.token, match[2]);
      else await acceptCommunityInvitation(session.token, match[2]);
      setInvitationLink('');
      setRefreshRevision((revision) => revision + 1);
      Alert.alert('تم قبول الدعوة', match[1] === 'invite' ? 'أُضيف الصديق إلى قائمتك.' : 'انضممت إلى المجتمع.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر قبول الدعوة.'); }
    finally { setLoading(false); }
  };

  const invite = async () => {
    if (!session) { setError('سجّل الدخول لإنشاء رابط دعوة.'); return; }
    setLoading(true); setError('');
    try {
      const link = await createFriendInvitation(session.token);
      await Share.share({ message: `انضم إليّ على ميعاد: ${link.invitation}` });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إنشاء الدعوة.'); }
    finally { setLoading(false); }
  };

  const makeCommunity = async () => {
    if (!session) { setError('سجّل الدخول لإنشاء مجتمع.'); return; }
    if (communityName.trim().length < 2) { setError('اكتب اسمًا للمجتمع.'); return; }
    setLoading(true); setError('');
    try {
      const { community } = await createCommunity(session.token, communityName.trim());
      setCommunityName('');
      setCommunities((list) => [{ ...community, role: 'OWNER', memberCount: 1 }, ...list]);
      Alert.alert('تم إنشاء المجتمع', `${community.name} جاهز. أرسل دعوة لأعضائه.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إنشاء المجتمع.'); }
    finally { setLoading(false); }
  };

  const inviteToCommunity = async (community: MeadCommunity) => {
    if (!session) return;
    setLoading(true); setError('');
    try {
      const link = await createCommunityInvitation(session.token, community.id);
      await Share.share({ message: `انضم إلى مجتمع ${community.name} على ميعاد: ${link.invitation}` });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إنشاء رابط المجتمع.'); }
    finally { setLoading(false); }
  };

  const submitAlarm = async () => {
    if (!session) return;
    if (!alarmTitle.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(alarmTime)) { setError('اكتب عنوانًا ووقتًا صحيحًا بصيغة 24 ساعة.'); return; }
    if (!targetId) { setError(alarmType === 'FRIEND' ? 'اختر صديقًا.' : 'اختر مجتمعًا تملك صلاحية الإرسال فيه.'); return; }
    setLoading(true); setError('');
    try {
      const input = { type: alarmType, title: alarmTitle.trim(), time: alarmTime, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo', recurrence: 'ONCE', message: alarmMessage.trim() || undefined, ...(alarmType === 'FRIEND' ? { participantIds: [targetId] } : { communityId: targetId }) };
      const { alarm } = await createSocialAlarm(session.token, input);
      setAlarms((list) => [alarm, ...list]); setShowAlarm(false); setAlarmTitle(''); setAlarmMessage(''); setTargetId('');
      onAlarmsChanged();
      if (isNativeAlarmEngineAvailable()) {
        try {
          if (!(await canScheduleExactAlarm())) {
            openExactAlarmSettings();
            Alert.alert('أُرسل الطلب', 'تم حفظ الطلب، لكن يلزم السماح بالمنبهات الدقيقة لتشغيل منبهك على هذا الجهاز.');
          } else {
            await scheduleLocalAlarm(alarm.id, alarm.title, alarm.time, alarm.recurrence, alarm.timezone);
            Alert.alert('أُرسل طلب المنبه', 'تمت جدولة منبهك. لن يُجدول على أجهزة الآخرين إلا بعد موافقتهم.');
          }
        } catch (reason) {
          Alert.alert('أُرسل الطلب دون جدولة محلية', getAlarmSchedulingErrorMessage(reason));
        }
      } else {
        Alert.alert('أُرسل طلب المنبه', 'لن يُجدول على أجهزة الآخرين إلا بعد موافقتهم. افتح تطبيق ميعاد المثبت على Android واسمح بالإشعارات والمنبهات الدقيقة لتشغيله على جهازك.');
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إرسال طلب المنبه.'); }
    finally { setLoading(false); }
  };

  const answerAlarm = async (alarm: RemoteAlarm, response: 'ACCEPTED' | 'REJECTED') => {
    if (!session) return;
    setLoading(true); setError('');
    try {
      const result = await respondToAlarm(session.token, alarm.id, alarm.version, response);
      setAlarms((list) => list.map((item) => item.id === alarm.id ? { ...item, myResponse: response, acceptedVersion: response === 'ACCEPTED' ? alarm.version : undefined } : item));
      onAlarmsChanged();
      if (response === 'ACCEPTED' && result.localScheduleEligible) {
        if (!isNativeAlarmEngineAvailable()) {
          Alert.alert('تمت الموافقة', 'سُجلت موافقتك. افتح تطبيق ميعاد المثبت على Android واسمح بالإشعارات والمنبهات الدقيقة لتشغيل الرنين.');
        } else {
          try {
            if (!(await canScheduleExactAlarm())) {
              openExactAlarmSettings();
              Alert.alert('تمت الموافقة', 'سُجلت موافقتك، لكن يلزم السماح بالمنبهات الدقيقة لتشغيل الرنين.');
            } else {
              await scheduleLocalAlarm(alarm.id, alarm.title, alarm.time, alarm.recurrence, alarm.timezone);
              Alert.alert('تمت الموافقة', 'سُجلت موافقتك وجُدول المنبه على هذا الجهاز.');
            }
          } catch (reason) {
            Alert.alert('تمت الموافقة دون جدولة محلية', getAlarmSchedulingErrorMessage(reason));
          }
        }
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ ردك.'); }
    finally { setLoading(false); }
  };

  const incoming = alarms.filter((alarm) => alarm.type !== 'PERSONAL' && alarm.ownerId !== session?.user.id && alarm.myResponse === 'PENDING');

  return <View style={styles.container}>
    <View style={styles.screenHeading}><View style={styles.headingIcon}><Icon name="users" size={35} color="#159E85" strokeWidth={2} filled /></View><View style={styles.headingCopy}><Text style={styles.heading}>أصحابي ومجتمعاتي</Text><Text style={styles.subtitle}>مواعيد تجمعكم، وموافقة كل شخص محفوظة قبل الجدولة.</Text></View></View>
    <View style={styles.card}><View style={[styles.icon, styles.friendIcon]}><Icon name="user" size={34} color="#E76F36" strokeWidth={2} filled /></View><Text style={styles.cardTitle}>دعوة صديق</Text><Text style={styles.description}>رابط خاص يُستخدم مرة واحدة وتنتهي صلاحيته خلال يومين.</Text><Pressable disabled={loading} style={styles.primary} onPress={invite}>{loading ? <ActivityIndicator color="#fff" /> : <View style={styles.buttonLabel}><Icon name="share" size={20} color="#FFFFFF" /><Text style={styles.primaryText}>إنشاء ومشاركة رابط</Text></View>}</Pressable></View>
    <View style={styles.card}><Text style={styles.cardTitle}>عندك رابط دعوة؟</Text><Text style={styles.description}>الصق رابط ميعاد الذي وصلك لقبول دعوة صديق أو مجتمع.</Text><TextInput value={invitationLink} onChangeText={setInvitationLink} style={styles.input} placeholder="mead://invite/…" placeholderTextColor="#A99BB9" autoCapitalize="none" autoCorrect={false} textAlign="left" /><Pressable disabled={loading || !session} style={styles.outline} onPress={acceptInvitation}>{loading ? <ActivityIndicator color="#D8B2FF" /> : <Text style={styles.outlineText}>قبول الدعوة</Text>}</Pressable></View>
    <View style={styles.card}><View style={[styles.icon, styles.communityIcon]}><Icon name="community" size={34} color="#4782D8" filled /></View><Text style={styles.cardTitle}>إنشاء مجتمع</Text><TextInput value={communityName} onChangeText={setCommunityName} style={styles.input} placeholder="مثل: أصدقاء الجامعة" textAlign="right" maxLength={80} /><Pressable disabled={loading} style={styles.outline} onPress={makeCommunity}><Text style={styles.outlineText}>إنشاء مجتمع خاص</Text></Pressable></View>
    <Pressable disabled={!session} style={styles.sharedButton} onPress={() => { setShowAlarm(true); setTargetId(''); }}><View style={styles.buttonLabel}><Icon name="plus" size={22} color="#FFFFFF" /><Text style={styles.sharedButtonText}>إنشاء منبه مشترك</Text></View></Pressable>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <View style={styles.section}><Text style={styles.sectionTitle}>أصدقائي</Text>{!session ? <Text style={styles.empty}>سجّل الدخول لعرض الأصدقاء وإدارة الدعوات.</Text> : friends.length ? friends.map((friend) => <View key={friend.id} style={styles.friend}><View style={styles.friendAvatar}><Text style={styles.friendLetter}>{friend.name.slice(0, 1)}</Text></View><View><Text style={styles.friendName}>{friend.name}</Text></View></View>) : <Text style={styles.empty}>لا يوجد أصدقاء بعد. شارك رابط دعوة للبدء.</Text>}</View>
    <View style={styles.section}><Text style={styles.sectionTitle}>مجتمعاتي</Text>{!session ? <Text style={styles.empty}>سجّل الدخول لإدارة المجتمعات.</Text> : communities.length ? communities.map((community) => <View key={community.id} style={styles.community}><View style={{flex: 1}}><Text style={styles.friendName}>{community.name}</Text><Text style={styles.username}>{community.memberCount} أعضاء · {community.role === 'OWNER' ? 'المالك' : community.role === 'ADMIN' ? 'مشرف' : 'عضو'}</Text></View>{community.role !== 'MEMBER' && <Pressable disabled={loading} onPress={() => inviteToCommunity(community)}><Text style={styles.inviteLink}>دعوة</Text></Pressable>}</View>) : <Text style={styles.empty}>أنشئ مجتمعك الخاص وادعُ أصدقاءك.</Text>}</View>
    <View style={styles.section}><Text style={styles.sectionTitle}>طلبات المنبه</Text>{incoming.length ? incoming.map((alarm) => <View key={alarm.id} style={styles.request}><Text style={styles.friendName}>{alarm.title}</Text><Text style={styles.username}>من {alarm.ownerName || 'صديق'} · {alarm.time} · إصدار {alarm.version}</Text><View style={styles.responseRow}><Pressable disabled={loading} style={styles.accept} onPress={() => answerAlarm(alarm, 'ACCEPTED')}><View style={styles.buttonLabel}><Icon name="check" size={16} color="#FFFFFF" /><Text style={styles.acceptText}>موافقة</Text></View></Pressable><Pressable disabled={loading} style={styles.reject} onPress={() => answerAlarm(alarm, 'REJECTED')}><View style={styles.buttonLabel}><Icon name="close" size={15} color="#A94545" /><Text style={styles.rejectText}>رفض</Text></View></Pressable></View></View>) : <Text style={styles.empty}>لا توجد طلبات تنتظر ردك.</Text>}</View>
    <Modal visible={showAlarm} animationType="slide" transparent onRequestClose={() => setShowAlarm(false)}>
      <View style={styles.modalShade}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>منبه مشترك جديد</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="إغلاق" onPress={() => setShowAlarm(false)} style={styles.closeButton}><Icon name="close" size={18} color="#6E7080" /></Pressable>
          </View>
          <Text style={styles.label}>نوع المنبه</Text>
          <View style={styles.targetRow}>
            <Pressable onPress={() => { setAlarmType('FRIEND'); setTargetId(''); }} style={[styles.targetChoice, alarmType === 'FRIEND' && styles.targetActive]}><Icon name="user" size={22} color={alarmType === 'FRIEND' ? '#E76F36' : '#849087'} filled={alarmType === 'FRIEND'} /><Text style={styles.targetText}>مع صديق</Text></Pressable>
            <Pressable onPress={() => { setAlarmType('COMMUNITY'); setTargetId(''); }} style={[styles.targetChoice, alarmType === 'COMMUNITY' && styles.targetActive]}><Icon name="community" size={22} color={alarmType === 'COMMUNITY' ? '#4782D8' : '#849087'} filled={alarmType === 'COMMUNITY'} /><Text style={styles.targetText}>مجتمع</Text></Pressable>
          </View>
          <Text style={styles.label}>اختر {alarmType === 'FRIEND' ? 'الصديق' : 'المجتمع'}</Text>
          {(alarmType === 'FRIEND' ? friends.map((friend) => ({ id: friend.id, name: friend.name })) : communities.filter((community) => community.role !== 'MEMBER').map((community) => ({ id: community.id, name: community.name }))).map((target) => <Pressable key={target.id} onPress={() => setTargetId(target.id)} style={[styles.targetItem, targetId === target.id && styles.targetItemActive]}><Text style={styles.targetText}>{target.name}</Text>{targetId === target.id ? <Icon name="check" size={20} color="#E76F36" /> : <View style={styles.selectMark} />}</Pressable>)}
          <Text style={styles.label}>عنوان المنبه</Text>
          <TextInput value={alarmTitle} onChangeText={setAlarmTitle} placeholder="موعدنا" style={styles.input} textAlign="right" maxLength={80} />
          <Text style={styles.label}>الوقت</Text>
          <TextInput value={alarmTime} onChangeText={setAlarmTime} keyboardType="numbers-and-punctuation" style={[styles.input, styles.timeInput]} textAlign="center" maxLength={5} />
          <Text style={styles.label}>رسالة (اختياري)</Text>
          <TextInput value={alarmMessage} onChangeText={setAlarmMessage} placeholder="أراك في الموعد" style={styles.input} textAlign="right" maxLength={300} />
          <Text style={styles.disclaimer}>كل عضو يقرر بنفسه. عدم الرد لا يعني موافقة.</Text>
          <Pressable disabled={loading} style={styles.primary} onPress={submitAlarm}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>إرسال طلب الموافقة</Text>}</Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  container: { paddingTop: 8, paddingBottom: 28 },
  screenHeading: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 16 },
  headingIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1 },
  heading: { color: '#4B3025', fontSize: 25, fontWeight: '800' },
  subtitle: { color: '#7B6B61', fontSize: 13, lineHeight: 21, marginTop: 7, marginBottom: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#F0E3D8', marginBottom: 13, elevation: 1, shadowColor: '#4B3025', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: {width: 0, height: 3} },
  icon: { width: 68, height: 68, borderRadius: 22, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  friendIcon: { backgroundColor: '#FFF0E5' },
  communityIcon: { backgroundColor: '#E8F3FF' },
  cardTitle: { color: '#4B3025', fontWeight: '800', fontSize: 15 },
  description: { color: '#7B6B61', fontSize: 12, lineHeight: 19, marginTop: 6, marginBottom: 12 },
  primary: { minHeight: 50, borderRadius: 15, backgroundColor: '#E76F36', alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  input: { height: 48, borderWidth: 1, borderColor: '#F0E3D8', backgroundColor: '#FFFFFF', borderRadius: 15, paddingHorizontal: 14, marginTop: 12, marginBottom: 9, color: '#4B3025' },
  timeInput: { width: 130, alignSelf: 'flex-start', fontSize: 19, fontWeight: '700' },
  label: { color: '#65483A', fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 11 },
  outline: { borderWidth: 1, borderColor: '#F0CDBB', borderRadius: 15, minHeight: 47, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  outlineText: { color: '#E76F36', fontWeight: '700' },
  error: { color: '#A94545', backgroundColor: '#FFF0F0', borderColor: '#F2D1D1', borderWidth: 1, borderRadius: 12, padding: 11, lineHeight: 19, fontSize: 12, marginBottom: 12 },
  section: { marginTop: 9 },
  sectionTitle: { color: '#4B3025', fontSize: 17, fontWeight: '800', marginBottom: 10 },
  empty: { color: '#7B6B61', fontSize: 12, lineHeight: 19, backgroundColor: '#FFFFFF', padding: 15, borderRadius: 17, borderWidth: 1, borderColor: '#F0E3D8' },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 17, padding: 13, marginBottom: 8 },
  friendAvatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  friendLetter: { color: '#B65C32', fontSize: 20, fontWeight: '800' },
  friendName: { color: '#4B3025', fontWeight: '700', fontSize: 13 },
  username: { color: '#8B7B71', fontSize: 11, marginTop: 3 },
  community: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 17, padding: 14, marginBottom: 8 },
  inviteLink: { color: '#E76F36', fontWeight: '700', padding: 8 },
  sharedButton: { minHeight: 52, borderRadius: 16, backgroundColor: '#E76F36', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  sharedButtonText: { color: '#FFFFFF', fontWeight: '800' },
  request: { backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 10 },
  responseRow: { flexDirection: 'row', gap: 8, marginTop: 11 },
  accept: { backgroundColor: '#E76F36', paddingVertical: 11, paddingHorizontal: 18, borderRadius: 13 },
  acceptText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  reject: { backgroundColor: '#FFF0E5', paddingVertical: 11, paddingHorizontal: 18, borderRadius: 13 },
  rejectText: { color: '#B65353', fontWeight: '800', fontSize: 12 },
  modalShade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,45,40,0.48)' },
  sheet: { backgroundColor: '#FFF9F4', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: '#F0E3D8', maxHeight: '90%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 19, fontWeight: '800', color: '#4B3025' },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F8EFE8', alignItems: 'center', justifyContent: 'center' },
  targetRow: { flexDirection: 'row', gap: 8 },
  targetChoice: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#F0E3D8', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 10 },
  targetActive: { borderColor: '#E76F36', backgroundColor: '#FFF0E5' },
  targetText: { color: '#65483A', fontSize: 12, fontWeight: '700' },
  targetItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#F0E3D8', borderRadius: 14, padding: 12, marginBottom: 7, backgroundColor: '#FFFFFF' },
  targetItemActive: { borderColor: '#E76F36', backgroundColor: '#FFF0E5' },
  selectMark: { width: 17, height: 17, borderRadius: 9, borderWidth: 1, borderColor: '#B9C4B9' },
  disclaimer: { color: '#858694', fontSize: 10, lineHeight: 16, marginTop: 7, marginBottom: 12 },
});
