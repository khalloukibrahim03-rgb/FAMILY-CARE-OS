import {useState} from "react";
import {Pressable,ScrollView,StyleSheet,View} from "react-native";
import {useRouter} from "expo-router";
import {useSession} from "@/features/auth/hooks";
import {useFamilyMembers,useMyFamily} from "@/features/family/hooks";
import {createAppointment} from "@/features/appointments/api";
import {useInvalidateAppointments} from "@/features/appointments/hooks";
import {APPOINTMENT_CATEGORIES,appointmentSchema,localAppointmentIso,type AppointmentCategory} from "@/features/appointments/schemas";
import {t,type StringKey} from "@/shared/i18n";
import {theme} from "@/shared/theme";
import {useAppTheme} from "@/shared/useAppTheme";
import {Button} from "@/shared/ui/Button";
import {Input} from "@/shared/ui/Input";
import {Screen} from "@/shared/ui/Screen";
import {AppText} from "@/shared/ui/Text";
import {todayInTimeZone} from "@/shared/utils/timezone";
export default function NewAppointmentScreen(){
  const { colors } = useAppTheme();
 const router=useRouter();const {session}=useSession();const {family}=useMyFamily();const familyId=family?.family.id;const uid=session?.user.id;const members=useFamilyMembers(familyId);const invalidate=useInvalidateAppointments();const timezone=family?.family.timezone??"UTC";
 const [title,setTitle]=useState("");const [category,setCategory]=useState<AppointmentCategory>("medical");const [location,setLocation]=useState("");const [date,setDate]=useState<string|null>(null);const dateValue=date??todayInTimeZone(timezone);const [time,setTime]=useState("09:00");const [duration,setDuration]=useState("30");const [notes,setNotes]=useState("");const [transport,setTransport]=useState<string|null>(null);const [error,setError]=useState<StringKey|null>(null);const [busy,setBusy]=useState(false);
 async function submit(){if(!familyId||!uid)return;const parsed=appointmentSchema.safeParse({title,category,location,date:dateValue,time,durationMinutes:duration,notes,transportAssignedTo:transport});if(!parsed.success){setError((parsed.error.issues[0]?.message??"common.error") as StringKey);return;}setBusy(true);setError(null);try{await createAppointment({familyId,userId:uid,title:parsed.data.title,category:parsed.data.category,location:parsed.data.location,appointmentAt:localAppointmentIso(parsed.data.date,parsed.data.time,timezone),durationMinutes:parsed.data.durationMinutes,transportAssignedTo:parsed.data.transportAssignedTo,notes:parsed.data.notes});invalidate();router.back();}catch(error){setError(error instanceof RangeError?"appointments.error.nonexistentLocalTime":"common.error");setBusy(false);}}
 return <Screen><ScrollView contentContainerStyle={styles.content}>
  <View style={styles.header}><Button title={t("common.back")} variant="ghost" onPress={()=>router.back()}/><AppText variant="display" tKey="appointments.newTitle"/><AppText color="textSecondary" tKey="appointments.subtitle"/><AppText variant="caption" color="textSecondary" tKey="appointments.timezoneHint"/></View>
  <Input label={t("appointments.titleField")} value={title} onChangeText={setTitle} maxLength={200}/>
  <View style={styles.group}><AppText variant="bodyStrong" tKey="appointments.category"/><View style={styles.chips}>{APPOINTMENT_CATEGORIES.map(v=><Chip key={v} label={t(`appointments.category.${v}`)} selected={category===v} onPress={()=>setCategory(v)}/>)}</View></View>
  <Input label={t("appointments.location")} value={location} onChangeText={setLocation} maxLength={300}/>
  <Input label={t("appointments.date")} value={dateValue} onChangeText={setDate} placeholder="YYYY-MM-DD"/>
  <Input label={t("appointments.time")} value={time} onChangeText={setTime} placeholder="09:30"/>
  <Input label={t("appointments.duration")} value={duration} onChangeText={setDuration} keyboardType="number-pad"/>
  <Input label={t("appointments.notes")} value={notes} onChangeText={setNotes} multiline maxLength={1000}/>
  <View style={styles.group}><AppText variant="bodyStrong" tKey="appointments.transport"/><View style={styles.chips}><Chip label={t("appointments.transportNone")} selected={transport===null} onPress={()=>setTransport(null)}/>{members.filter(m=>m.role!=="parent").map(m=><Chip key={m.user_id} label={m.display_name||m.profile?.full_name||t("roles.member")} selected={transport===m.user_id} onPress={()=>setTransport(m.user_id)}/>)}</View></View>
  {error?<AppText color="danger" accessibilityLiveRegion="polite">{t(error)}</AppText>:null}
  <Button title={t("appointments.create")} loading={busy} disabled={busy} onPress={()=>void submit()}/>
 </ScrollView></Screen>;
}
function Chip({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}) {
  const { colors } = useAppTheme();
  return <Pressable accessibilityRole="radio" accessibilityState={{selected}} onPress={onPress} style={[styles.chip,selected&&styles.chipActive,{backgroundColor:selected?colors.sageSoft:colors.background,borderColor:selected?colors.primary:colors.border}]}><AppText variant="bodyStrong" color={selected?"forest":"textSecondary"}>{label}</AppText></Pressable>;
}
const styles=StyleSheet.create({content:{gap:theme.spacing.s,paddingBottom:theme.spacing.xxl},header:{gap:theme.spacing.s,marginTop:theme.spacing.l},group:{gap:theme.spacing.s,marginTop:theme.spacing.s},chips:{flexDirection:"row",flexWrap:"wrap",gap:theme.spacing.s},chip:{borderRadius:theme.radius.pill,borderWidth:1,borderColor:theme.colors.border,backgroundColor:theme.colors.background,paddingHorizontal:theme.spacing.m,minHeight:theme.touchTarget.standard,justifyContent:"center"},chipActive:{borderColor:theme.colors.forest,backgroundColor:theme.colors.sageSoft}});
