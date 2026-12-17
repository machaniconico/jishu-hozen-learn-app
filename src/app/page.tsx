import { HomeToday } from "@/components/home-today";
import { ALL_LESSONS } from "@/lib/lessons-data";
import { getBankStats } from "@/lib/question-bank";

export default function HomePage() {
  return <HomeToday lessonCount={ALL_LESSONS.length} questionCount={getBankStats().total} />;
}
