import { useEffect, useState } from "react";
import { venue, weekStart } from "@/lib/next-touch/session-flow";
const current = () => weekStart(venue(Date.now()).date);
export function useWeek() {
  const [week, setWeek] = useState(current);
  useEffect(() => {
    const refresh = () => setWeek(current());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return week;
}
