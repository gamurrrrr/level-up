/**
 * Real YouTube videos for the built-in exercises.
 *
 * Every row was looked up on YouTube: the video's id, the channel that made it, and its title.
 * We only link to a video, we never copy it, and the app always shows who made it.
 * An exercise without a row falls back to a YouTube search.
 */
const VIDEOS: Record<string, readonly [youtubeId: string, creator: string, title: string]> = {
  "back-squat": ["PGFvWqAQRm8","THEE Karadigm","How to Barbell Squat (Step‑by‑Step Guide)"],
  "front-squat": ["OafwrCoaQj0","Mike Robertson","The Complete and Step by Step Guide to Front Squat Technique"],
  "goblet-squat": ["6mf0oa2GGUc","Runna","Goblet Squat Tutorial - Proper Form and Technique"],
  "smith-squat": ["iAcRGCsG_PY","Travis Tarrant","Exercise Tutorial: Smith Machine Squat"],
  "hack-squat": ["-lAnEGH2blE","Physio Plus Fitness","How to Do the Hack Squat"],
  "leg-press": ["P-FZknD_DxM","FITNESS MEDIA","Leg Press: Machine Workout Proper Form and Technique"],
  "leg-extension": ["4ZDm5EbiFI8","PureGym","How To Do A Leg Extension"],
  "bulgarian-split-squat": ["2YhcpVkhrH4","Citizen Athletics","Target Glutes & Quads: Proper Form For the Bulgarian Split Squat"],
  "walking-lunge": ["I34ysEkPK7w","Bobby Maximus","Dumbbell Walking Lunge - How To"],
  "reverse-lunge": ["DkMHHY5jazs","B & Co. Health","How to do Dumbbell Reverse Lunges Exercise"],
  "step-up": ["9ZknEYboBOQ","Bobby Maximus","Dumbbell Step-up - How To"],
  "romanian-deadlift": ["jDoFx1usXfk","Scott Bentley","Barbell Romanian Deadlift (RDL) - Full Tutorial"],
  "db-romanian-deadlift": ["hQgFixeXdZo","J2FIT Strength & Conditioning","Dumbbell Romanian (RDL) Deadlift |TECHNIQUE for Beginners"],
  "deadlift": ["XxWcirHIwVo","Jeremy Ethier","How to PROPERLY Deadlift for Growth (5 Easy Steps)"],
  "sumo-deadlift": ["e0zwvjIPZ_w","Jordan Syatt","Sumo Deadlift Form: Everything You Need to Know"],
  "hip-thrust": ["qFxTNOiQIAU","Marie Wold","HOW TO: Do Hip Thrusts Best Exercise For Glutes w/ Bret Contreras"],
  "glute-bridge": ["OUgsJ8-Vi0E","Airrosti Rehab Centers","How to Perform the Perfect Glute Bridge"],
  "leg-curl": ["SbSNUXPRkc8","PureGym","How To Do A Lying Leg Curl (Prone Leg Curl)"],
  "seated-leg-curl": ["1WmAWuuGqYA","MenoMojo","How To: Seated Leg Curl Machine"],
  "cable-kickback": ["VSgMyiOu0uE","Your House Fitness","How to Do Cable Glute Kickbacks"],
  "hip-abduction": ["nFFNEfdCQ20","Hammer Fitness","Hip Abduction Machine: How To"],
  "hip-adduction": ["E0VGANa91HM","Mike P","How to Use the Hip Adductor Machine"],
  "standing-calf-raise": ["ucy86plaufg","MenoMojo","How to: Machine Standing Calf Raise"],
  "seated-calf-raise": ["arvYK3YwaIc","White Lion Strong-Gym","How to Use the Seated Calf Raise Machine"],
  "back-extension": ["WJm88qItjeE","Colossus Fitness","How to Target Glutes on the Back Extension Machine"],
  "kettlebell-swing": ["yeB_J0rqc5Q","Cavemantraining","How to Kettlebell Swing for Beginners"],
  "bench-press": ["4Y2ZdHCOXok","Jeremy Ethier","How to PROPERLY Bench Press for Growth (5 Easy Steps)"],
  "db-bench-press": ["EPsJ9cH9o_c","First Rep","How to Dumbbell Bench Press: Beginner Form Guide (Step by Step)"],
  "incline-db-press": ["OC7Qs_SAO2E","Jack Hanrahan Fitness","How To Do Incline Dumbbell Press Correctly"],
  "incline-bench-press": ["_aJHyS_JAaY","MuscleWiki","How to do Incline Barbell Bench Press"],
  "chest-press-machine": ["B-zyH8OTlsg","Hammer Fitness","Machine Chest Press: How To"],
  "push-up": ["WDIpL0pjun0","National Academy of Sports Medicine (NASM)","How to do a Push-Up"],
  "cable-fly": ["J2h--eoHK_U","Andrew Kwong (DeltaBolic)","Cable Chest Fly Guide"],
  "pec-deck": ["-DZXcuPi4vk","Live Lean TV Daily Exercises","How To: Pec Deck Machine Fly"],
  "dip": ["nyymAfre3s0","Telugu Run Machine","How to Do Dips with Proper Form"],
  "overhead-press": ["cGnhixvC8uA","National Academy of Sports Medicine (NASM)","How to do a Barbell Overhead Press"],
  "db-shoulder-press": ["qEwKCR5JCog","ScottHermanFitness","How To: Dumbbell Shoulder Press"],
  "shoulder-press-machine": ["GcY6TZxfS0k","PureGym","How To Use The Shoulder Press Machine"],
  "lateral-raise": ["XPPfnSEATJA","National Academy of Sports Medicine (NASM)","How to do a Dumbbell Lateral Raise"],
  "cable-lateral-raise": ["Z5FA9aq3L6A","PureGym","How To Do Cable Lateral Raises"],
  "triceps-pushdown": ["K--j4Qh9d2s","Germain Craddock's EVA","Cable Rope Triceps Pushdown - Proper Form"],
  "overhead-triceps-extension": ["xbNm9fRoUTw","Catalyst Athletics","Dumbbell Overhead Tricep Extension"],
  "skull-crusher": ["D47mYdoKllE","MyTraining App","EZ Bar Skull Crushers - Triceps Exercise"],
  "pull-up": ["iBtL9nX2qOs","CHRIS HERIA","How To Do The Perfect Pull Up"],
  "chin-up": ["T78xCiw_R6g","LIVESTRONG","How to Do Chin Ups"],
  "lat-pulldown": ["CAwf7n6Luuc","ScottHermanFitness","How To: Lat Pulldown"],
  "close-grip-pulldown": ["-HA56qLRK84","Blackstone Labs","How to do a V-Bar Pulldown"],
  "seated-cable-row": ["7o2oolbmzeI","ScottHermanFitness","How To: Seated Cable Low-Row"],
  "barbell-row": ["vT2GjY_Umpw","Gabriel Sey","How To: Bent Over Barbell Row"],
  "db-row": ["fURsHPHgssI","The Healthy Habit","Single-Arm Dumbbell Row on a Bench"],
  "chest-supported-row": ["h2Xafysr43E","Horton Barbell","Chest Supported DB Row (Exercise Library)"],
  "face-pull": ["eTCBSFlCJ_s","National Academy of Sports Medicine (NASM)","How to do a Face Pull"],
  "reverse-fly": ["JoCRRZ3zRtI","HybridFitness","How to: Dumbbell Reverse Fly"],
  "db-curl": ["6DeLZ6cbgWQ","Chris McCarthy","How to Perform Standing Dumbbell Bicep Curls"],
  "hammer-curl": ["zC3nLlEvin4","ScottHermanFitness","How To: Dumbbell Hammer Curl"],
  "cable-curl": ["7e62jkaXZ7c","Jack L Graham","How to Do a Cable Bicep Curl (Proper Form)"],
  "barbell-curl": ["QZEqB6wUPxQ","ScottHermanFitness","How To: Barbell Bicep Curl"],
  "shrug": ["xiLT85G_GuU","J2FIT Strength & Conditioning","Dumbbell Shrug (Proper Form)"],
  "plank": ["mwlp75MS6Rg","National Academy of Sports Medicine (NASM)","How to do a Plank"],
  "side-plank": ["44ND4bOB-T0","National Academy of Sports Medicine (NASM)","How to do a Side Plank"],
  "dead-bug": ["bxn9FBrt4-A","National Academy of Sports Medicine (NASM)","How to do a Dead Bug"],
  "hanging-leg-raise": ["Pr1ieGZ5atk","ATHLEAN-X","Hanging Leg Raise"],
  "cable-crunch": ["NJQROeaBiVE","KevinLisakFitness","How To: Kneeling Cable Crunch (Core)"],
  "crunch": ["M6yAoJJQvGY","PS Fit","How to Do a Crunch Correctly"],
  "farmer-carry": ["AXOrMG1rwu0","Travis Tarrant","Exercise Tutorial: Farmers Carry / Walk"],
  "treadmill-walk": ["_VPWUPSmGQc","Tom Pfeiffer Fitness","How to Walk with Good Posture & Technique"],
  "dead-hang": ["x0QbLW6fa7A","Women Who Lift Weights","How To Do A Pull Up Dead Hang Hold"],
  "scap-pull-up": ["1I9JZz8iNFA","Dr. Sara Solomon","Hanging Scapular Pull Ups Tutorial"],
  "inverted-row": ["sHeLHRd_nCs","Athletic Insight","How to do an Inverted Row with Proper Form"],
  "band-pull-up": ["4yE-XGDWJPg","REP","How to do Banded Assisted Pull-Ups"],
  "assisted-pull-up": ["THSFzwAqYgk","McMaster Marauders","How to use the Assisted Pull Up Machine"],
  "top-hold": ["QfZXc2Sdg6A","ZOAR Fitness","Chin-over-Bar Hold"],
  "negative-pull-up": ["gbPURTSxQLY","Bodybuilding.com","How To Do a Negative Pull-Up"],
  "hollow-hold": ["3kC0YkaY6jo","ashleybordenfitness","Hollow body hold: progressions"],
  "wall-push-up": ["YB0egDzsu18","Stylecraze Fitness","Wall Push Ups For Beginners"],
  "incline-push-up": ["Oy1AzohemMc","Travis Tarrant","Exercise Tutorial: Incline Push Up"],
  "knee-push-up": ["fa9hNURBT-c","Anthony Mayatt","How To Do Push-Ups On Your Knees Correctly"],
  "negative-push-up": ["tN7xyrlwPaY","The Cook & The Coach","Negative Push Ups - For Beginners"],
  "shoulder-tap": ["sNmFn1qmT28","Born Fitness","Plank with Shoulder Taps: How To"],
  "pike-push-up": ["XckEEwa1BPI","National Academy of Sports Medicine (NASM)","How to do a Pike Push-Up"],
};

/** Moves that are the same exercise done slowly, so they can share a video. */
const SAME: Record<string, string> = { "m-glute-bridge": "glute-bridge", "m-dead-bug": "dead-bug" };

export type ExerciseVideo = { url: string; creator: string; title: string };

export function videoFor(exerciseId: string): ExerciseVideo | null {
  const row = VIDEOS[SAME[exerciseId] ?? exerciseId];
  return row ? { url: `https://www.youtube.com/watch?v=${row[0]}`, creator: row[1], title: row[2] } : null;
}
