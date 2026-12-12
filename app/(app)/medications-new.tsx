import {useState} from "react";
import {Pressable,ScrollView,StyleSheet,View} from "react-native";
import {useRouter} from "expo-router";
import {useSession} from "@/features/auth/hooks";
import {useFamilyMembers,useMyFamily} from "@/features/family/hooks";
import {createMedication} from "@/features/medications/api";
import {useInvalidateMedications} from "@/features/medications/hooks";
import {medicationSchema,parseScheduleTimes} from "@/features/medications/schemas";
import {t,type StringKey} from "@/shared/i18n";
import {theme} from "@/shared/theme";
import {useAppTheme} from "@/shared/useAppTheme";
import {Button} from "@/shared/ui/Button";
import {Input} from "@/shared/ui/Input";
import {Screen} from "@/shared/ui/Screen";
import {AppText} from "@/shared/ui/Text";
import {todayInTimeZone} from "@/shared/utils/timezone";

export default function NewMedicationScreen(){
  const { colors } = useAppTheme();
 const router=useRouter();const {session}=useSession();const {family}=useMyFamily();const familyId=family?.family.id;const uid=session?.user.id;const members=useFamilyMembers(familyId);const invalidate=useInvalidateMedications();const timezone=family?.family.timezone??"UTC";const canAssignOthers=family?.role==="owner"||family?.role==="admin"||family?.permissions.manageMedications;const selectableMembers=canAssignOthers?members:members.filter(m=>m.user_id===uid);
 const [name,setName]=useState("");const [dosage,setDosage]=useState("");const [instructions,setInstructions]=useState("");const [startDate,setStartDate]=useState<string|null>(null);const startDateValue=startDate??todayInTimeZone(timezone);const [endDate,setEndDate]=useState("");const [times,setTimes]=useState("");const [responsible,setResponsible]=useState<string|null>(uid??null);const [error,setError]=useState<StringKey|null>(null);const [busy,setBusy]=useState(false);
 async function submit(){if(!familyId||!uid)return;const parsed=medicationSchema.safeParse({name,dosage,instructions,startDate:startDateValue,endDate:endDate.trim()||null,responsibleMemberId:responsible,scheduleTimes:times});if(!parsed.success){setError((parsed.error.issues[0]?.message??"common.error") as StringKey);return;}setBusy(true);setError(null);try{await createMedication({familyId,userId:uid,name:parsed.data.name,dosage:parsed.data.dosage,instructions:parsed.data.instructions,startDate:parsed.data.startDate,endDate:parsed.data.endDate,responsibleMemberId:parsed.data.responsibleMemberId,scheduleTimes:parseScheduleTimes(parsed.data.scheduleTimes)});invalidate();router.back();}catch{setError("common.error");setBusy(false);}}
 return <Screen><ScrollView contentContainerStyle={styles.content}>
  <View style={styles.header}><Button title={t("common.back")} variant="ghost" onPress={()=>router.back()}/><AppText variant="display" tKey="medications.newTitle"/><AppText color="textSecondary" tKey="medications.familyInfoOnly"/></View>
  <Input label={t("medications.name")} value={name} onChangeText={setName} maxLength={120}/>
  <Input label={t("medications.dosage")} value={dosage} onChangeText={setDosage} maxLength={200}/>
  <Input label={t("medications.instructions")} value={instructions} onChangeText={setInstructions} multiline maxLength={1000}/>
  <Input label={t("medications.startDate")} value={startDateValue} onChangeText={setStartDate} placeholder="YYYY-MM-DD"/>
  <Input label={t("medications.endDate")} value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD"/>
  <Input label={t("medications.times")} value={times} onChangeText={setTimes} placeholder="08:00, 20:00"/>
  <AppText variant="caption" color="textSecondary" tKey="medications.timesHint"/>
  <View style={styles.group}><AppText variant="bodyStrong" tKey="medications.responsible"/><View style={styles.chips}>
   {selectableMembers.map(m=><Chip key={m.user_id} label={m.display_name||m.profile?.full_name||t("roles.member")} selected={responsible===m.user_id} onPress={()=>setResponsible(m.user_id)}/>)}
   {canAssignOthers?<Chip label={t("medications.responsibleNone")} selected={responsible===null} onPress={()=>setResponsible(null)}/>:null}
  </View></View>
  {error?<AppText color="danger" accessibilityLiveRegion="polite">{t(error)}</AppText>:null}
  <Button title={t("medications.create")} loading={busy} disabled={busy} onPress={()=>void submit()}/>
 </ScrollView></Screen>;
}
function Chip({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}) {
  const { colors } = useAppTheme();
  return <Pressable accessibilityRole="radio" accessibilityState={{selected}} onPress={onPress} style={[styles.chip,selected&&styles.chipActive,{backgroundColor:selected?colors.sageSoft:colors.background,borderColor:selected?colors.primary:colors.border}]}><AppText variant="bodyStrong" color={selected?"forest":"textSecondary"}>{label}</AppText></Pressable>;
}
const styles=StyleSheet.create({content:{gap:theme.spacing.s,paddingBottom:theme.spacing.xxl},header:{gap:theme.spacing.s,marginTop:theme.spacing.l},group:{gap:theme.spacing.s,marginTop:theme.spacing.s},chips:{flexDirection:"row",flexWrap:"wrap",gap:theme.spacing.s},chip:{borderRadius:theme.radius.pill,borderWidth:1,borderColor:theme.colors.border,backgroundColor:theme.colors.background,paddingHorizontal:theme.spacing.m,minHeight:theme.touchTarget.standard,justifyContent:"center"},chipActive:{borderColor:theme.colors.forest,backgroundColor:theme.colors.sageSoft}});
