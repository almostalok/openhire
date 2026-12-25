import { useState } from "react";
import { Reasons } from "./assist";
function calendar(id: string, time: string) {
  const stamp = (d: number) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const start = Date.parse(time);
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Open Hire//Interview//EN",
    "BEGIN:VEVENT",
    "UID:" + id + "@openhire",
    "SUMMARY:Open Hire interview",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(content);
}
import { CalendarDays, ClipboardList } from "lucide-react";
import { Entry } from "../shared/catalog";
import { useApp, Input, Note, date } from "./ui";

