import { createId } from '@/lib/id'
import { PLUGINS } from '@/tests/registry'
import { DEFAULT_MARGINS } from './paper'
import type { Exam, Item, Test, TestType } from './types'

function sample(type: TestType, items: Item[], pointsPerItem = 1): Test {
  return { id: createId(), type, directions: PLUGINS[type].defaultDirections, pointsPerItem, items }
}

export function sampleExam(): Exam {
  return {
    version: 1,
    header: {
      school: 'San Isidro Elementary School',
      title: 'First Quarterly Examination',
      subject: 'Science 6',
      term: 'S.Y. 2026–2027',
    },
    settings: { paper: 'short', margins: { ...DEFAULT_MARGINS }, continuousNumbering: false },
    tests: [
      sample('mc', [
        { kind: 'mc', q: 'Which part of the plant makes food through photosynthesis?', choices: ['Roots', 'Stem', 'Leaves', 'Flowers'], answer: 2 },
        { kind: 'mc', q: 'What do you call a mixture whose parts can no longer be distinguished?', choices: ['Heterogeneous mixture', 'Homogeneous mixture', 'Suspension', 'Colloid'], answer: 1 },
        { kind: 'mc', q: 'Which organ pumps blood throughout the body?', choices: ['Lungs', 'Brain', 'Heart', 'Kidneys'], answer: 2 },
      ]),
      sample('tf', [
        { kind: 'tf', q: 'The Sun is a star.', answer: 'TRUE' },
        { kind: 'tf', q: 'Plants take in oxygen to make their food.', answer: 'FALSE' },
        { kind: 'tf', q: 'Water boils at 100 °C at sea level.', answer: 'TRUE' },
      ]),
      sample('mtf', [
        { kind: 'mtf', q: 'The human heart has four chambers.', underlined: 'four', answer: 'TRUE' },
        { kind: 'mtf', q: 'Arteries carry blood back to the heart.', underlined: 'Arteries', answer: 'Veins' },
        { kind: 'mtf', q: 'The smallest unit of life is the organ.', underlined: 'organ', answer: 'cell' },
      ]),
      sample('idbox', [
        { kind: 'id', q: 'The process by which liquid water changes into vapor.', answer: 'Evaporation' },
        { kind: 'id', q: 'The force that pulls objects toward the center of the Earth.', answer: 'Gravity' },
        { kind: 'id', q: 'The layer of gases surrounding the Earth.', answer: 'Atmosphere' },
        { kind: 'id', q: 'Animals that eat only plants.', answer: 'Herbivores' },
      ]),
      sample('match', [
        { kind: 'match', q: 'Lungs', match: 'Exchange of gases' },
        { kind: 'match', q: 'Stomach', match: 'Breaks down food' },
        { kind: 'match', q: 'Kidneys', match: 'Filter wastes from the blood' },
        { kind: 'match', q: 'Brain', match: 'Controls body activities' },
      ]),
      sample('enum', [
        { kind: 'enum', q: 'Give the three states of matter.', count: 3, answers: ['Solid', 'Liquid', 'Gas'] },
      ]),
      sample('essay', [
        { kind: 'essay', q: 'Why is it important to protect our forests? Give at least two reasons.' },
      ], 5),
    ],
  }
}
