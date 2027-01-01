// Helm AI - the small topic library used in demo mode (no AI provider, no key).
// One entry per topic the demo school's marks use. Plain, general school explanations; no facts
// about any person. Tutor steps guide and end with a question: they never give the final answer.

export interface Topic {
  name: string;
  subject: string;
  /** Words in a question that point to this topic. */
  match: RegExp;
  explain: string;
  tutor: string[];
  quiz: { q: string; a: string }[];
}

export const TOPICS: Topic[] = [
  {
    name: 'Fractions', subject: 'Mathematics', match: /fraction|numerator|denominator/i,
    explain: 'A fraction is a part of a whole. The bottom number (the denominator) says how many equal parts the whole is cut into. The top number (the numerator) says how many of those parts you have. So 3/4 means the whole is cut into 4 equal parts and you have 3 of them.',
    tutor: [
      'Step 1: Look at the bottom numbers. Are they the same? If not, find a number both of them go into.',
      'Step 2: Change each fraction so it has that new bottom number. Whatever you do to the bottom, do to the top too.',
      'Step 3: Now the bottom numbers match, so you only add (or take away) the top numbers. What do you get? Tell me and I will check your thinking.',
    ],
    quiz: [
      { q: 'What is 1/2 + 1/4?', a: '3/4' },
      { q: 'Which is bigger, 2/3 or 3/5?', a: '2/3 (10/15 is bigger than 9/15)' },
      { q: 'Write 6/8 in its simplest form.', a: '3/4' },
    ],
  },
  {
    name: 'Decimals', subject: 'Mathematics', match: /decimal/i,
    explain: 'A decimal is another way to write a part of a whole. The first place after the point is tenths, the next is hundredths. So 0.5 is five tenths, the same as one half.',
    tutor: [
      'Step 1: Line the numbers up so the decimal points sit under each other.',
      'Step 2: Fill any empty places with zeros so both numbers have the same number of places after the point.',
      'Step 3: Add or take away as you would with whole numbers, and keep the point in the same place. What answer do you get?',
    ],
    quiz: [
      { q: 'What is 0.3 + 0.45?', a: '0.75' },
      { q: 'Write 1/4 as a decimal.', a: '0.25' },
      { q: 'Which is larger, 0.6 or 0.58?', a: '0.6' },
    ],
  },
  {
    name: 'Number patterns', subject: 'Mathematics', match: /pattern|sequence/i,
    explain: 'A number pattern is a list of numbers that follows a rule, such as "add 3 each time". Find the rule by looking at how each number changes to the next one.',
    tutor: [
      'Step 1: Write down the difference between each number and the next.',
      'Step 2: Is the difference the same each time? If so, that is the rule. If not, check whether the numbers are being multiplied.',
      'Step 3: Use the rule on the last number. What comes next?',
    ],
    quiz: [
      { q: 'What comes next: 2, 5, 8, 11, ...?', a: '14 (add 3)' },
      { q: 'What comes next: 3, 6, 12, 24, ...?', a: '48 (double)' },
      { q: 'What is the rule for 20, 16, 12, 8?', a: 'Take away 4 each time' },
    ],
  },
  {
    name: 'Word problems', subject: 'Mathematics', match: /word problem/i,
    explain: 'A word problem is a maths question told as a short story. Read it slowly, find the numbers, and work out what the question is really asking before you choose to add, take away, multiply or divide.',
    tutor: [
      'Step 1: Read the problem twice and underline every number.',
      'Step 2: Find the question sentence. Which operation does it need: add, take away, multiply or divide?',
      'Step 3: Write the sum, work it out, and check that your answer makes sense in the story. What sum did you write?',
    ],
    quiz: [
      { q: 'A bus has 30 seats and 18 are taken. How many are free?', a: '12' },
      { q: 'Pens cost $50 each. How much do 4 pens cost?', a: '$200' },
      { q: '24 mangoes are shared by 6 children. How many each?', a: '4' },
    ],
  },
  {
    name: 'Grammar', subject: 'English Language', match: /grammar|verb|noun|adjective|tense|punctuation/i,
    explain: 'Grammar is the set of rules for putting words together so a sentence makes sense. A noun names a person, place or thing, a verb is an action or a state, and an adjective describes a noun.',
    tutor: [
      'Step 1: Find the action word in the sentence. That is the verb.',
      'Step 2: Ask who or what is doing the action. That is the subject.',
      'Step 3: Check the verb matches the subject (one person: "she runs"; more than one: "they run"). Does your sentence match?',
    ],
    quiz: [
      { q: 'Find the verb: "The dog barked loudly."', a: 'barked' },
      { q: 'Find the adjective: "She wore a red hat."', a: 'red' },
      { q: 'Correct it: "They was late."', a: 'They were late.' },
    ],
  },
  {
    name: 'Essay writing', subject: 'English Language', match: /essay|paragraph|composition|letter/i,
    explain: 'A good essay has three parts: an introduction that says what it is about, body paragraphs that each make one point with an example, and a conclusion that sums up.',
    tutor: [
      'Step 1: Write one sentence that says what your essay is about.',
      'Step 2: List three points that support it, one for each paragraph.',
      'Step 3: For each point, add one example. Which point is your strongest? Start with that one.',
    ],
    quiz: [
      { q: 'What are the three parts of an essay?', a: 'Introduction, body, conclusion' },
      { q: 'How many main points should one paragraph make?', a: 'One' },
      { q: 'What does a conclusion do?', a: 'It sums up the main points' },
    ],
  },
  {
    name: 'Poetry', subject: 'English Language', match: /poem|poetry|rhyme|simile|metaphor/i,
    explain: 'A poem uses sound and pictures in words. A simile compares two things using "like" or "as"; a metaphor says one thing is another. Rhyme is when words end with the same sound.',
    tutor: [
      'Step 1: Read the poem aloud once and listen for words that sound alike.',
      'Step 2: Look for comparisons. Do they use "like" or "as"?',
      'Step 3: Say in your own words how the poem makes you feel, and point to the line that does it. Which line did you pick?',
    ],
    quiz: [
      { q: 'Is "as brave as a lion" a simile or a metaphor?', a: 'A simile' },
      { q: 'Find the rhyme: "cat, hat, sun"', a: 'cat and hat' },
      { q: 'Is "the classroom was a zoo" a simile or a metaphor?', a: 'A metaphor' },
    ],
  },
  {
    name: 'Comprehension', subject: 'English Language', match: /comprehension|reading|passage/i,
    explain: 'Comprehension means understanding what you read. Read the passage once for the main idea, then read the question and go back to find the exact sentence that answers it.',
    tutor: [
      'Step 1: Read the passage once without stopping. What is it mostly about?',
      'Step 2: Read the question and underline its key word.',
      'Step 3: Find that key word in the passage and read the sentences around it. What does the passage say?',
    ],
    quiz: [
      { q: 'What should you look for on a first read?', a: 'The main idea' },
      { q: 'Where do you find the answer to a question?', a: 'In the passage, near the key word' },
      { q: 'Should you answer in full sentences?', a: 'Yes' },
    ],
  },
  {
    name: 'Forces', subject: 'Integrated Science', match: /force|push|pull|gravity|friction/i,
    explain: 'A force is a push or a pull. Forces can make things start moving, stop, speed up, slow down or change shape. Gravity pulls things down towards the Earth, and friction slows things down when surfaces rub.',
    tutor: [
      'Step 1: Name the object and the way it is moving.',
      'Step 2: List the pushes and pulls on it. Which way does each one act?',
      'Step 3: Which force is bigger? That tells you which way it will move. What do you think happens?',
    ],
    quiz: [
      { q: 'What force pulls a ball back to the ground?', a: 'Gravity' },
      { q: 'What force slows a bicycle when you brake?', a: 'Friction' },
      { q: 'Is opening a door a push or a pull?', a: 'It can be either, depending on the side' },
    ],
  },
  {
    name: 'Energy', subject: 'Integrated Science', match: /energy|heat|electric/i,
    explain: 'Energy is what makes things happen. It cannot be made or destroyed, only changed from one kind to another. A torch changes stored chemical energy in the battery into light and heat.',
    tutor: [
      'Step 1: Name the kind of energy at the start (for example, stored in food or a battery).',
      'Step 2: Name the kind of energy at the end (light, sound, movement or heat).',
      'Step 3: Draw an arrow from the first to the second. What change did you write?',
    ],
    quiz: [
      { q: 'What energy change happens in a torch?', a: 'Chemical to light (and heat)' },
      { q: 'Can energy be destroyed?', a: 'No, only changed' },
      { q: 'What kind of energy does a moving car have?', a: 'Movement (kinetic) energy' },
    ],
  },
  {
    name: 'Mixtures', subject: 'Integrated Science', match: /mixture|filter|dissolve|solution/i,
    explain: 'A mixture is two or more things put together but not joined chemically, so they can be separated again, for example sand and water. A solution is a mixture where one thing dissolves, like sugar in water.',
    tutor: [
      'Step 1: Name the things in the mixture.',
      'Step 2: Is one of them dissolved, or can you see the pieces?',
      'Step 3: Pick a way to separate them: filtering for pieces, evaporating for something dissolved. Which would you use?',
    ],
    quiz: [
      { q: 'How would you separate sand from water?', a: 'Filter it' },
      { q: 'How would you get salt back from salty water?', a: 'Evaporate the water' },
      { q: 'Is sugar in tea a solution?', a: 'Yes' },
    ],
  },
  {
    name: 'Cells', subject: 'Integrated Science', match: /cell/i,
    explain: 'Cells are the tiny building blocks of living things. Plant cells have a cell wall and chloroplasts (to make food from light); animal cells do not. Both have a nucleus, which controls the cell.',
    tutor: [
      'Step 1: Draw a large box for a plant cell (plant cells are boxy).',
      'Step 2: Add the parts both kinds of cell share: the cell membrane, the nucleus and the cytoplasm.',
      'Step 3: Now add the two parts only plant cells have. Which two are they?',
    ],
    quiz: [
      { q: 'Which part controls the cell?', a: 'The nucleus' },
      { q: 'Name one part only plant cells have.', a: 'Cell wall (or chloroplasts)' },
      { q: 'What do chloroplasts do?', a: 'Make food using light' },
    ],
  },
];

export function topicFor(text: string): Topic | null {
  return TOPICS.find((t) => t.match.test(text)) ?? null;
}

export function topicNamed(name: string | null | undefined): Topic | null {
  if (!name) return null;
  return TOPICS.find((t) => t.name.toLowerCase() === name.toLowerCase()) ?? null;
}
