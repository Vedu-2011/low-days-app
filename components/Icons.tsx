import { ShieldHalf, ShieldAlert, Snowflake, Wind, CircleQuestionMark, Thermometer, Syringe, Phone, Printer, Send, Users, Hand, House, Copy, Calendar, ShieldCheck, Circle, Hourglass, CalendarPlus, ClipboardList, MessageSquareText, type LucideIcon } from "lucide-react";
import type { DayState } from "@/lib/schema";

export const STATE_ICON: Record<DayState, LucideIcon> = {
  extra_care: ShieldAlert, low: ShieldHalf, low_care_team: ShieldHalf, later_possible: Hourglass,
  cold: Snowflake, chemo: Syringe, virus_only: Wind, cant_tell: CircleQuestionMark, none: Circle,
};
export { ShieldHalf, ShieldAlert, Snowflake, Wind, CircleQuestionMark, Thermometer, Syringe, Phone, Printer, Send, Users, Hand, House, Copy, Calendar, ShieldCheck, CalendarPlus, ClipboardList, MessageSquareText };
