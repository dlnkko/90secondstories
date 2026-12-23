// Each ad links to /?s=<key> and opens inside the form, on its own first question. Everything after the second question is the same for everyone.
// The questions are wider than the ads, so people can answer about their own family. A button leads to "own", for any other story.
// The copy is in British English because these ads run in the UK.

type Ad = {
  // The first question, and the ad's promise right under it.
  ask: string;
  promise: string;
  placeholder: string;
  // Where a short answer belongs, so nobody is asked for it twice. Without it, the answer is part of the story.
  into?: "person" | "forWhom";
  // The second question. {name} becomes the first person's name.
  then: string;
  thenPlaceholder: string;
  // The people the ad is about, already on the cast screen.
  cast?: { name: string; kind?: "male" | "female" | "animal" }[];
};

export const ADS = {
  // Videos
  parents: {
    ask: "How did your parents meet?",
    promise: "See it as a 90-second animated film.",
    placeholder: "On the last bus home, in the rain",
    then: "And what happened next?",
    thenPlaceholder: "Dad missed his stop on purpose so he could keep talking to her…",
    cast: [{ name: "Mum", kind: "female" }, { name: "Dad", kind: "male" }],
  },
  grandad: {
    ask: "What story do your grandparents always tell?",
    promise: "Turn it into a 90-second animated film, and watch it with them.",
    placeholder: "The night he cycled twelve miles in the snow for a dance",
    then: "How does it end?",
    thenPlaceholder: "The lights were already off when he got there, but she'd waited on the steps…",
  },
  nan: {
    ask: "What do you remember about your grandparents' home?",
    promise: "Go back there for 90 seconds, in an animated film.",
    placeholder: "The radio, the biscuit tin, the smell of cake",
    then: "What did you love doing there?",
    thenPlaceholder: "I stood on a chair to stir the cake mix, and Nan let me lick the spoon…",
  },
  pet: {
    ask: "What's your pet's name?",
    promise: "See your story together as a 90-second animated film.",
    placeholder: "Biscuit",
    into: "person",
    then: "What's your favourite story about {name}?",
    thenPlaceholder: "The day we met it was pouring with rain, so I carried him home inside my coat…",
    cast: [{ name: "", kind: "animal" }],
  },
  born: {
    ask: "What's your child's name?",
    promise: "Show them a day you'll never forget, as a 90-second animated film.",
    placeholder: "Elsie",
    into: "person",
    then: "Which day with {name} will you never forget?",
    thenPlaceholder: "The day we brought her home, her dad drove at ten miles an hour the whole way…",
  },
  mum: {
    ask: "What was your mum or dad like when they were young?",
    promise: "Give them a 90-second animated film of themselves back then.",
    placeholder: "Always laughing, always late for the train",
    then: "What's their favourite story from back then?",
    thenPlaceholder: "Mum and her best friend missed the last train and stayed up all night on the pier…",
  },
  // Images
  hospital: {
    ask: "What happened the day the baby was born?",
    promise: "See that day as a 90-second animated film.",
    placeholder: "Dad set off without Mum, and had to turn back for her",
    then: "Who was there, and how did they react?",
    thenPlaceholder: "Dad cried more than the baby did, and the midwife made him sit down…",
  },
  gift: {
    ask: "Who is the film for?",
    promise: "Make them the lead in their own 90-second animated film.",
    placeholder: "My mum, for her 60th birthday",
    into: "forWhom",
    then: "What's a story they love telling?",
    thenPlaceholder: "The time she drove to the wrong wedding and stayed for the cake…",
  },
  photo: {
    ask: "Who should we draw first?",
    promise: "Add their photo and see them as an animated character, free.",
    placeholder: "Tom",
    into: "person",
    then: "What's your favourite story about {name}?",
    thenPlaceholder: "He brought a stray cat home and told everyone it had followed him…",
  },
  remember: {
    ask: "Who deserves one more scene?",
    promise: "Put them in a 90-second animated film.",
    placeholder: "Grandad Joe",
    into: "person",
    then: "What story do you always tell about {name}?",
    thenPlaceholder: "The summer he taught the whole street to dance…",
  },
  // Not an ad: where "Tell a different story" leads.
  own: {
    ask: "What story do you want to tell?",
    promise: "Any memory, any people. We'll make it a 90-second animated film.",
    placeholder: "The holiday where everything went wrong",
    then: "What happened?",
    thenPlaceholder: "The caravan rolled down the hill, and we all ran after it in our pyjamas…",
  },
} satisfies Record<string, Ad>;

export type AdKey = keyof typeof ADS;

export function findAd(key: unknown): AdKey | undefined {
  return typeof key === "string" && Object.hasOwn(ADS, key) ? (key as AdKey) : undefined;
}

export function getAd(key?: AdKey): Ad | undefined {
  return key && ADS[key];
}
