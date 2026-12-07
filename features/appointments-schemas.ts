import { zonedDateTimeToIso } from "@/shared/utils/timezone";
import {z} from "zod";
export const APPOINTMENT_CATEGORIES=["medical","personal","family","other"] as const;
export type AppointmentCategory=(typeof APPOINTMENT_CATEGORIES)[number];
export const APPOINTMENT_STATUSES=["scheduled","completed","cancelled"] as const;
export type AppointmentStatus=(typeof APPOINTMENT_STATUSES)[number];
const validDate=(v:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const [y,m,d]=v.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d));return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d;};
export const appointmentSchema=z.object({title:z.string().trim().min(1,"auth.error.required").max(200,"appointments.error.titleLength"),category:z.enum(APPOINTMENT_CATEGORIES),location:z.string().trim().max(300,"appointments.error.locationLength"),date:z.string().refine(validDate,"appointments.error.invalidDate"),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/,"appointments.error.invalidTime"),durationMinutes:z.string().trim().refine(v=>v===""||/^\d+$/.test(v),"appointments.error.invalidDuration").transform(v=>v===""?null:Number(v)).refine(v=>v===null||(v>=5&&v<=1440),"appointments.error.invalidDuration"),notes:z.string().trim().max(1000,"appointments.error.notesLength"),transportAssignedTo:z.string().uuid().nullable()});
export type AppointmentInput=z.infer<typeof appointmentSchema>;
export function localAppointmentIso(date:string,time:string,timeZone:string):string{return zonedDateTimeToIso(date,time,timeZone);}
