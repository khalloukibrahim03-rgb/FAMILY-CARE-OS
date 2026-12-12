import {formatDateTimeInTimeZone} from "@/shared/utils/timezone";
import {useMemo,useState} from "react";
import {ScrollView,StyleSheet,View} from "react-native";
import {useRouter} from "expo-router";
import {useSession} from "@/features/auth/hooks";
import {useMyFamily} from "@/features/family/hooks";
import {setAppointmentStatus,type AppointmentRow} from "@/features/appointments/api";
import {useAppointments,useInvalidateAppointments} from "@/features/appointments/hooks";
import type {AppointmentStatus} from "@/features/appointments/schemas";
import {t} from "@/shared/i18n";
import {theme} from "@/shared/theme";
import {useAppTheme} from "@/shared/useAppTheme";
import {Button} from "@/shared/ui/Button";
import {Screen} from "@/shared/ui/Screen";
import {Skeleton} from "@/shared/ui/Skeleton";
import {AppText} from "@/shared/ui/Text";
type Filter="upcoming"|"history";
export default function AppointmentsScreen(){
 const {colors}=useAppTheme();
 const router=useRouter();const {session}=useSession();const {family}=useMyFamily();const familyId=family?.family.id;const uid=session?.user.id;const timezone=family?.family.timezone??"UTC";const query=useAppointments(familyId);const invalidate=useInvalidateAppointments();const [filter,setFilter]=useState<Filter>("upcoming");const [busyId,setBusyId]=useState<string|null>(null);const [error,setError]=useState(false);const now=Date.now();
 const visible=useMemo(()=>(query.data??[]).filter(item=>{const future=new Date(item.appointmentAt).getTime()>=now;return filter==="upcoming"?item.status==="scheduled"&&future:item.status!=="scheduled"||!future;}),[query.data,filter,now]);
 async function change(item:AppointmentRow,status:AppointmentStatus){setBusyId(item.id);setError(false);try{await setAppointmentStatus(item.id,status);invalidate();}catch{setError(true);}finally{setBusyId(null);}}
 return <Screen><ScrollView contentContainerStyle={styles.content}>
  <View style={styles.header}><Button title={t("common.back")} variant="ghost" onPress={()=>router.back()}/><AppText variant="display" tKey="appointments.title"/><AppText color="textSecondary" tKey="appointments.subtitle"/><Button title={t("appointments.new")} onPress={()=>router.push("/appointments-new")}/></View>
  <View style={styles.filters}><Button size="md" variant={filter==="upcoming"?"secondary":"ghost"} title={t("appointments.upcoming")} onPress={()=>setFilter("upcoming")}/><Button size="md" variant={filter==="history"?"secondary":"ghost"} title={t("appointments.history")} onPress={()=>setFilter("history")}/></View>
  {error?<AppText color="danger" tKey="common.error"/>:null}
  {query.isError?<View style={[styles.empty,{backgroundColor:colors.surface}]}><AppText color="danger" tKey="appointments.loadError"/><Button title={t("appointments.retry")} variant="secondary" onPress={()=>void query.refetch()}/></View>:null}
  {query.isPending?<><Skeleton height={140} radius={theme.radius.l}/><Skeleton height={140} radius={theme.radius.l}/></>:query.isError?null:!visible.length?<View style={[styles.empty,{backgroundColor:colors.surface}]}><AppText color="textSecondary" tKey="appointments.empty"/></View>:visible.map(item=>{
   const canManage=!!uid&&(family?.role==="owner"||family?.role==="admin"||family?.permissions.manageAppointments||item.createdBy===uid||item.transportAssignedTo===uid);
   return <View key={item.id} style={[styles.card,{backgroundColor:colors.surface,borderColor:colors.border}]}>
    <View style={styles.cardTop}><View style={styles.titleBlock}><AppText variant="heading">{item.title}</AppText><AppText variant="caption" color="textSecondary">{t(`appointments.category.${item.category}`)}</AppText></View><AppText variant="caption" color={item.status==="scheduled"?"forest":"textSecondary"}>{t(`appointments.status.${item.status}`)}</AppText></View>
    <AppText variant="bodyStrong">{formatDateTimeInTimeZone(item.appointmentAt,timezone)}</AppText>
    {item.location?<AppText color="textSecondary">{item.location}</AppText>:null}
    {item.durationMinutes?<AppText variant="caption" color="textSecondary">{item.durationMinutes} min</AppText>:null}
    {item.transportName?<AppText variant="caption" color="textSecondary">{t("appointments.transport")}: {item.transportName}</AppText>:null}
    {item.notes?<AppText color="textSecondary">{item.notes}</AppText>:null}
    {canManage&&item.status==="scheduled"?<View style={styles.actions}><Button title={t("appointments.complete")} size="md" variant="secondary" loading={busyId===item.id} disabled={busyId!==null} onPress={()=>void change(item,"completed")}/><Button title={t("appointments.cancel")} size="md" variant="ghost" loading={busyId===item.id} disabled={busyId!==null} onPress={()=>void change(item,"cancelled")}/></View>:null}
   </View>;
  })}
 </ScrollView></Screen>;
}
const styles=StyleSheet.create({content:{gap:theme.spacing.m,paddingBottom:theme.spacing.xxl},header:{gap:theme.spacing.s,marginTop:theme.spacing.l},filters:{flexDirection:"row",gap:theme.spacing.s},empty:{backgroundColor:theme.colors.surface,borderRadius:theme.radius.l,padding:theme.spacing.l,alignItems:"center"},card:{backgroundColor:theme.colors.surface,borderRadius:theme.radius.l,borderWidth:1,borderColor:theme.colors.border,padding:theme.spacing.m,gap:theme.spacing.s},cardTop:{flexDirection:"row",alignItems:"center",gap:theme.spacing.s},titleBlock:{flex:1,gap:2},actions:{flexDirection:"row",flexWrap:"wrap",gap:theme.spacing.s}});
