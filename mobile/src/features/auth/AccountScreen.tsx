import { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { authenticate, deleteAccount as deleteRemoteAccount, getAlarms, isApiConfigured, MeadApiError, PRIVACY_POLICY_VERSION, resendVerificationEmail, verifyEmail, type MeadSession } from '../../services/api';
import { acknowledgeAlarmEvent, canPostAlarmNotifications, canScheduleExactAlarm, cancelLocalAlarm, getPendingAlarmEvents, isNativeAlarmEngineAvailable, openExactAlarmSettings, openNotificationSettings } from '../../services/alarmEngine';
import { Icon } from '../../components/Icon';

export function AccountScreen({ session, onSession }: { session: MeadSession | null; onSession: (session: MeadSession | null) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyViewed, setPrivacyViewed] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const submit = async () => {
    setMessage('');
    if (!isApiConfigured()) { setMessage('لم يتم إعداد عنوان الخادم. أضف EXPO_PUBLIC_MEAD_API_URL إلى بيئة التشغيل.'); return; }
    if (mode === 'register' && (!privacyViewed || !privacyAccepted)) { setMessage('افتح سياسة الخصوصية وأكد قراءتها وموافقتك للمتابعة.'); return; }
    setLoading(true);
    try {
      const result = mode === 'register'
        ? await authenticate('register', { name, email, password, privacyPolicyVersion: PRIVACY_POLICY_VERSION })
        : await authenticate('login', { email, password });
      if ('verificationRequired' in result) {
        setVerificationEmail(result.email);
        setVerificationCode('');
        setMessage('تم إنشاء الحساب، وجارٍ إرسال رمز التأكيد إلى بريدك الإلكتروني.');
      } else {
        onSession(result);
        setPassword('');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذر تسجيل الدخول.');
      if (error instanceof MeadApiError && ['EMAIL_NOT_VERIFIED', 'EMAIL_DELIVERY_UNAVAILABLE'].includes(error.code)) {
        setVerificationEmail(email.trim());
        setVerificationCode('');
      }
    } finally { setLoading(false); }
  };

  const confirmEmail = async () => {
    setMessage('');
    setLoading(true);
    try {
      const result = await verifyEmail(verificationEmail, verificationCode.trim());
      setVerificationEmail('');
      setVerificationCode('');
      setPassword('');
      onSession(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذر تأكيد البريد الإلكتروني.');
    } finally { setLoading(false); }
  };

  const resendCode = async () => {
    setMessage('');
    setLoading(true);
    try {
      const result = await resendVerificationEmail(verificationEmail);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذر إرسال رمز جديد.');
    } finally { setLoading(false); }
  };

  const confirmDeleteAccount = () => {
    Alert.alert('حذف الحساب نهائيًا؟', 'سيُحذف حسابك وبياناته على الخادم، بما فيها المنبهات والأصدقاء والمجتمعات. لا يمكن التراجع عن هذا الإجراء.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف الحساب', style: 'destructive', onPress: () => { void deleteAccount(); } },
    ]);
  };

  const deleteAccount = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const alarms = await getAlarms(session.token);
      for (const alarm of alarms) await cancelLocalAlarm(alarm.id);
      const appearanceValue = await AsyncStorage.getItem('mead.alarm-appearance');
      if (appearanceValue) {
        const appearance = JSON.parse(appearanceValue) as Record<string, unknown>;
        for (const alarm of alarms) delete appearance[alarm.id];
        await AsyncStorage.setItem('mead.alarm-appearance', JSON.stringify(appearance));
      }
      const events = await getPendingAlarmEvents();
      for (const event of events) await acknowledgeAlarmEvent(event.eventKey);
      await deleteRemoteAccount(session.token);
      onSession(null);
      Alert.alert('تم حذف الحساب', 'حُذف حسابك وبياناته من الخادم، وأُلغيت المنبهات المرتبطة به على هذا الجهاز.');
    } catch (error) {
      Alert.alert('تعذر حذف الحساب', error instanceof Error ? error.message : 'حاول مرة أخرى.');
    } finally { setLoading(false); }
  };

  const showAlarmPermission = async () => {
    if (!isNativeAlarmEngineAvailable()) {
      Alert.alert('إعداد المنبهات', 'لتفعيل الرنين على هذا الجهاز، ثبّت تطبيق ميعاد على Android واسمح بالإشعارات والمنبهات الدقيقة.');
      return;
    }
    try {
      if (!(await canPostAlarmNotifications())) {
        Alert.alert('إشعارات ميعاد متوقفة', 'فعّل إشعارات التطبيق لتظهر تنبيهات المنبهات.', [
          { text: 'لاحقًا', style: 'cancel' },
          { text: 'إعداد الإشعارات', onPress: openNotificationSettings },
        ]);
        return;
      }
      if (!(await canScheduleExactAlarm())) {
        Alert.alert('السماح بالمنبهات الدقيقة', 'افتح إعدادات Android واسمح لميعاد بجدولة المنبهات الدقيقة.', [
          { text: 'لاحقًا', style: 'cancel' },
          { text: 'فتح الإعدادات', onPress: openExactAlarmSettings },
        ]);
        return;
      }
      Alert.alert('الصلاحيات مفعّلة', 'الإشعارات والمنبهات الدقيقة مفعّلة لهذا التطبيق.');
    } catch (error) {
      Alert.alert('تعذر التحقق من الصلاحية', error instanceof Error ? error.message : 'حاول مرة أخرى.');
    }
  };

  if (session) return <View style={styles.container}>
    <View style={styles.screenHeading}><View style={styles.headingIcon}><Icon name="user" size={34} color="#E76F36" strokeWidth={2} filled /></View><View><Text style={styles.heading}>حسابك</Text><Text style={styles.subtitle}>مساحتك الشخصية وإعداداتك</Text></View></View>
    <View style={styles.profile}><View style={styles.avatar}><Text style={styles.avatarText}>{session.user.name.slice(0, 1)}</Text></View><View><Text style={styles.name}>{session.user.name}</Text></View></View>
    <Text style={styles.note}>حسابك متصل بخادم ميعاد لمزامنة بياناتك.</Text>
    <Pressable style={styles.outlineButton} onPress={() => onSession(null)}><Icon name="logout" size={19} color="#D45658" /><Text style={styles.outlineLabel}>تسجيل الخروج</Text></Pressable>
    <Pressable style={styles.menuRow} onPress={showAlarmPermission}><View style={styles.menuLabelRow}><View style={[styles.menuIconBadge, styles.orangeBadge]}><Icon name="bell" size={27} color="#E76F36" filled /></View><Text style={styles.menuText}>صلاحية المنبهات الدقيقة</Text></View><Icon name="chevron" size={20} color="#A1A0AD" /></Pressable>
    <Pressable style={styles.menuRow} onPress={() => setShowPrivacy(true)}><View style={styles.menuLabelRow}><View style={[styles.menuIconBadge, styles.greenBadge]}><Icon name="shield" size={27} color="#159E85" filled /></View><Text style={styles.menuText}>سياسة الخصوصية</Text></View><Icon name="chevron" size={20} color="#A1A0AD" /></Pressable>
    <Pressable disabled={loading} style={[styles.deleteButton, loading && styles.disabled]} onPress={confirmDeleteAccount}><Text style={styles.deleteLabel}>حذف الحساب وبياناته</Text></Pressable>
    <PrivacyPolicyModal visible={showPrivacy} onClose={() => setShowPrivacy(false)} onRead={() => { setPrivacyViewed(true); setShowPrivacy(false); }} />
  </View>;

  if (verificationEmail) return <View style={styles.container}>
    <View style={styles.authIntro}><View style={[styles.headingIcon, styles.authHeadingIcon]}><Icon name="user" size={36} color="#E76F36" filled /></View><Text style={styles.heading}>تأكيد البريد</Text></View>
    <Text style={styles.subtitle}>أدخل رمز التأكيد المكوّن من 6 أرقام المرسل إلى {verificationEmail}. صالح لمدة 10 دقائق. إذا لم يصلك، تحقق من الرسائل غير المرغوب فيها أو اطلب رمزًا جديدًا.</Text>
    <Text style={styles.label}>رمز التأكيد</Text>
    <TextInput value={verificationCode} onChangeText={setVerificationCode} style={styles.input} textAlign="center" keyboardType="number-pad" maxLength={6} placeholder="000000" autoComplete="one-time-code" />
    {!!message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
    <Pressable disabled={loading} style={[styles.submit, loading && styles.disabled]} onPress={confirmEmail}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>تأكيد البريد</Text>}</Pressable>
    <Pressable disabled={loading} onPress={resendCode}><Text style={styles.switchMode}>إرسال رمز جديد</Text></Pressable>
    <Pressable disabled={loading} onPress={() => { setVerificationEmail(''); setVerificationCode(''); setMessage(''); setMode('login'); }}><Text style={styles.switchMode}>العودة لتسجيل الدخول</Text></Pressable>
  </View>;

  return <View style={styles.container}>
    <View style={styles.authIntro}><View style={[styles.headingIcon, styles.authHeadingIcon]}><Icon name={mode === 'login' ? 'user' : 'users'} size={36} color="#E76F36" filled /></View><Text style={styles.heading}>{mode === 'login' ? 'أهلًا بعودتك' : 'أنشئ حسابك'}</Text></View>
    <Text style={styles.subtitle}>{mode === 'login' ? 'سجّل الدخول لمزامنة منبهاتك.' : 'أنشئ حسابًا لتأكيد بريدك ومزامنة منبهاتك.'}</Text>
    {mode === 'register' && <><Text style={styles.label}>الاسم</Text><TextInput value={name} onChangeText={setName} style={styles.input} textAlign="right" placeholder="اسمك" autoComplete="name" /></>}
    <Text style={styles.label}>البريد الإلكتروني</Text><TextInput value={email} onChangeText={setEmail} style={styles.input} textAlign="left" keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} placeholder="name@example.com" />
    <Text style={styles.label}>كلمة المرور</Text><TextInput value={password} onChangeText={setPassword} style={styles.input} textAlign="left" secureTextEntry autoCapitalize="none" placeholder="10 أحرف على الأقل" />
    {mode === 'register' && <View style={styles.termsBlock}><Pressable onPress={() => setShowPrivacy(true)}><Text style={styles.policyLink}>اقرأ سياسة الخصوصية</Text></Pressable><Pressable onPress={() => { if (!privacyViewed) { setMessage('افتح سياسة الخصوصية أولًا ثم أكد قراءتها.'); return; } setPrivacyAccepted((value) => !value); }} style={styles.terms}><View style={[styles.checkbox, privacyAccepted && styles.checked]}>{privacyAccepted && <Icon name="check" size={13} color="#FFFFFF" strokeWidth={2.5} />}</View><Text style={styles.termsText}>قرأت سياسة الخصوصية وأوافق عليها</Text></Pressable></View>}
    {!!message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
    <Pressable disabled={loading} style={[styles.submit, loading && styles.disabled]} onPress={submit}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</Text>}</Pressable>
    <Pressable onPress={() => { setMode((value) => value === 'login' ? 'register' : 'login'); setMessage(''); setPrivacyAccepted(false); setPrivacyViewed(false); }}><Text style={styles.switchMode}>{mode === 'login' ? 'ليس لديك حساب؟ أنشئ حسابًا' : 'لديك حساب بالفعل؟ سجّل الدخول'}</Text></Pressable>
    <PrivacyPolicyModal visible={showPrivacy} onClose={() => setShowPrivacy(false)} onRead={() => { setPrivacyViewed(true); setShowPrivacy(false); }} />
  </View>;
}

