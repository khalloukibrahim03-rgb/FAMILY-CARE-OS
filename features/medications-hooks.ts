import {useQuery,useQueryClient} from "@tanstack/react-query";
import {useSession} from "@/features/auth/hooks";
import {fetchMedicationLogs,fetchMedications} from "./medications-api";
export function useMedications(familyId:string|undefined){const {session}=useSession();return useQuery({queryKey:["medications",familyId],queryFn:()=>fetchMedications(familyId as string),enabled:!!familyId&&!!session,staleTime:15000});}
export function useMedicationLogs(familyId:string|undefined){const {session}=useSession();return useQuery({queryKey:["medicationLogs",familyId],queryFn:()=>fetchMedicationLogs(familyId as string),enabled:!!familyId&&!!session,staleTime:10000});}
export function useInvalidateMedications(){const client=useQueryClient();return()=>{void client.invalidateQueries({queryKey:["medications"]});void client.invalidateQueries({queryKey:["medicationLogs"]});};}
