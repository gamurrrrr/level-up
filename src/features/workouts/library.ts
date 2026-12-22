/**
 * The built-in exercise library. Lives in code, not in the database, so new versions of the app can improve it.
 * Exercises you create yourself are saved in the database and mixed in by useExercises().
 */
import type { Exercise, Muscle, MobilityArea } from "@/types/schema";

type Eq = Exercise["equipment"];
type Row = [id: string, name: string, demo: string, primary: Muscle, secondary: string, equipment: Eq, how: string, mistakes: string, tracking?: Exercise["tracking"]];
const split = (s: string) => s.split("|").map((x) => x.trim()).filter(Boolean);

// how and mistakes use "|" between steps.
const STRENGTH: Row[] = [
  // Legs
  ["back-squat", "Barbell back squat", "squat", "quads", "glutes,hamstrings,core", "barbell", "Rest the bar on your upper back and stand with feet about shoulder width.|Take a breath, brace, then sit down between your hips.|Go as low as you can with your heels flat and back steady, then push the floor away.", "Heels lifting off the floor|Knees collapsing inward|Rounding the lower back at the bottom"],
  ["front-squat", "Barbell front squat", "goblet", "quads", "glutes,core", "barbell", "Rest the bar on the front of your shoulders with elbows high.|Sit straight down, keeping your chest tall.|Drive up through the middle of your feet.", "Dropping the elbows|Leaning forward"],
  ["goblet-squat", "Goblet squat", "goblet", "quads", "glutes,core", "dumbbell", "Hold one dumbbell upright against your chest.|Sit down between your knees with a tall chest.|Stand up by pushing through your whole foot.", "Letting the weight pull you forward|Rushing the way down"],
  ["smith-squat", "Smith machine squat", "squat", "quads", "glutes", "smith machine", "Set the bar on your upper back with feet slightly forward.|Lower under control.|Push up without locking the knees hard.", "Feet too far back|Cutting the depth short"],
  ["hack-squat", "Hack squat", "squat", "quads", "glutes", "machine", "Place your back and shoulders flat on the pads.|Lower until your thighs are about level with the platform.|Push through your whole foot.", "Lifting the hips off the pad|Locking the knees hard"],
  ["leg-press", "Leg press", "legpress", "quads", "glutes,hamstrings", "machine", "Sit with your back and hips flat on the pads, feet shoulder width.|Lower the platform until your knees are well bent.|Push back up, stopping just before the knees lock.", "Hips curling off the seat|Locking the knees"],
  ["leg-extension", "Leg extension", "legext", "quads", "", "machine", "Line your knees up with the machine's hinge.|Straighten your legs and pause at the top.|Lower slowly.", "Swinging the weight|Dropping it on the way down"],
  ["bulgarian-split-squat", "Bulgarian split squat", "splitsquat", "quads", "glutes,hamstrings", "dumbbell", "Rest your back foot on a bench behind you.|Lower straight down until your front thigh is about level.|Push up through your front foot.", "Standing too close to the bench|Pushing off the back foot"],
  ["walking-lunge", "Walking lunge", "lunge", "quads", "glutes,hamstrings", "dumbbell", "Take a long step forward.|Lower until your back knee nearly touches the floor.|Push through the front foot into the next step.", "Very short steps|Front heel lifting"],
  ["reverse-lunge", "Reverse lunge", "lunge", "glutes", "quads,hamstrings", "dumbbell", "Step one foot straight back.|Lower with your weight on the front leg.|Push through the front foot to stand.", "Leaning on the back leg|Wobbling from a narrow stance"],
  ["step-up", "Step-up", "stepup", "quads", "glutes", "dumbbell", "Put one whole foot on a sturdy box.|Stand up using the top leg.|Lower slowly on the same leg.", "Jumping off the bottom foot|Box so high that your hips tilt"],
  ["romanian-deadlift", "Romanian deadlift", "hinge", "hamstrings", "glutes,back", "barbell", "Stand tall holding the weight, knees soft.|Push your hips back and slide the weight down your thighs.|Stop at a good hamstring stretch, then drive your hips forward.", "Turning it into a squat|Rounding the back|Letting the weight drift away"],
  ["db-romanian-deadlift", "Dumbbell Romanian deadlift", "hinge", "hamstrings", "glutes,back", "dumbbell", "Hold dumbbells in front of your thighs.|Push your hips back with a flat back.|Squeeze your glutes to stand.", "Bending the knees too much|Looking up and straining the neck"],
  ["deadlift", "Barbell deadlift", "deadlift", "back", "glutes,hamstrings,forearms", "barbell", "Stand with the bar over the middle of your feet.|Grip the bar, lift your chest and brace.|Push the floor away and stand tall, keeping the bar close.", "Yanking the bar|Rounding the lower back|Bar drifting forward"],
  ["sumo-deadlift", "Sumo deadlift", "deadlift", "glutes", "hamstrings,quads,back", "barbell", "Take a wide stance with toes turned out.|Grip inside your knees and lift your chest.|Push the floor apart and stand tall.", "Hips shooting up first|Knees falling in"],
  ["hip-thrust", "Barbell hip thrust", "hipthrust", "glutes", "hamstrings", "barbell", "Rest your upper back on a bench with the bar over your hips.|Tuck your chin and push through your heels.|Pause with your hips level, then lower.", "Arching the lower back|Feet too far away"],
  ["glute-bridge", "Glute bridge", "bridge", "glutes", "hamstrings,core", "bodyweight", "Lie on your back with knees bent.|Push through your heels and lift your hips.|Squeeze for a second, then lower.", "Pushing through the toes|Overarching at the top", "reps"],
  ["leg-curl", "Lying leg curl", "legcurl", "hamstrings", "calves", "machine", "Lie face down with the pad just above your heels.|Curl your heels toward you.|Lower slowly.", "Lifting the hips|Letting the weight drop"],
  ["seated-leg-curl", "Seated leg curl", "legext", "hamstrings", "calves", "machine", "Sit with the pad behind your lower legs.|Curl your heels under the seat.|Return slowly.", "Sitting too far forward|Rushing"],
  ["cable-kickback", "Cable glute kickback", "kickback", "glutes", "hamstrings", "cable", "Attach the ankle strap and hold the frame.|Push your leg back without arching.|Return slowly.", "Arching the lower back|Swinging the leg"],
  ["hip-abduction", "Hip abduction machine", "abduction", "glutes", "hips", "machine", "Sit tall with the pads outside your knees.|Push your knees apart and pause.|Return slowly.", "Bouncing|Using momentum"],
  ["hip-adduction", "Hip adduction machine", "abduction", "hips", "", "machine", "Sit tall with the pads inside your knees.|Squeeze your knees together and pause.|Open slowly.", "Opening wider than is comfortable|Rushing"],
  ["standing-calf-raise", "Standing calf raise", "calf", "calves", "", "machine", "Stand on the balls of your feet.|Rise as high as you can and pause.|Lower until you feel a stretch.", "Bouncing|Tiny movements"],
  ["seated-calf-raise", "Seated calf raise", "calf", "calves", "", "machine", "Sit with the pad on your thighs.|Rise onto the balls of your feet and pause.|Lower slowly to a stretch.", "Bouncing at the bottom"],
  ["back-extension", "Back extension", "hinge", "glutes", "hamstrings,back", "bodyweight", "Set the pad just below your hips.|Fold forward with a flat back.|Squeeze your glutes to come back level.", "Leaning back past straight", "reps"],
  ["kettlebell-swing", "Kettlebell swing", "hinge", "glutes", "hamstrings,core", "kettlebell", "Hinge and hike the bell back between your legs.|Snap your hips forward so the bell floats up.|Let it fall and hinge again.", "Squatting instead of hinging|Lifting with the arms"],
  // Push
  ["bench-press", "Barbell bench press", "bench", "chest", "triceps,shoulders", "barbell", "Lie with your eyes under the bar and squeeze your shoulder blades.|Lower the bar to mid chest.|Press up and slightly back.", "Bouncing off the chest|Elbows flared straight out|Hips lifting"],
  ["db-bench-press", "Dumbbell bench press", "bench", "chest", "triceps,shoulders", "dumbbell", "Hold the dumbbells over your chest.|Lower them beside your chest with elbows at about 45 degrees.|Press up until your arms are straight.", "Clanging the weights together|Losing the shoulder blade squeeze"],
  ["incline-db-press", "Incline dumbbell press", "incline", "chest", "shoulders,triceps", "dumbbell", "Set the bench to a low incline.|Lower the dumbbells to your upper chest.|Press up over your shoulders.", "Bench too steep|Short range"],
  ["incline-bench-press", "Incline barbell press", "incline", "chest", "shoulders,triceps", "barbell", "Set the bench to a low incline.|Lower the bar to your upper chest.|Press up over your shoulders.", "Bar drifting toward the stomach|Bouncing"],
  ["chest-press-machine", "Chest press machine", "bench", "chest", "triceps,shoulders", "machine", "Set the seat so the handles line up with mid chest.|Press forward without locking hard.|Return slowly.", "Shoulders rolling forward|Seat too low"],
  ["push-up", "Push-up", "pushup", "chest", "triceps,shoulders,core", "bodyweight", "Put your hands just wider than your shoulders.|Keep one straight line from head to heels.|Lower your chest, then push the floor away.", "Sagging hips|Flaring the elbows", "reps"],
  ["cable-fly", "Cable fly", "fly", "chest", "shoulders", "cable", "Stand between the cables with elbows slightly bent.|Bring your hands together in a wide hug.|Open slowly until you feel a stretch.", "Turning it into a press|Too much weight"],
  ["pec-deck", "Pec deck", "fly", "chest", "shoulders", "machine", "Sit tall with your back on the pad.|Bring the handles together and squeeze.|Open slowly.", "Shoulders creeping up|Going too far back"],
  ["dip", "Dip", "dip", "triceps", "chest,shoulders", "bodyweight", "Support yourself on straight arms.|Lower until your elbows are at about 90 degrees.|Press back up.", "Dropping too deep|Shrugging", "reps"],
  ["overhead-press", "Barbell overhead press", "barpress", "shoulders", "triceps,core", "barbell", "Start with the bar at your collarbone.|Brace your stomach and glutes.|Press up and move your head through at the top.", "Leaning back|Pressing around the face"],
  ["db-shoulder-press", "Dumbbell shoulder press", "press", "shoulders", "triceps", "dumbbell", "Hold the dumbbells at ear height.|Press up until your arms are straight.|Lower with control.", "Arching the back|Stopping halfway"],
  ["shoulder-press-machine", "Shoulder press machine", "press", "shoulders", "triceps", "machine", "Set the seat so the handles are at shoulder height.|Press up.|Lower slowly.", "Seat too low|Shrugging"],
  ["lateral-raise", "Lateral raise", "lateral", "shoulders", "", "dumbbell", "Hold the dumbbells by your sides.|Lift out to the side to about shoulder height.|Lower slowly.", "Swinging|Shrugging the shoulders"],
  ["cable-lateral-raise", "Cable lateral raise", "lateral", "shoulders", "", "cable", "Stand side-on to a low cable.|Lift out to about shoulder height.|Lower slowly.", "Leaning away|Lifting too high"],
  ["triceps-pushdown", "Triceps pushdown", "pushdown", "triceps", "", "cable", "Pin your elbows to your sides.|Push down until your arms are straight.|Return until your forearms are level.", "Elbows drifting forward|Leaning on the bar"],
  ["overhead-triceps-extension", "Overhead triceps extension", "ohext", "triceps", "", "dumbbell", "Hold one dumbbell overhead with both hands.|Lower it behind your head.|Straighten your arms.", "Flaring the elbows|Arching the back"],
  ["skull-crusher", "Skull crusher", "bench", "triceps", "", "barbell", "Lie down with the bar over your shoulders.|Bend only your elbows, lowering toward your forehead.|Straighten your arms.", "Moving the upper arms|Going too heavy"],
  // Pull
  ["pull-up", "Pull-up", "pullup", "back", "biceps,core", "bodyweight", "Hang with palms facing away.|Pull your elbows down toward your ribs.|Lower until your arms are straight.", "Swinging|Half reps", "reps"],
  ["chin-up", "Chin-up", "pullup", "back", "biceps", "bodyweight", "Hang with palms facing you.|Pull your chest toward the bar.|Lower slowly.", "Kicking|Shrugging at the bottom", "reps"],
  ["lat-pulldown", "Lat pulldown", "pulldown", "back", "biceps", "cable", "Sit with your thighs under the pad and grip wider than your shoulders.|Pull the bar to your upper chest.|Let it rise slowly until your arms are straight.", "Leaning far back|Pulling behind the neck"],
  ["close-grip-pulldown", "Close-grip pulldown", "pulldown", "back", "biceps", "cable", "Hold the close handle with arms straight.|Pull your elbows down to your sides.|Return slowly.", "Using momentum|Rounding forward"],
  ["seated-cable-row", "Seated cable row", "cablerow", "back", "biceps", "cable", "Sit tall with knees slightly bent.|Pull the handle to your belly and squeeze your shoulder blades.|Reach forward slowly.", "Rocking back and forth|Shrugging"],
  ["barbell-row", "Barbell row", "row", "back", "biceps,hamstrings", "barbell", "Hinge forward with a flat back.|Pull the bar to your lower ribs.|Lower with control.", "Standing up as you pull|Rounding the back"],
  ["db-row", "One-arm dumbbell row", "row", "back", "biceps", "dumbbell", "Support yourself on a bench with a flat back.|Pull the dumbbell toward your hip.|Lower to a full stretch.", "Twisting the body|Pulling to the armpit"],
  ["chest-supported-row", "Chest-supported row", "row", "back", "biceps", "machine", "Rest your chest on the pad.|Pull your elbows back and squeeze.|Lower slowly.", "Lifting the chest off the pad"],
  ["face-pull", "Face pull", "facepull", "shoulders", "back", "cable", "Set the rope at face height.|Pull toward your forehead with elbows high.|Return slowly.", "Too heavy|Elbows dropping"],
  ["reverse-fly", "Reverse fly", "reversefly", "shoulders", "back", "dumbbell", "Hinge forward with a flat back.|Open your arms out to the side.|Lower slowly.", "Swinging|Standing up"],
  ["db-curl", "Dumbbell curl", "curl", "biceps", "forearms", "dumbbell", "Stand tall with palms forward.|Curl without moving your elbows.|Lower slowly.", "Swinging the body|Elbows moving forward"],
  ["hammer-curl", "Hammer curl", "curl", "biceps", "forearms", "dumbbell", "Hold the dumbbells with palms facing each other.|Curl up.|Lower slowly.", "Swinging|Rushing the way down"],
  ["cable-curl", "Cable curl", "curl", "biceps", "forearms", "cable", "Stand facing a low cable.|Curl the handle up with still elbows.|Lower slowly.", "Leaning back"],
  ["barbell-curl", "Barbell curl", "curl", "biceps", "forearms", "barbell", "Hold the bar at shoulder width.|Curl up with still elbows.|Lower slowly.", "Swinging the hips"],
  ["shrug", "Dumbbell shrug", "calf", "back", "forearms", "dumbbell", "Hold heavy dumbbells by your sides.|Lift your shoulders straight up.|Pause, then lower.", "Rolling the shoulders"],
  // Core and carries
  ["plank", "Plank", "plank", "core", "shoulders", "bodyweight", "Rest on your forearms and toes.|Keep one straight line from head to heels.|Breathe and keep your stomach tight.", "Sagging hips|Holding your breath", "time"],
  ["side-plank", "Side plank", "sideplank", "core", "hips", "bodyweight", "Rest on one forearm with your feet stacked.|Lift your hips into a straight line.|Hold, then switch sides.", "Hips dropping|Rolling forward", "time"],
  ["dead-bug", "Dead bug", "deadbug", "core", "hips", "bodyweight", "Lie on your back with arms and knees up.|Lower the opposite arm and leg slowly.|Return and switch.", "Lower back lifting off the floor", "reps"],
  ["hanging-leg-raise", "Hanging leg raise", "hangraise", "core", "hips", "bodyweight", "Hang from a bar.|Lift your legs without swinging.|Lower slowly.", "Swinging", "reps"],
  ["cable-crunch", "Cable crunch", "crunch", "core", "", "cable", "Kneel facing a high cable with the rope by your head.|Curl your ribs toward your hips.|Return slowly.", "Pulling with the arms|Moving at the hips"],
  ["crunch", "Crunch", "crunch", "core", "", "bodyweight", "Lie down with knees bent.|Lift your shoulder blades off the floor.|Lower slowly.", "Pulling on the neck", "reps"],
  ["farmer-carry", "Farmer carry", "walk", "forearms", "core,back", "dumbbell", "Hold a heavy weight in each hand.|Stand tall and walk with short steps.|Count the seconds.", "Leaning to one side|Rushing", "time"],
  ["treadmill-walk", "Treadmill or outdoor walk", "walk", "full body", "calves", "other", "Pick a pace where you can still talk.|Stand tall and let your arms swing.|Log the time in seconds.", "Holding the rails the whole time", "time"],
];