function PrivacyPolicyModal({ visible, onClose, onRead }: { visible: boolean; onClose: () => void; onRead: () => void }) {
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
    <View style={styles.policyContainer}>
      <Text style={styles.policyTitle}>سياسة خصوصية ميعاد</Text>
      <ScrollView style={styles.policyScroll} contentContainerStyle={styles.policyContent}>
        <Text style={styles.policyText}>آخر تحديث: 26 نوفمبر 2026{"\n"}الجهة المسؤولة: المهندس حسن — شركة NIVO{"\n"}للتواصل وطلبات الخصوصية: nivo8046@gmail.com</Text>
        <Text style={styles.policyHeading}>البيانات التي نجمعها</Text>
        <Text style={styles.policyText}>نجمع الاسم والبريد الإلكتروني وكلمة المرور بعد تجزئتها (ولا نخزنها بصيغتها الأصلية)، وحالة تأكيد البريد. نحفظ بيانات المنبهات التي تختار مزامنتها (العنوان والوقت والمنطقة الزمنية والتكرار)، وبيانات الأصدقاء والمجتمعات والدعوات واستجابات المنبهات. تُخزّن إعدادات الرنين وبعض المنبهات المحلية على جهازك.</Text>
        <Text style={styles.policyHeading}>كيف نستخدم البيانات</Text>
        <Text style={styles.policyText}>نستخدمها لإنشاء الحساب والتحقق من البريد وتسجيل الدخول ومزامنة المنبهات وتشغيل ميزات الأصدقاء والمجتمعات وإرسال الدعوات والتنبيهات اللازمة للخدمة. عند إرسال رمز التأكيد، يعالج مزود البريد عنوان المستلم والرسالة.</Text>
        <Text style={styles.policyHeading}>المشاركة ومقدمو الخدمة</Text>
        <Text style={styles.policyText}>تُعالج بيانات الحساب والمزامنة عبر Railway وقاعدة PostgreSQL المستضافة عليها. تُرسل رسائل التأكيد عبر Gmail. عندما تنشئ منبهًا اجتماعيًا أو دعوة، تظهر المعلومات اللازمة للمشاركين الذين تختارهم. لا تضع معلومات شديدة الحساسية في عناوين المنبهات أو رسائل الدعوة.</Text>
        <Text style={styles.policyHeading}>الاحتفاظ والحذف</Text>
        <Text style={styles.policyText}>نحتفظ ببيانات الحساب اللازمة لتقديم الخدمة حتى تطلب حذف الحساب. يمكنك حذف الحساب من صفحة حسابك؛ يحذف الخادم الحساب والبيانات المرتبطة به، ويلغي التطبيق المنبهات المتزامنة على الجهاز الذي تنفذ منه الحذف. قد تبقى نسخ احتياطية لدى مزود الاستضافة إلى أن تنتهي دورة الاحتفاظ الخاصة به، وقد لا تتلقى الأجهزة الأخرى إلغاء المنبهات وهي غير متصلة. المنبهات المحلية غير المرتبطة بالحساب تبقى على جهازك حتى تحذفها أو تزيل التطبيق.</Text>
        <Text style={styles.policyHeading}>حماية البيانات وحقوقك</Text>
        <Text style={styles.policyText}>نستخدم HTTPS، وتُخزن كلمات المرور ورموز التأكيد بصيغة مجزأة، وتنتهي صلاحية الرمز بعد 10 دقائق. تُحفظ جلسة الدخول في مخزن Android الآمن، بينما قد تبقى إعدادات ومنبهات محلية على الجهاز. لا توجد وسيلة نقل أو تخزين خالية تمامًا من المخاطر. لطلب الوصول إلى بياناتك أو تصحيحها أو حذفها أو للاستفسار عن الخصوصية، راسلنا على البريد أعلاه. تخضع الحقوق والإجراءات للأنظمة السارية في بلدك.</Text>
        <Text style={styles.policyHeading}>التغييرات والنطاق</Text>
        <Text style={styles.policyText}>قد نحدّث هذه السياسة عند تغيير طريقة عمل التطبيق، وسنُظهر تاريخ التحديث هنا. أُعدت هذه الصياغة على أساس الوظائف الحالية للتطبيق؛ يُنصح بمراجعتها قانونيًا قبل النشر التجاري في أي دولة.</Text>
      </ScrollView>
      <Pressable style={styles.submit} onPress={onRead}><Text style={styles.submitText}>تمت قراءة السياسة</Text></Pressable>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  container: { paddingTop: 8, paddingBottom: 28 },
  screenHeading: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 17 },
  authIntro: { alignItems: 'flex-start', marginBottom: 7 },
  headingIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  authHeadingIcon: { width: 68, height: 68, borderRadius: 22, backgroundColor: '#FFF0E5', marginBottom: 17 },
  heading: { color: '#4B3025', fontSize: 25, fontWeight: '800' },
  subtitle: { color: '#7B6B61', fontSize: 13, lineHeight: 21, marginTop: 7, marginBottom: 20 },
  label: { color: '#65483A', fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 11 },
  input: { backgroundColor: '#FFFFFF', borderColor: '#F0E3D8', borderWidth: 1, borderRadius: 15, height: 50, paddingHorizontal: 14, color: '#4B3025', fontSize: 14 },
  submit: { backgroundColor: '#E76F36', minHeight: 51, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.65 },
  error: { color: '#A94545', backgroundColor: '#FFF0F0', borderColor: '#F2D1D1', borderWidth: 1, borderRadius: 14, padding: 12, lineHeight: 19, fontSize: 12, marginTop: 12 },
  switchMode: { color: '#E76F36', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 18 },
  terms: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14 },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: '#B5B2C1', borderRadius: 6 },
  checked: { backgroundColor: '#E76F36', borderColor: '#E76F36' },
  termsText: { color: '#66766F', fontSize: 11 },
  termsBlock: { marginTop: 14 },
  policyLink: { color: '#E76F36', fontSize: 12, fontWeight: '700' },
  policyContainer: { flex: 1, padding: 20, paddingTop: 54, backgroundColor: '#FFF9F3' },
  policyTitle: { color: '#4B3025', fontSize: 21, fontWeight: '800', textAlign: 'right', marginBottom: 14 },
  policyScroll: { flex: 1 },
  policyContent: { paddingBottom: 18 },
  policyHeading: { color: '#65483A', fontSize: 15, fontWeight: '800', textAlign: 'right', marginTop: 16, marginBottom: 6 },
  policyText: { color: '#5E5048', fontSize: 13, lineHeight: 23, textAlign: 'right' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#FFFFFF', borderRadius: 21, borderColor: '#F0E3D8', borderWidth: 1, padding: 16, marginBottom: 14 },
  avatar: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#E76F36', fontSize: 24, fontWeight: '800' },
  name: { color: '#4B3025', fontWeight: '800', fontSize: 15 },
  note: { color: '#7B6B61', fontSize: 11, marginBottom: 12 },
  outlineButton: { borderWidth: 1, borderColor: '#F0D8CB', borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginBottom: 16, backgroundColor: '#FFFFFF' },
  outlineLabel: { color: '#D45658', fontWeight: '700' },
  deleteButton: { alignItems: 'center', justifyContent: 'center', minHeight: 46, borderColor: '#D45658', borderWidth: 1, borderRadius: 14, marginTop: 8, backgroundColor: '#FFFFFF' },
  deleteLabel: { color: '#D45658', fontWeight: '700' },
  menuRow: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E3D8', borderRadius: 18, marginBottom: 10, paddingVertical: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIconBadge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  orangeBadge: { backgroundColor: '#FFF0E5' },
  greenBadge: { backgroundColor: '#E5F7F2' },
  purpleBadge: { backgroundColor: '#F1ECFF' },
  menuText: { color: '#65483A', fontSize: 13, fontWeight: '600' },
});
