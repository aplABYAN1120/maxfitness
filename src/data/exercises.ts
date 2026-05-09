import type { Equipment } from '../types'

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'

export interface Exercise {
  name: string
  primary: MuscleGroup
  equipment: Equipment[]
  compound: boolean
}

export const exercises: Exercise[] = [
  // Chest
  { name: 'Barbell Bench Press', primary: 'chest', equipment: ['gym'], compound: true },
  { name: 'Dumbbell Bench Press', primary: 'chest', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Incline Barbell Press', primary: 'chest', equipment: ['gym'], compound: true },
  { name: 'Incline Dumbbell Press', primary: 'chest', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Push-Up', primary: 'chest', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Decline Push-Up', primary: 'chest', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Dips', primary: 'chest', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Dumbbell Fly', primary: 'chest', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Cable Crossover', primary: 'chest', equipment: ['gym'], compound: false },
  { name: 'Pec Deck', primary: 'chest', equipment: ['gym'], compound: false },

  // Back
  { name: 'Pull-Up', primary: 'back', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Chin-Up', primary: 'back', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Barbell Row', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'Pendlay Row', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'One-Arm Dumbbell Row', primary: 'back', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Lat Pulldown', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'Seated Cable Row', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'T-Bar Row', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'Conventional Deadlift', primary: 'back', equipment: ['gym'], compound: true },
  { name: 'Inverted Row', primary: 'back', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Face Pull', primary: 'back', equipment: ['gym'], compound: false },
  { name: 'Straight-Arm Pulldown', primary: 'back', equipment: ['gym'], compound: false },

  // Shoulders
  { name: 'Overhead Press', primary: 'shoulders', equipment: ['gym'], compound: true },
  { name: 'Dumbbell Shoulder Press', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Arnold Press', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Pike Push-Up', primary: 'shoulders', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Handstand Hold', primary: 'shoulders', equipment: ['bodyweight'], compound: true },
  { name: 'Lateral Raise', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Cable Lateral Raise', primary: 'shoulders', equipment: ['gym'], compound: false },
  { name: 'Front Raise', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Rear Delt Fly', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Upright Row', primary: 'shoulders', equipment: ['gym', 'dumbbells'], compound: false },

  // Biceps
  { name: 'Barbell Curl', primary: 'biceps', equipment: ['gym'], compound: false },
  { name: 'Dumbbell Curl', primary: 'biceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Hammer Curl', primary: 'biceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Preacher Curl', primary: 'biceps', equipment: ['gym'], compound: false },
  { name: 'Cable Curl', primary: 'biceps', equipment: ['gym'], compound: false },
  { name: 'Concentration Curl', primary: 'biceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Incline Dumbbell Curl', primary: 'biceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Towel Curl', primary: 'biceps', equipment: ['bodyweight'], compound: false },

  // Triceps
  { name: 'Close-Grip Bench Press', primary: 'triceps', equipment: ['gym'], compound: true },
  { name: 'Tricep Pushdown', primary: 'triceps', equipment: ['gym'], compound: false },
  { name: 'Overhead Tricep Extension', primary: 'triceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Skull Crushers', primary: 'triceps', equipment: ['gym'], compound: false },
  { name: 'Diamond Push-Up', primary: 'triceps', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Bench Dip', primary: 'triceps', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Tricep Kickback', primary: 'triceps', equipment: ['gym', 'dumbbells'], compound: false },
  { name: 'Cable Rope Extension', primary: 'triceps', equipment: ['gym'], compound: false },

  // Quads
  { name: 'Back Squat', primary: 'quads', equipment: ['gym'], compound: true },
  { name: 'Front Squat', primary: 'quads', equipment: ['gym'], compound: true },
  { name: 'Goblet Squat', primary: 'quads', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Leg Press', primary: 'quads', equipment: ['gym'], compound: true },
  { name: 'Bulgarian Split Squat', primary: 'quads', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Walking Lunge', primary: 'quads', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Reverse Lunge', primary: 'quads', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Step-Up', primary: 'quads', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Leg Extension', primary: 'quads', equipment: ['gym'], compound: false },
  { name: 'Pistol Squat', primary: 'quads', equipment: ['bodyweight'], compound: true },
  { name: 'Wall Sit', primary: 'quads', equipment: ['bodyweight'], compound: false },

  // Hamstrings
  { name: 'Romanian Deadlift', primary: 'hamstrings', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Stiff-Leg Deadlift', primary: 'hamstrings', equipment: ['gym'], compound: true },
  { name: 'Lying Leg Curl', primary: 'hamstrings', equipment: ['gym'], compound: false },
  { name: 'Seated Leg Curl', primary: 'hamstrings', equipment: ['gym'], compound: false },
  { name: 'Glute-Ham Raise', primary: 'hamstrings', equipment: ['gym'], compound: false },
  { name: 'Single-Leg RDL', primary: 'hamstrings', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Nordic Hamstring Curl', primary: 'hamstrings', equipment: ['bodyweight'], compound: false },

  // Glutes
  { name: 'Hip Thrust', primary: 'glutes', equipment: ['gym', 'dumbbells'], compound: true },
  { name: 'Glute Bridge', primary: 'glutes', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: true },
  { name: 'Cable Pull-Through', primary: 'glutes', equipment: ['gym'], compound: true },
  { name: 'Sumo Deadlift', primary: 'glutes', equipment: ['gym'], compound: true },
  { name: 'Single-Leg Glute Bridge', primary: 'glutes', equipment: ['bodyweight'], compound: true },
  { name: 'Cable Kickback', primary: 'glutes', equipment: ['gym'], compound: false },

  // Calves
  { name: 'Standing Calf Raise', primary: 'calves', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: false },
  { name: 'Seated Calf Raise', primary: 'calves', equipment: ['gym'], compound: false },
  { name: 'Donkey Calf Raise', primary: 'calves', equipment: ['gym'], compound: false },
  { name: 'Single-Leg Calf Raise', primary: 'calves', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: false },

  // Core
  { name: 'Plank', primary: 'core', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: false },
  { name: 'Side Plank', primary: 'core', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: false },
  { name: 'Hanging Leg Raise', primary: 'core', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Cable Crunch', primary: 'core', equipment: ['gym'], compound: false },
  { name: 'Russian Twist', primary: 'core', equipment: ['gym', 'dumbbells', 'bodyweight'], compound: false },
  { name: 'Ab Wheel Rollout', primary: 'core', equipment: ['gym', 'bodyweight'], compound: true },
  { name: 'Hollow Body Hold', primary: 'core', equipment: ['bodyweight'], compound: false },
  { name: 'Mountain Climber', primary: 'core', equipment: ['bodyweight'], compound: true },
  { name: 'Dead Bug', primary: 'core', equipment: ['bodyweight'], compound: false },
  { name: 'V-Up', primary: 'core', equipment: ['bodyweight'], compound: false },
]
