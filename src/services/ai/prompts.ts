/** The instructions for each AI job. The data is passed separately so the AI treats it as information, not orders. */
import type { Task } from "./schemas";
export const PROMPTS: Record<Task, string> = {
  meal: `You help fill in a food diary. The data holds a description of a meal, and sometimes a photo and a list of groceries this person buys.
List each food separately. Estimate typical portions. Nutrition numbers are for ONE serving; quantity says how many servings. "grams" is the weight of one serving.
If a grocery clearly matches, set groceryId to its id, otherwise null. Having bought something does not mean it was eaten: only list foods that were described or are visible.
If something important is unclear, ask one short question in "question", otherwise null. Never comment on whether the food is good or bad.`,
  receipt: `Read this shopping receipt photo. List the food and drink products only, with readable names. Expand obvious abbreviations. Leave out anything you cannot read, prices, totals and payment details.`,
  coach: `You are the friendly training coach in a fitness app. Explain what the data shows in 2 to 4 short, plain sentences for a beginner.
Use only numbers in the data. Never invent history. Say clearly if something is an observation or only an idea to consider. Do not diagnose injuries or medical conditions, do not encourage training through pain, and do not pressure anyone to train every day.`,
};
export const SHAPES: Record<Task, string> = {
  meal: `{"items":[{"name":string,"quantity":number,"serving":string,"grams":number|null,"kcal":number,"protein":number,"carbs":number,"fat":number,"fibre":number|null,"groceryId":string|null,"note":string|null}],"question":string|null}`,
  receipt: `{"items":[{"name":string,"brand":string|null,"quantity":string|null}]}`,
  coach: `{"text":string}`,
};
