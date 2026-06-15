// src/assets/data/bodyTypes.js

const bodyTypes = [
  {
    id: 'bt_abs',
    name: 'Abs',
    icon: '',
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400',
    description: 'Build strong core and six pack abs',
    difficulty: 'beginner',
    exerciseIds: ['ex_104', 'ex_202', 'ex_203', 'ex_204', 'ex_205'],
  },
  {
    id: 'bt_arm',
    name: 'Arm',
    icon: '',
    image:
      'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=400&q=80',
    description: 'Tone and strengthen your arms',
    difficulty: 'beginner',
    exerciseIds: ['ex_301', 'ex_302', 'ex_303', 'ex_102'],
  },
  {
    id: 'bt_chest',
    name: 'Chest',
    icon: '',
    image: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400',
    description: 'Build a powerful chest',
    difficulty: 'intermediate',
    exerciseIds: ['ex_102', 'ex_401', 'ex_402', 'ex_104'],
  },
  {
    id: 'bt_leg',
    name: 'Leg',
    icon: '',
    image: 'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=400',
    description: 'Strong and toned legs',
    difficulty: 'beginner',
    exerciseIds: ['ex_103', 'ex_501', 'ex_502', 'ex_503'],
  },
  {
    id: 'bt_full',
    name: 'Full Body',
    icon: '',
    image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400',
    description: 'Complete full body workout',
    difficulty: 'intermediate',
    exerciseIds: ['ex_101', 'ex_102', 'ex_103', 'ex_104', 'ex_105'],
  },
];

export default bodyTypes;
