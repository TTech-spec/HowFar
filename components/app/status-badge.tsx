import { Badge } from "@/components/ui/badge";
import type { AttendanceStatus, BookingStatus } from "@/lib/mock-data";

const bookingMap: Record<BookingStatus, { label: string; variant: "success" | "warning" | "destructive" | "info" | "secondary" | "outline" }> = {
  confirmed: { label: "Confirmed", variant: "success" },
  pending_payment: { label: "Awaiting payment", variant: "warning" },
  pending_approval: { label: "Needs approval", variant: "info" },
  completed: { label: "Completed", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "outline" },
  no_show: { label: "No-show", variant: "destructive" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const s = bookingMap[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export const attendanceStyles: Record<AttendanceStatus, { label: string; dot: string; chip: string }> = {
  present: { label: "Present", dot: "bg-success", chip: "bg-success text-success-foreground border-success" },
  late: { label: "Late", dot: "bg-warning", chip: "bg-warning text-warning-foreground border-warning" },
  absent: { label: "Absent", dot: "bg-destructive", chip: "bg-destructive text-destructive-foreground border-destructive" },
  excused: { label: "Excused", dot: "bg-info", chip: "bg-info text-info-foreground border-info" },
  unmarked: { label: "Unmarked", dot: "bg-muted-foreground/40", chip: "" },
};