type MRow = [id: string, name: string, demo: string, area: MobilityArea, muscle: Muscle, seconds: number, perSide: 0 | 1, difficulty: "easy" | "medium" | "hard", how: string];
const MOBILITY: MRow[] = [
  ["m-hip-flexor", "Half-kneeling hip flexor stretch", "hipflexor", "hips", "hips", 40, 1, "easy", "Kneel on one knee with the other foot in front.|Tuck your hips under and shift forward gently.|Keep your chest tall."],
  ["m-90-90", "90/90 hip switch", "twist", "hips", "hips", 60, 0, "medium", "Sit with both knees bent to about 90 degrees.|Rotate both knees to the other side.|Go slowly and use your hands if you need them."],
  ["m-deep-squat", "Deep squat hold", "deepsquat", "hips", "hips", 45, 0, "medium", "Sit into a low squat with your heels down.|Gently press your knees out with your elbows.|Hold something sturdy if you like."],
  ["m-leg-swing", "Leg swings", "legswing", "hips", "hips", 30, 1, "easy", "Hold a wall for balance.|Swing one leg forward and back.|Keep it relaxed and controlled."],
  ["m-butterfly", "Butterfly stretch", "abduction", "hips", "hips", 45, 0, "easy", "Sit with the soles of your feet together.|Sit tall and let your knees relax down.|Breathe slowly."],
  ["m-ankle-rock", "Ankle rock", "anklerock", "ankles", "ankles", 40, 1, "easy", "Kneel with one foot in front.|Move your front knee past your toes, heel down.|Rock back and repeat."],
  ["m-wall-calf", "Wall calf stretch", "wallcalf", "ankles", "calves", 40, 1, "easy", "Put your hands on a wall and step one foot back.|Press the back heel down.|Keep the back leg straight."],
  ["m-calf-raise", "Slow calf raise", "calf", "ankles", "calves", 40, 0, "easy", "Stand near a wall.|Rise onto your toes slowly.|Lower even slower."],
  ["m-arm-circle", "Arm raises and circles", "armcircle", "shoulders", "shoulders", 40, 0, "easy", "Stand tall with relaxed shoulders.|Raise your arms overhead, then circle down.|Change direction halfway."],
  ["m-cross-body", "Cross-body shoulder stretch", "crossbody", "shoulders", "shoulders", 30, 1, "easy", "Bring one arm across your chest.|Hold it gently with the other arm.|Keep the shoulder low."],
  ["m-chest-open", "Doorway chest stretch", "chestopen", "shoulders", "chest", 40, 0, "easy", "Rest your forearms on a door frame.|Step through gently until your chest opens.|Do not force it."],
  ["m-thread-needle", "Thread the needle", "threadneedle", "shoulders", "back", 40, 1, "easy", "Start on hands and knees.|Slide one arm under your body and lower the shoulder.|Reach back up and repeat."],
  ["m-cat-cow", "Cat-cow", "catcow", "back", "back", 45, 0, "easy", "Start on hands and knees.|Arch gently, then round your back.|Move with your breath."],
  ["m-child", "Child's pose", "child", "back", "back", 45, 0, "easy", "Kneel and sit back on your heels.|Reach your arms forward.|Let your forehead rest and breathe."],
  ["m-cobra", "Cobra stretch", "cobra", "back", "back", 30, 0, "medium", "Lie face down with hands under your shoulders.|Lift your chest gently.|Keep your hips on the floor."],
  ["m-seated-twist", "Seated twist", "twist", "back", "back", 30, 1, "easy", "Sit tall with legs crossed.|Turn gently to one side.|Breathe out as you turn."],
  ["m-standing-fold", "Standing forward fold", "fold", "hamstrings", "hamstrings", 40, 0, "easy", "Stand with soft knees.|Fold from your hips and let your head hang.|Roll up slowly."],
  ["m-seated-fold", "Seated hamstring reach", "seatedfold", "hamstrings", "hamstrings", 45, 0, "easy", "Sit with your legs out in front.|Reach toward your toes with a long back.|Stop at a gentle stretch."],
  ["m-down-dog", "Downward dog", "downdog", "hamstrings", "hamstrings", 40, 0, "medium", "From a plank, push your hips up and back.|Press your chest toward your legs.|Bend your knees if you need to."],
  ["m-knee-hug", "Lying knee hug", "kneehug", "glutes", "glutes", 30, 1, "easy", "Lie on your back.|Hug one knee toward your chest.|Keep the other leg relaxed."],
  ["m-figure-four", "Figure-four stretch", "kneehug", "glutes", "glutes", 40, 1, "easy", "Lie on your back and cross one ankle over the other knee.|Pull the bottom leg toward you.|Keep your head relaxed."],
  ["m-glute-bridge", "Slow glute bridge", "bridge", "glutes", "glutes", 40, 0, "easy", "Lie on your back with knees bent.|Lift your hips slowly.|Lower one bit of your spine at a time."],
  ["m-worlds-greatest", "World's greatest stretch", "worldgreatest", "full body", "full body", 45, 1, "medium", "Step into a long lunge with both hands down.|Reach one arm up toward the ceiling.|Follow your hand with your eyes."],
  ["m-inchworm", "Inchworm", "downdog", "full body", "full body", 45, 0, "medium", "Fold forward and walk your hands to a plank.|Pause for a breath.|Walk your feet back in and stand."],
  ["m-dead-bug", "Slow dead bug", "deadbug", "full body", "core", 40, 0, "easy", "Lie on your back with arms and knees up.|Lower the opposite arm and leg.|Keep your back gently on the floor."],
];

export const LIBRARY: Exercise[] = [
  ...STRENGTH.map(([id, name, demo, primary, secondary, equipment, how, mistakes, tracking = "weight"]): Exercise => ({
    id, name, demo, primary, secondary: secondary.split(",").filter(Boolean) as Muscle[], equipment, tracking,
    category: "strength", instructions: split(how), mistakes: split(mistakes),
  })),
  ...MOBILITY.map(([id, name, demo, area, primary, seconds, perSide, difficulty, how]): Exercise => ({
    id, name, demo, area, primary, secondary: [], seconds, perSide: !!perSide, difficulty, equipment: "bodyweight", tracking: "time",
    category: "mobility", instructions: split(how), mistakes: ["Forcing past a gentle stretch", "Holding your breath"],
  })),
];
export const LIBRARY_BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));
