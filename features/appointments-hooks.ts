import {useQuery,useQueryClient} from "@tanstack/react-query";
import {useSession} from "@/features/auth/hooks";
import {fetchAppointments} from "./appointments-api";
export function useAppointments(familyId:string|undefined){const {session}=useSession();return useQuery({queryKey:["appointments",familyId],queryFn:()=>fetchAppointments(familyId as string),enabled:!!familyId&&!!session,staleTime:15000});}
export function useInvalidateAppointments(){const client=useQueryClient();return()=>{void client.invalidateQueries({queryKey:["appointments"]});};}
