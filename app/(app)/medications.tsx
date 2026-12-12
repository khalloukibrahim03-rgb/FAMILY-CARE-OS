import {useState} from "react";
import {ScrollView,StyleSheet,View} from "react-native";
import {useRouter} from "expo-router";
import {useSession} from "@/features/auth/hooks";
import {useMyFamily} from "@/features/family/hooks";
import {recordMedicationDose,setMedicationActive,type MedicationRow} from "@/features/medications/api";
import {medicationIsInDateRange,scheduleOccursOnDate} from "@/features/medications/schemas";
import {useInvalidateMedications,useMedicationLogs,useMedications} from "@/features/medications/hooks";
import {t} from "@/shared/i18n";
import {theme} from "@/shared/theme";
import {useAppTheme} from "@/shared/useAppTheme";
import {Button} from "@/shared/ui/Button";
import {Screen} from "@/shared/ui/Screen";
import {Skeleton} from "@/shared/ui/Skeleton";
import {AppText} from "@/shared/ui/Text";
import {dateInTimeZone,todayInTimeZone,zonedDateTimeToIso} from "@/shared/utils/timezone";

export default function MedicationsScreen(){
 const {colors}=useAppTheme();
 const router=useRouter();const {session}=useSession();const {family}=useMyFamily();const familyId=family?.family.id;const uid=session?.user.id;
 const meds=useMedications(familyId);const logs=useMedicationLogs(familyId);const invalidate=useInvalidateMedications();const timezone=family?.family.timezone??"UTC";
 const [busyId,setBusyId]=useState<string|null>(null);const [error,setError]=useState(false);const today=todayInTimeZone(timezone);
 async function run(id:string,action:()=>Promise<void>){setBusyId(id);setError(false);try{await action();invalidate();}catch{setError(true);}finally{setBusyId(null);}}
 const recorded=(medicationId:string,scheduleId:string|null)=>(logs.data??[]).some(log=>log.medicationId===medicationId&&log.scheduleId===scheduleId&&log.taken&&dateInTimeZone(log.scheduledFor??log.loggedAt,timezone)===today);
 return <Screen><ScrollView contentContainerStyle={styles.content}>
  <View style={styles.header}><Button title={t("common.back")} variant="ghost" onPress={()=>router.back()}/><AppText variant="display" tKey="medications.title"/><AppText color="textSecondary" tKey="medications.subtitle"/><Button title={t("medications.new")} onPress={()=>router.push("/medications-new")}/></View>
  <View style={[styles.notice,{backgroundColor:colors.sageSoft}]}><AppText variant="caption" color="textSecondary" tKey="medications.familyInfoOnly"/></View>
  {error ? <AppText color="danger" tKey="common.error"/> : null}
  {meds.isError ? <View style={[styles.empty,{backgroundColor:colors.surface}]}><AppText color="danger" tKey="medications.loadError"/><Button title={t("medications.retry")} variant="secondary" onPress={()=>void meds.refetch()}/></View> : null}
  {logs.isPending && !meds.isPending ? <AppText color="textSecondary" tKey="medications.historyLoading"/> : null}
  {logs.isError ? <View style={[styles.empty,{backgroundColor:colors.surface}]}><AppText color="danger" tKey="medications.historyError"/><Button title={t("medications.retry")} variant="secondary" onPress={()=>void logs.refetch()}/></View> : null}
  {meds.isPending?<><Skeleton height={150} radius={theme.radius.l}/><Skeleton height={150} radius={theme.radius.l}/></>:meds.isError?null:!meds.data?.length?<View style={[styles.empty,{backgroundColor:colors.surface}]}><AppText color="textSecondary" tKey="medications.empty"/></View>:meds.data.map(m=><MedicationCard key={m.id} medication={m} today={today} dateEligible={medicationIsInDateRange(m.startDate,m.endDate,today)} busy={busyId===m.id} canRecordDoses={!logs.isPending&&!logs.isError} canManage={!!uid&&(family?.role==="owner"||family?.role==="admin"||family?.permissions.manageMedications||m.createdBy===uid||m.responsibleMemberId===uid)} recorded={recorded} onRecord={(scheduleId,timeOfDay)=>{if(!uid||!familyId)return;let scheduledFor:string|null=null;if(timeOfDay){try{scheduledFor=zonedDateTimeToIso(today,timeOfDay,timezone);}catch{scheduledFor=new Date().toISOString();}}void run(m.id,()=>recordMedicationDose({medicationId:m.id,scheduleId,familyId,userId:uid,scheduledFor}));}} onToggle={()=>void run(m.id,()=>setMedicationActive(m.id,!m.isActive))}/>)}
 </ScrollView></Screen>;
}
function MedicationCard({medication:m,today,dateEligible,busy,canRecordDoses,canManage,recorded,onRecord,onToggle}:{medication:MedicationRow;today:string;dateEligible:boolean;busy:boolean;canRecordDoses:boolean;canManage:boolean;recorded:(id:string,scheduleId:string|null)=>boolean;onRecord:(id:string|null,timeOfDay:string|null)=>void;onToggle:()=>void}){
 const {colors}=useAppTheme();
 const schedulesToday=m.schedules.filter(schedule=>scheduleOccursOnDate(schedule.daysOfWeek,today));
 return <View style={[styles.card,!m.isActive&&styles.inactive,{backgroundColor:colors.surface,borderColor:colors.border}]}>
  <View style={styles.cardHeader}><View style={styles.titleBlock}><AppText variant="heading">{m.name}</AppText>{m.dosage?<AppText variant="bodyStrong">{m.dosage}</AppText>:null}</View>{!m.isActive?<AppText variant="caption" color="textSecondary" tKey="medications.inactive"/>:null}</View>
  {m.instructions?<AppText color="textSecondary">{m.instructions}</AppText>:null}
  {m.responsibleName?<AppText variant="caption" color="textSecondary">{t("medications.responsible")}: {m.responsibleName}</AppText>:null}
  {m.isActive&&!dateEligible?<AppText variant="caption" color="textSecondary" tKey="medications.outsideDateRange"/>:null}
  {m.schedules.length===0?<View style={[styles.scheduleRow,{borderTopColor:colors.border}]}><AppText variant="caption" color="textSecondary" tKey="medications.noSchedule"/>{m.isActive&&dateEligible&&canRecordDoses&&!recorded(m.id,null)?<Button title={t("medications.recordDose")} size="md" variant="secondary" loading={busy} onPress={()=>onRecord(null,null)}/>:m.isActive&&dateEligible&&canRecordDoses?<AppText variant="caption" color="success" tKey="medications.recordedToday"/>:null}</View>:m.isActive&&schedulesToday.length===0&&dateEligible?<AppText variant="caption" color="textSecondary" tKey="medications.noDoseToday"/>:schedulesToday.map(s=><View key={s.id} style={[styles.scheduleRow,{borderTopColor:colors.border}]}><View style={styles.time}><AppText variant="bodyStrong">{s.timeOfDay}</AppText>{s.dosage?<AppText variant="caption" color="textSecondary">{s.dosage}</AppText>:null}</View>{m.isActive&&dateEligible?(canRecordDoses&&recorded(m.id,s.id)?<AppText variant="caption" color="success" tKey="medications.recordedToday"/>:canRecordDoses?<Button title={t("medications.recordDose")} size="md" variant="secondary" loading={busy} onPress={()=>onRecord(s.id,s.timeOfDay)}/>:null):null}</View>)}
  {canManage?<Button title={t(m.isActive?"medications.markInactive":"medications.markActive")} size="md" variant="ghost" loading={busy} disabled={busy} onPress={onToggle}/>:null}
 </View>;
}
const styles=StyleSheet.create({content:{gap:theme.spacing.m,paddingBottom:theme.spacing.xxl},header:{gap:theme.spacing.s,marginTop:theme.spacing.l},notice:{backgroundColor:theme.colors.sageSoft,borderRadius:theme.radius.m,padding:theme.spacing.m},empty:{backgroundColor:theme.colors.surface,borderRadius:theme.radius.l,padding:theme.spacing.l,alignItems:"center"},card:{backgroundColor:theme.colors.surface,borderRadius:theme.radius.l,borderWidth:1,borderColor:theme.colors.border,padding:theme.spacing.m,gap:theme.spacing.s},inactive:{opacity:0.7},cardHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:theme.spacing.s},titleBlock:{flex:1,gap:2},scheduleRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderTopWidth:1,borderTopColor:theme.colors.border,paddingTop:theme.spacing.s,gap:theme.spacing.s},time:{flex:1,gap:2}});
