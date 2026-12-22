import { useSettings } from "@/hooks/data";
import { Card, Row } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { GOAL_INFO } from "./logic";

/** A small link to the goal page, shown where the goal matters. */
export function GoalRow() {
  const { goal } = useSettings();
  return <Card className="py-1"><Row className="py-1" to="/goal" left={<Icon name={goal ? GOAL_INFO[goal].icon : "star"} size={28} />} title={goal ? `My goal: ${GOAL_INFO[goal].name}` : "Pick a goal"} sub={goal ? "See workout and food tips for it" : "Lose weight, maintain or grow muscle"} /></Card>;
}
