const mongoose = require("mongoose");
require("dotenv").config();

const {
  DailyRiddle,
  MysteryDay,
} = require("../models/PlayZoneContent");

// =====================================================
// PUZZLE FACTORY
// =====================================================

const daily = (
  title,
  category,
  difficulty,
  prompt,
  answer,
  hints,
  explanation,
  points = 40
) => ({
  title,
  category,
  difficulty,
  prompt,
  acceptedAnswers: Array.isArray(answer) ? answer : [answer],
  hints,
  explanation,
  points,
});

const sunday = (
  title,
  category,
  prompt,
  answer,
  hints,
  explanation,
  rewardPoints = 300
) => ({
  title,
  category,
  difficulty: "Master Mystery",
  prompt,
  acceptedAnswers: Array.isArray(answer) ? answer : [answer],
  hints,
  explanation,
  points: 200,
  rewardPoints,
  instructions:
    "Study every clue carefully. Submit your final answer before the event expires.",
});

// =====================================================
// DAILY MYSTERIES — PART 1
// Existing puzzles + new puzzles
// =====================================================

const dailyPuzzles = [

  // 1. EXISTING PUZZLE — CORRECTED
  daily(
    "The Locked Office",
    "Detective Case",
    "Hard",
    `A company director is found unconscious in his locked office.

    Three people are questioned.

    The secretary says she was typing in reception.
    The guard says he was checking the main entrance.
    The accountant says he was printing documents.

    The detective discovers that the office printer has no paper.

    Who is lying?`,
    ["accountant", "the accountant"],
    [
      "Look for a statement that conflicts with physical evidence.",
      "Can the printer work without paper?"
    ],
    "The accountant claims to have printed documents, but the printer has no paper.",
    40
  ),

  // 2. EXISTING PUZZLE — ANSWER MADE UNAMBIGUOUS
  daily(
    "The Three Switches",
    "Logical Deduction",
    "Expert",
    `You are outside a closed room containing one traditional incandescent bulb.

    Three switches are outside. Exactly one controls the bulb.

    You may operate the switches freely, but you can enter the room only once.

    What property of the bulb, other than whether it is glowing, helps identify the correct switch?`,
    ["heat", "temperature", "warmth"],
    [
      "The bulb can reveal information even after it is switched off.",
      "Think about what happens to an incandescent bulb after it glows."
    ],
    "The bulb retains heat after being switched off. This allows you to distinguish the first switch from the third switch after entering the room.",
    50
  ),

  // 3. EXISTING PUZZLE
  daily(
    "The Missing Diamond",
    "Detective Case",
    "Hard",
    `A diamond disappears from a display case.

    Four suspects make statements:

    A: B took the diamond.
    B: D took the diamond.
    C: I did not take it.
    D: B is lying.

    Exactly one statement is true.

    Who took the diamond?`,
    ["c", "suspect c", "c took the diamond"],
    [
      "Assume each suspect is the thief and test the statements.",
      "Only one statement can be true."
    ],
    "If C took the diamond, A, B and C are lying, while D is telling the truth. Therefore exactly one statement is true.",
    45
  ),

  // 4. EXISTING PUZZLE — QUESTION REFRAMED
  daily(
    "The River Crossing",
    "Logical Deduction",
    "Expert",
    `A person must transport a wolf, a goat and a basket of cabbage across a river.

    The boat carries the person and only one item.

    The wolf cannot be left alone with the goat.
    The goat cannot be left alone with the cabbage.

    Which item must the person take across first?`,
    ["goat", "the goat"],
    [
      "One item creates both dangerous combinations.",
      "Think about which item must never be left with either of the others."
    ],
    "The goat must be transported first. It is the item that cannot safely be left with either the wolf or the cabbage.",
    40
  ),

  // 5
  daily(
    "The Silent Witness",
    "Detective Case",
    "Hard",
    `A museum painting disappears.

    The guard says he heard glass breaking.
    The cleaner says she heard nothing.
    The curator says the alarm never activated.

    The detective finds that every window is intact and the display case is made of unbreakable glass.

    What detail makes the guard's story suspicious?`,
    ["glass", "no glass broke", "the glass could not break"],
    [
      "Look at the material of the display case.",
      "Compare the sound the guard claims to have heard with the evidence."
    ],
    "The display case is made of unbreakable glass and all windows are intact. The claimed sound of breaking glass has no supporting evidence.",
    45
  ),

  // 6
  daily(
    "The Broken Clock",
    "Observation",
    "Tricky",
    `A clock loses exactly 10 minutes every hour.

    It is set correctly at 12 noon.

    What time will it display when the real time is 6 PM?`,
    ["5 pm", "5:00 pm", "17:00", "five pm"],
    [
      "It loses 10 minutes in each of six hours.",
      "Calculate the total lost time."
    ],
    "It loses 60 minutes over six hours. Therefore it displays 5 PM.",
    35
  ),

  // 7
 daily(
  "The Two Doors",
  "Logical Deduction",
  "Hard",
  `You stand before two doors.

  One leads to freedom.
  The other leads to a trap.

  Two guards stand nearby. One always tells the truth and one always lies.

  You may ask one guard one question.

  What exact question should you ask to identify the safe door?`,
  [
    "which door would the other guard say leads to freedom",
    "which door would the other guard say is safe",
    "which door would the other guard point to",
    "if i asked the other guard which door leads to freedom what would they say",
    "ask either guard which door the other guard would choose",
    "what would the other guard say if i asked which door leads to freedom"
  ],
  [
    "Your question must work whether you ask the liar or the truthful guard.",
    "Make the guard report the other guard's answer."
  ],
  `Ask either guard: "Which door would the other guard say leads to freedom?"

  Both guards will indicate the door leading to the trap.

  Therefore, choose the opposite door to reach freedom.`,
  50
),

  // 8
  daily(
    "The Missing Hour",
    "Mathematical Mystery",
    "Tricky",
    `A train leaves a station at 9 AM.

    It travels for 2 hours, stops for 30 minutes, and travels for another 90 minutes.

    At what time does it arrive?`,
    ["1 pm", "13:00", "1:00 pm"],
    [
      "Add the travel times and the stop.",
      "The stop is part of the total journey."
    ],
    "Two hours + 30 minutes + 90 minutes equals four hours. Arrival time is 1 PM.",
    30
  ),

  // 9
 daily(
  "The Number Lock",
  "Code Breaking",
  "Hard",
  `A three-digit code has these properties:

  The first digit is twice the last digit.
  The middle digit is 2 more than the last digit.
  The sum of all three digits is 14.
  
  What is the code?`,
  ["653"],
  [
    "Let the last digit be x.",
    "The digits are 2x, x + 2, and x."
  ],
  "Let the last digit be x. Then 2x + (x + 2) + x = 14. So 4x = 12, x = 3. The digits are 6, 5 and 3. The code is 653.",
  40
),

  // 10
  daily(
    "The Empty Elevator",
    "Psychological Puzzle",
    "Hard",
    `A man lives on the 20th floor.

    Every morning he takes the elevator down to the ground floor.

    When he returns, he takes the elevator only to the 12th floor and walks the remaining stairs.

    But on rainy days, he travels directly to the 20th floor.

    Why?`,
    [
      "he is short and uses an umbrella to reach the button",
      "short and umbrella",
      "he cannot reach the 20th floor button but uses an umbrella"
    ],
    [
      "The elevator is not broken.",
      "Something about rainy days changes what he can reach."
    ],
    "The man is short and cannot reach the 20th-floor button. On rainy days, he uses his umbrella to press it.",
    45
  ),

  
  {
    title: "The Birthday Mystery",
    prompt: "A person says, 'The day before yesterday I was 20, and next year I will be 23.' Their birthday is not on February 29. How is this possible?",
    category: "Logical Deduction",
    difficulty: "Hard",
    acceptedAnswers: ["today is january 1", "january 1"],
    hints: ["Think about the date today.", "Their birthday was yesterday."],
    explanation: "Today is January 1. Their birthday was December 31. The day before yesterday they were 20, yesterday they turned 21, this year they will turn 22, and next year they will turn 23.",
    points: 180
  },
  {
    title: "The One-Way Footprints",
    prompt: "A man walks through fresh snow to a cabin. His footprints lead to the cabin, but there are no footprints leading away. The cabin is empty, and nobody else entered. How did he leave?",
    category: "Observation",
    difficulty: "Tricky",
    acceptedAnswers: ["he walked backwards", "backwards", "he stepped in his own footprints"],
    hints: ["The footprints do not necessarily show the direction he faced.", "Could he have used the same footprints?"],
    explanation: "He walked backwards in his own footprints while leaving, covering the outgoing tracks with the existing ones.",
    points: 150
  },
  {
  title: "The Waterless Fish",
  prompt: `A fish is found lying on the floor beside a large puddle of water.

The aquarium is completely intact. There are no cracks, no broken glass, and no leaking pipes.

The room's window is open, and a strong gust of wind has just passed through.

How could the fish have ended up on the floor?`,
  category: "Hidden Clues",
  difficulty: "Tricky",
  acceptedAnswers: [
    "a fish jumped out of the aquarium",
    "the fish jumped out",
    "it jumped out of the tank",
    "the wind startled the fish and it jumped out"
  ],
  hints: [
    "The aquarium itself is not damaged.",
    "Think about what a living fish can do."
  ],
  explanation: `The fish jumped out of the aquarium, possibly startled by the sudden gust of wind. The water on the floor came from splashing or overflowing water. The aquarium remained intact.`,
  points: 150
},
  {
    title: "The Missing Number",
    prompt: "Find the missing number: 2, 6, 12, 20, 30, ?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["42"],
    hints: ["Look at the differences between consecutive numbers.", "The differences increase by 2 each time."],
    explanation: "The differences are 4, 6, 8, 10, so the next difference is 12. Therefore, 30 + 12 = 42.",
    points: 150
  },
  {
    title: "The Impossible Photograph",
    prompt: "A woman takes a photograph of her husband. She then puts him underwater, but he does not get wet. How is this possible?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["he is in the photograph", "he is a photograph", "his picture is underwater"],
    hints: ["She did not put the actual person underwater.", "Think about what she took."],
    explanation: "She placed the photograph of her husband underwater, not her actual husband.",
    points: 150
  },
  {
    title: "The Three Boxes",
    prompt: "There are three boxes labelled APPLES, ORANGES, and MIXED. Every label is wrong. You may pick only one fruit from one box. Which box should you pick from first to correctly identify all three boxes?",
    category: "Logical Deduction",
    difficulty: "Hard",
    acceptedAnswers: ["mixed", "the mixed box", "box labelled mixed"],
    hints: ["All three labels are incorrect.", "Start with the box labelled MIXED."],
    explanation: "Pick from the box labelled MIXED. Since its label is wrong, it contains only apples or only oranges. That identifies it, and the other two boxes can then be determined because all labels are wrong.",
    points: 180
  },
  {
    title: "The Clock Mystery",
    prompt: "A clock takes 5 seconds to strike 6 times. How many seconds will it take to strike 12 times, assuming equal intervals between strikes?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["11 seconds", "11"],
    hints: ["Count the gaps between strikes, not the strikes themselves.", "Six strikes create five gaps."],
    explanation: "Six strikes have five intervals. Each interval takes 1 second. Twelve strikes have eleven intervals, so the answer is 11 seconds.",
    points: 150
  },
  {
    title: "The Secret Code",
    prompt: "A secret code follows this rule: CAT = 24, DOG = 26, and BAT = 23. What is the code for HEN? Use the sum of each letter's position in the alphabet.",
    category: "Code Breaking",
    difficulty: "Tricky",
    acceptedAnswers: ["27"],
    hints: ["A = 1, B = 2, C = 3, and so on.", "Add the three letter positions."],
    explanation: "H = 8, E = 5, N = 14. Their sum is 8 + 5 + 14 = 27.",
    points: 150
  },
  {
    title: "The Elevator Secret",
    prompt: "A person lives on the 20th floor. Every morning they take the elevator down to the ground floor. When returning, they take the elevator only to the 10th floor and walk the rest, except on rainy days when they go directly to the 20th floor. Why?",
    category: "Psychological Puzzle",
    difficulty: "Tricky",
    acceptedAnswers: ["they are short", "the person is short", "they cannot reach the 20th floor button"],
    hints: ["The elevator is working normally.", "Something changes on rainy days."],
    explanation: "The person is short and cannot reach the 20th-floor button. On rainy days, they use an umbrella to press it.",
    points: 150
  },
  
    {
  title: "The Three Suspects",
  prompt: "A wallet disappeared. Three suspects make statements. A says, 'I did not take it.' B says, 'A took it.' C says, 'B is lying.' Exactly one statement is true. Who took the wallet?",
  category: "Detective Case",
  difficulty: "Hard",
  acceptedAnswers: ["a", "alex", "suspect a"],
  hints: [
    "Test each suspect as the thief.",
    "Only one statement must be true."
  ],
  explanation: "If A took the wallet, A's statement is false, B's statement is true, and C's statement is false. Exactly one statement is true. Therefore, A took the wallet.",
  points: 150
},
  {
    title: "The Number Triangle",
    prompt: "A triangle has numbers 2, 3, and 4 at its corners. The number in the centre is 24. Another triangle has corner numbers 3, 4, and 5. If the same rule is used, what number belongs in its centre?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["60"],
    hints: ["Look at the relationship between all three corner numbers.", "Try multiplying them."],
    explanation: "The centre is the product of the three corner numbers. 3 × 4 × 5 = 60.",
    points: 150
  },
  {
    title: "The Dark Room",
    prompt: "You enter a dark room carrying one match. Inside are a candle, an oil lamp, and a fireplace. What do you light first?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["the match", "match"],
    hints: ["You cannot light anything without a flame.", "What are you carrying?"],
    explanation: "You must light the match first.",
    points: 150
  },
  {
    title: "The Two Fathers",
    prompt: "Two fathers and two sons go fishing. They catch three fish, and each person gets exactly one fish. How is this possible?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["there are three people", "grandfather father and son", "grandfather father son"],
    hints: ["There are not four separate people.", "One person can be both a father and a son."],
    explanation: "There are three people: a grandfather, his son, and his grandson. The middle person is both a father and a son.",
    points: 150
  },
  {
  title: "The Locked Safe",
  prompt: "A safe has a three-digit code. The digits add up to 14. The first digit is twice the last digit, and the middle digit is 2 more than the last digit. What is the code?",
  category: "Mathematical Mystery",
  difficulty: "Hard",
  acceptedAnswers: ["653"],
  hints: [
    "Let the last digit be x.",
    "The digits are 2x, x + 2, and x."
  ],
  explanation: "2x + (x + 2) + x = 14. Therefore, 4x = 12 and x = 3. The digits are 6, 5 and 3. The code is 653.",
  points: 150
},
  {
    title: "The Silent Alarm",
    prompt: "A security alarm is activated when someone opens a door. A thief enters a room, takes a valuable item, and leaves. The alarm never sounds. The door was not broken, and the alarm was working. How could this happen?",
    category: "Hidden Clues",
    difficulty: "Hard",
    acceptedAnswers: ["the door was already open", "the door was open"],
    hints: ["The alarm activates when a door is opened.", "Did the thief need to open it?"],
    explanation: "The door was already open when the thief entered, so opening it did not trigger the alarm.",
    points: 180
  },
  {
    title: "The Family Photograph",
    prompt: "A man looks at a photograph and says, 'I have no brothers or sisters, but that person's father is my father's son.' Who is in the photograph?",
    category: "Logical Deduction",
    difficulty: "Hard",
    acceptedAnswers: ["his son", "the man's son", "his child"],
    hints: ["The man has no siblings.", "Who is his father's son?"],
    explanation: "Since the man has no siblings, his father's son is the man himself. Therefore, the person in the photograph is his son.",
    points: 180
  },
  {
    title: "The Missing Coin",
    prompt: "You have 8 identical-looking coins. One coin is heavier than the others. Using a balance scale only twice, how can you find the heavier coin?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["weigh three against three then compare", "divide into groups of three three and two"],
    hints: ["First compare two groups of three.", "If they balance, the heavier coin is among the remaining two."],
    explanation: "Weigh three coins against three. If one side is heavier, weigh two coins from that group against each other; if they balance, the third is heavier. If the first weighing balances, weigh the remaining two against each other.",
    points: 200
  },
  {
    title: "The Strange Sequence",
    prompt: "Find the next number: 1, 1, 2, 3, 5, 8, 13, ?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["21"],
    hints: ["Each number depends on the two numbers before it.", "Add the previous two numbers."],
    explanation: "This is the Fibonacci sequence. 8 + 13 = 21.",
    points: 150
  },
  {
    title: "The Last Survivor",
    prompt: "A plane crashes exactly on the border between two countries. The rescue team finds survivors. In which country should the survivors be buried?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["nowhere", "they should not be buried", "survivors are not buried"],
    hints: ["Pay attention to the word survivors.", "What happens to people who survive?"],
    explanation: "Survivors are alive, so they should not be buried.",
    points: 150
  },
    {
    title: "The Poisoned Tea",
    prompt: "Five people drink tea from the same pot. Four become ill, but one remains perfectly healthy. The tea was poisoned. The healthy person drank the same tea as everyone else. Why?",
    category: "Detective Case",
    difficulty: "Hard",
    acceptedAnswers: ["the poison was in the ice", "ice cubes", "the poison was in the ice cubes"],
    hints: ["Everyone drank the tea, but did everyone consume the same thing inside it?", "Think about something that melts."],
    explanation: "The poison was inside the ice cubes. The healthy person drank the tea before the poisoned ice melted.",
    points: 180
  },
  {
    title: "The Missing Page",
    prompt: "A book has pages numbered from 1 to 100. One page is missing. The sum of all remaining page numbers is 5048. Which page is missing?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["2"],
    hints: ["Find the sum of numbers from 1 to 100.", "Subtract the given total."],
    explanation: "The sum from 1 to 100 is 5050. 5050 − 5048 = 2.",
    points: 180
  },
  {
    title: "The Three Hats",
    prompt: "Three people stand in a line, all facing forward. The person at the back can see the two people ahead. The middle person can see the person in front. The front person sees nobody. They are given hats chosen from three black hats and two white hats. The back person says, 'I don't know my hat colour.' The middle person also says, 'I don't know.' The front person then says, 'I know my hat colour.' What colour is the front person's hat?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["black"],
    hints: ["If the two people ahead had white hats, the person at the back would know something.", "Use the first two people's uncertainty."],
    explanation: "The back person not knowing means the two hats ahead are not both white. The middle person's uncertainty then rules out the front person wearing white, so the front person's hat is black.",
    points: 200
  },
  {
    title: "The Broken Calendar",
    prompt: "A calendar shows that the 1st day of a month is Monday. The month has exactly 31 days. What day of the week is the 31st?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["wednesday"],
    hints: ["The 31st is 30 days after the 1st.", "Divide 30 by 7 and find the remainder."],
    explanation: "Thirty days after Monday is Wednesday because 30 leaves a remainder of 2 when divided by 7.",
    points: 150
  },
  {
    title: "The Invisible Thief",
    prompt: "A museum's security camera records a valuable statue disappearing. The room has only one door, and nobody is seen entering or leaving. The statue was not moved through a wall or window. What is the simplest explanation?",
    category: "Detective Case",
    difficulty: "Tricky",
    acceptedAnswers: ["the statue was taken before recording", "it disappeared before the recording began", "the recording was edited"],
    hints: ["The camera only records what happens during its recording period.", "Could the statue have been gone before the recording?"],
    explanation: "The statue could have been removed before the recording began. The camera footage alone does not prove when it disappeared.",
    points: 150
  },
  {
    title: "The Number of Handshakes",
    prompt: "At a meeting, 6 people each shake hands with every other person exactly once. How many handshakes happen in total?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["15"],
    hints: ["Each pair shakes hands once.", "Use n × (n − 1) ÷ 2."],
    explanation: "6 × 5 ÷ 2 = 15 handshakes.",
    points: 150
  },
  {
    title: "The Two Ropes",
    prompt: "You have two ropes. Each rope takes exactly 60 minutes to burn completely, but they burn unevenly. How can you measure exactly 45 minutes?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["light one rope at both ends and the other at one end", "burn one rope from both ends and the second from one end"],
    hints: ["A rope burning from both ends finishes in 30 minutes.", "Use the remaining rope after the first one finishes."],
    explanation: "Light rope A at both ends and rope B at one end. Rope A finishes in 30 minutes. At that moment, light the other end of rope B. Its remaining burn time becomes 15 minutes. Total: 45 minutes.",
    points: 200
  },
  {
    title: "The Odd One Out",
    prompt: "Which number does not belong in this group: 16, 25, 36, 49, 63, 81?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["63"],
    hints: ["Look at the numbers as perfect squares.", "Which number is not a square of an integer?"],
    explanation: "16, 25, 36, 49, and 81 are perfect squares. 63 is not.",
    points: 150
  },
  {
    title: "The Empty Room",
    prompt: "A person is found dead in an empty room. There is a puddle of water beside them and no other objects. The room has no windows, and the door was locked. What could the person have been standing on?",
    category: "Hidden Clues",
    difficulty: "Tricky",
    acceptedAnswers: ["a block of ice", "ice"],
    hints: ["The object may have disappeared.", "What melts and leaves water?"],
    explanation: "They could have stood on a block of ice that melted, leaving a puddle.",
    points: 150
  },
  {
    title: "The Clock at Midnight",
    prompt: "A clock takes 6 seconds to strike 7 times. How long will it take to strike 13 times at the same speed?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["12 seconds", "12"],
    hints: ["Seven strikes create six intervals.", "Thirteen strikes create how many intervals?"],
    explanation: "Seven strikes have six intervals, so each interval is one second. Thirteen strikes have twelve intervals, taking 12 seconds.",
    points: 150
  },
  {
    title: "The Secret Meeting",
    prompt: "Four people need to cross a bridge at night. They have one torch. Their crossing times are 1, 2, 7, and 10 minutes. Only two can cross at once, and the torch must always be carried. What is the minimum total time for everyone to cross?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["17 minutes", "17"],
    hints: ["The two fastest people should help return the torch.", "Send the two slowest together."],
    explanation: "The 1- and 2-minute people cross (2). The 1-minute person returns (1). The 7- and 10-minute people cross (10). The 2-minute person returns (2). Finally, the 1- and 2-minute people cross (2). Total = 17 minutes.",
    points: 200
  },
  {
    title: "The Hidden Word",
    prompt: "What word becomes shorter when you add two letters to it?",
    category: "Code Breaking",
    difficulty: "Tricky",
    acceptedAnswers: ["short"],
    hints: ["Think about the meaning of the word.", "Add two letters to the word itself."],
    explanation: "Adding 'er' to 'short' makes 'shorter'.",
    points: 150
  },
  {
    title: "The Missing Match",
    prompt: "You have 10 candles. You blow out 3 candles. The remaining candles burn completely away. How many candles are left?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["3", "three"],
    hints: ["Which candles remain after the others burn away?", "The blown-out candles do not burn away."],
    explanation: "Only the 3 candles that were blown out remain. The other 7 burn completely away.",
    points: 150
  },
  {
    title: "The River Mystery",
    prompt: "A man needs to cross a river. He has no boat, bridge, or swimming equipment. The river is frozen solid. How does he cross?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["he walks across the ice", "walks on the ice", "over the ice"],
    hints: ["The river's surface is not liquid.", "What happens to water when it freezes?"],
    explanation: "He walks across the frozen river on the ice.",
    points: 150
  },
  {
    title: "The Four Cards",
    prompt: "Four cards show A, D, 4, and 7. Each card has a letter on one side and a number on the other. You must test the rule: 'If a card has a vowel on one side, it has an even number on the other.' Which cards must you turn over to test the rule?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["a and 7", "a, 7", "a and seven"],
    hints: ["A vowel must have an even number.", "An odd number behind a vowel would break the rule."],
    explanation: "Turn over A to check for an even number, and 7 to ensure it does not have a vowel on the other side. D and 4 cannot disprove the rule.",
    points: 200
  },
  {
    title: "The Three Switches Revisited",
    prompt: "Three switches outside a closed room control one traditional light bulb inside. You may enter the room only once. You can operate the switches before entering. What physical property, besides whether the bulb is glowing, can help identify the correct switch?",
    category: "Observation",
    difficulty: "Hard",
    acceptedAnswers: ["heat", "temperature", "warmth"],
    hints: ["A bulb can retain something after it is switched off.", "Carefully check the bulb after entering."],
    explanation: "Turn on the first switch for several minutes, then turn it off. Turn on the second switch and enter. If the bulb is glowing, the second switch controls it. If it is off but warm, the first switch controls it. If it is off and cool, the third switch controls it.",
    points: 180
  },
  {
    title: "The Honest Guard",
    prompt: "Two guards stand before two doors. One door leads to safety and the other to danger. One guard always tells the truth and the other always lies. You may ask one guard one question. What question guarantees that you identify the safe door?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["which door would the other guard say leads to safety", "which door would the other guard point to"],
    hints: ["Ask about what the other guard would say.", "Then choose the opposite door."],
    explanation: "Ask either guard which door the other guard would identify as safe. Both guards will indicate the dangerous door, so choose the opposite one.",
    points: 200
  },
  {
    title: "The Unusual Age",
    prompt: "A father is 4 times as old as his son. In 20 years, he will be twice as old as his son. How old is the son now?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["10", "10 years"],
    hints: ["Let the son's age be x.", "The father's age is 4x."],
    explanation: "4x + 20 = 2(x + 20). So 4x + 20 = 2x + 40, which gives x = 10.",
    points: 180
  },
  {
    title: "The Missing Letter",
    prompt: "Find the next letter in this sequence: O, T, T, F, F, S, S, ?",
    category: "Code Breaking",
    difficulty: "Tricky",
    acceptedAnswers: ["e"],
    hints: ["These letters represent something familiar.", "Think about counting."],
    explanation: "The letters are the first letters of One, Two, Three, Four, Five, Six, Seven. The next is E for Eight.",
    points: 150
  },
  {
    title: "The Final Suspect",
    prompt: "A valuable ring disappears. Anna says, 'Ben took it.' Ben says, 'Chris took it.' Chris says, 'Ben is lying.' Exactly one person is telling the truth. Who took the ring?",
    category: "Detective Case",
    difficulty: "Hard",
    acceptedAnswers: ["anna"],
    hints: ["Test each statement against the condition that exactly one is true.", "Compare Ben's and Chris's statements."],
    explanation: "If Anna took the ring, Anna's statement is false, Ben's statement is false, and Chris's statement is true. Exactly one statement is true, so Anna took it.",
    points: 180
  },
    {
    title: "The Prisoner's Choice",
    prompt: "A prisoner is told: 'If you tell a lie, you will be hanged. If you tell the truth, you will be shot.' What can the prisoner say to make the punishment impossible to carry out under these rules?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["i will be hanged", "you will hang me"],
    hints: ["His statement must create a contradiction.", "What happens if they hang him?"],
    explanation: "If he says, 'I will be hanged,' hanging him would make his statement true, so the rule says he must be shot. Shooting him would make his statement false, so the rule says he must be hanged. The rules contradict themselves.",
    points: 200
  },
  {
    title: "The Water Jug Challenge",
    prompt: "You have a 5-litre jug and a 3-litre jug, with unlimited water. Neither jug has measurement marks. How can you measure exactly 4 litres?",
    category: "Logical Deduction",
    difficulty: "Hard",
    acceptedAnswers: ["fill 5 pour into 3 empty 3 pour remaining 2 then fill 5 and top up 3", "leave 2 litres in the 5 litre jug then add 2 litres after transferring"],
    hints: ["Fill the 5-litre jug first.", "Use the 3-litre jug to leave exactly 2 litres in the larger jug."],
    explanation: "Fill the 5-litre jug and pour into the 3-litre jug, leaving 2 litres in the 5-litre jug. Empty the 3-litre jug, transfer the 2 litres into it, then fill the 5-litre jug again. Pour from it into the 3-litre jug until full; exactly 4 litres remain in the 5-litre jug.",
    points: 180
  },
  {
    title: "The Number Pattern",
    prompt: "Find the missing number: 3, 9, 27, 81, ?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["243"],
    hints: ["Each number is multiplied by the same value.", "Multiply by 3."],
    explanation: "Each number is multiplied by 3. 81 × 3 = 243.",
    points: 150
  },
  {
    title: "The Night Watchman",
    prompt: "A night watchman tells his manager, 'I dreamed that tomorrow's flight will crash. Please cancel it.' The manager cancels the flight and later thanks him. Why does the manager fire the watchman?",
    category: "Psychological Puzzle",
    difficulty: "Tricky",
    acceptedAnswers: ["he was sleeping on duty", "he was asleep", "he was sleeping"],
    hints: ["Focus on what the watchman admitted doing.", "What is a night watchman's job?"],
    explanation: "The watchman admitted that he was sleeping while on duty.",
    points: 150
  },
  {
    title: "The Three Digit Mystery",
    prompt: "A three-digit number has digits that add up to 9. The hundreds digit is twice the units digit. The tens digit is one more than the units digit. What is the number?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["432"],
    hints: ["Let the units digit be x.", "The digits are 2x, x + 1, and x."],
    explanation: "The digits add up to 2x + (x + 1) + x = 9. Thus 4x = 8, so x = 2. The digits are 4, 3, and 2, making 432.",
    points: 180
  },
  {
    title: "The Two Trains",
    prompt: "Two trains are 100 kilometres apart and travel toward each other. One travels at 40 km/h and the other at 60 km/h. A bird flies between them at 80 km/h until they meet. How far does the bird travel?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["80 kilometres", "80 km", "80"],
    hints: ["First calculate how long the trains take to meet.", "Their combined speed is 100 km/h."],
    explanation: "The trains meet after 100 ÷ (40 + 60) = 1 hour. The bird flies for one hour at 80 km/h, covering 80 kilometres.",
    points: 180
  },
  {
    title: "The Hidden Room",
    prompt: "A room has four walls, a ceiling, and a floor. Every wall faces south. A bear walks past the room. What colour is the bear?",
    category: "Observation",
    difficulty: "Tricky",
    acceptedAnswers: ["white"],
    hints: ["Think about where all directions can face south.", "Consider a location near the North Pole."],
    explanation: "The room is at the North Pole. A bear there would be a polar bear, which is white.",
    points: 150
  },
  {
    title: "The Missing Dollar",
    prompt: "Three friends pay ₹300 for a room, ₹100 each. The manager later realises the room costs ₹250 and gives ₹50 to the bellboy to return. The bellboy keeps ₹20 and gives ₹10 to each friend. Each friend has paid ₹90, totalling ₹270. The bellboy has ₹20. That makes ₹290. Where is the remaining ₹10?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["there is no missing money", "no money is missing", "the calculation is wrong"],
    hints: ["The ₹270 already includes the bellboy's ₹20.", "Do not add the ₹20 again."],
    explanation: "The friends paid ₹270 in total: ₹250 for the room and ₹20 kept by the bellboy. The returned ₹30 brings the total back to ₹300. There is no missing money.",
    points: 180
  },
  
  {
    title: "The Broken Bridge",
    prompt: "A person must cross a narrow bridge at night. The bridge can hold only two people at a time. Four people need to cross, and they have one torch. Their crossing times are 1, 3, 6, and 8 minutes. What is the minimum total time?",
    category: "Logical Deduction",
    difficulty: "Expert",
    acceptedAnswers: ["18 minutes", "18"],
    hints: ["Send the two fastest people strategically.", "The slowest two should cross together."],
    explanation: "The 1- and 3-minute people cross (3). The 1-minute person returns (1). The 6- and 8-minute people cross (8). The 3-minute person returns (3). The 1- and 3-minute people cross again (3). Total = 18 minutes.",
    points: 200
  },
  {
    title: "The Secret of the Mirror",
    prompt: "A person looks into a mirror and sees a reflection of a clock showing 3:15. What time is actually shown on the clock?",
    category: "Observation",
    difficulty: "Tricky",
    acceptedAnswers: ["8:45", "8 45", "8.45"],
    hints: ["For a standard analogue clock, mirror time and actual time add up to 12:00.", "Subtract 3:15 from 12:00."],
    explanation: "12:00 minus 3:15 is 8:45.",
    points: 150
  },
  {
    title: "The Unusual Race",
    prompt: "In a race, you overtake the person in second place. What position are you now in?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["second", "second place", "2nd"],
    hints: ["You take the position of the person you passed.", "You have not passed the person in first place."],
    explanation: "You are now in second place because you overtook the person who was second.",
    points: 150
  },
  {
    title: "The Silent Number",
    prompt: "I am a two-digit number. My digits add up to 11. When my digits are reversed, the new number is 27 greater than the original. What number am I?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["47"],
    hints: ["Let the tens digit be x and the units digit be y.", "Reversing the digits changes the number by 9 times their difference."],
    explanation: "The digits must add to 11 and differ by 3. The number is 47, and its reverse 74 is 27 greater.",
    points: 180
  },
  {
    title: "The Empty Bottle",
    prompt: "A bottle and its cap together cost ₹110. The bottle costs ₹100 more than the cap. How much does the cap cost?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["5 rupees", "₹5", "5"],
    hints: ["If the cap costs x, the bottle costs x + 100.", "Their total is ₹110."],
    explanation: "Let the cap cost ₹x. Then x + (x + 100) = 110, so 2x = 10 and x = ₹5.",
    points: 150
  },
  {
    title: "The Last Candle",
    prompt: "There are 12 candles burning in a room. A strong wind blows out all but 5. How many candles remain unburned?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["5", "five"],
    hints: ["The candles that went out will not burn away.", "Count the candles that stopped burning."],
    explanation: "Five candles remain unburned because they were blown out. The other seven continue burning.",
    points: 150
  },
  {
    title: "The Detective's Notebook",
    prompt: "A detective finds a note reading: 2, 3, 5, 8, 12, 17, ?. What number should come next?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["23"],
    hints: ["Look at the differences.", "The differences increase by one each time."],
    explanation: "The differences are 1, 2, 3, 4, 5, so the next difference is 6. 17 + 6 = 23.",
    points: 150
  },
  {
    title: "The Last Train",
    prompt: "A train leaves a station at 8:00 AM and travels at 60 km/h. Another train leaves the same station at 9:00 AM in the same direction at 90 km/h. At what time will the second train catch the first?",
    category: "Mathematical Mystery",
    difficulty: "Hard",
    acceptedAnswers: ["11 am", "11:00 am", "11"],
    hints: ["The first train has a one-hour head start.", "Calculate the distance gap and divide by the speed difference."],
    explanation: "At 9:00 AM, the first train is 60 km ahead. The second gains 30 km each hour, so it catches up in 2 hours, at 11:00 AM.",
    points: 180
  },
  {
    title: "The Hidden Pattern",
    prompt: "Find the missing number: 1, 4, 9, 16, 25, ?",
    category: "Mathematical Mystery",
    difficulty: "Tricky",
    acceptedAnswers: ["36"],
    hints: ["Each number is a square.", "Continue the sequence of square numbers."],
    explanation: "These are squares of 1, 2, 3, 4, 5. The next is 6² = 36.",
    points: 150
  },
  {
    title: "The Final Door",
    prompt: "You are in a room with three doors. One leads outside, one leads to a room filled with smoke, and one leads to a room with a sleeping lion that has not eaten for three years. Which door is safest?",
    category: "Logical Deduction",
    difficulty: "Tricky",
    acceptedAnswers: ["the lion door", "door with the lion", "the door with the sleeping lion"],
    hints: ["Focus on how long the lion has gone without food.", "Could it still be alive?"],
    explanation: "A lion that has not eaten for three years would not be alive. The lion's room is therefore the safest according to the riddle.",
    points: 150
  },
 {
  title: "The Final Equation",
  prompt: `A mysterious calculator follows a secret rule.

For any two numbers a and b, it calculates:

a × (a + b)

Using this rule:

2 + 3 = 10
3 + 4 = 21
4 + 5 = 36

What will 5 + 6 equal on this calculator?`,
  category: "Mathematical Mystery",
  difficulty: "Hard",
  acceptedAnswers: ["55"],
  hints: [
    "The plus sign does not mean ordinary addition here.",
    "Add the two numbers first, then multiply the result by the first number."
  ],
  explanation: `The calculator follows the rule a × (a + b).

2 × (2 + 3) = 10
3 × (3 + 4) = 21
4 × (4 + 5) = 36

Therefore:

5 × (5 + 6) = 5 × 11 = 55.

The correct answer is 55.`,
  points: 180
},
];


const sundayMysteries = [
  {
    title: "The Midnight Alibi",
    prompt: "A businessman is found dead in his office. Three people give statements. The secretary says she was typing. The guard says he was checking the entrance. The caretaker says he was repairing the generator, but the generator's maintenance log shows it was never opened that day. Who has the contradicted alibi?",
    category: "Detective Case",
    difficulty: "Master Mystery",
    acceptedAnswers: ["the caretaker", "caretaker"],
    hints: [
      "Check each statement against the physical records.",
      "One person's claim conflicts with the maintenance log."
    ],
    explanation: "The caretaker claims to have repaired the generator, but the maintenance log shows it was never opened that day. His alibi is contradicted.",
    instructions: "Read the case carefully. Submit the name of the person whose statement is contradicted by the evidence.",
    points: 200,
    rewardPoints: 1000
  },
  {
  title: "The Four Digit Vault",
  prompt: `A four-digit vault code follows these five clues:

1. 6942 — exactly three digits are correct, but all are in the wrong positions.
2. 9812 — exactly one digit is correct and in the correct position, and one is correct but in the wrong position.
3. 4721 — exactly two digits are correct and both are in the correct positions.
4. 7062 — exactly two digits are correct, but both are in the wrong positions.
5. 7395 — no digit is correct.

All clues are exact. What is the four-digit code?`,
  category: "Code Breaking",
  difficulty: "Master Mystery",
  acceptedAnswers: ["4826"],
  hints: [
    "The digits 7, 3, 9, and 5 are not in the code.",
    "Use the correct-position and wrong-position counts separately."
  ],
  explanation: `The code is 4826.

Check every clue:
- 6942: 4, 2, and 6 are present but in different positions.
- 9812: 8 is in the correct position, and 2 is present in the wrong position.
- 4721: 4 and 2 are both in their correct positions.
- 7062: 6 and 2 are present but in the wrong positions.
- 7395: None of these digits appear in the code.

Only 4826 satisfies all five clues.`,
  instructions: "Use all five clues. Correct-position and wrong-position counts must match exactly.",
  points: 200,
  rewardPoints: 1000
},
  {
    title: "The Three Locked Rooms",
    prompt: "A key is hidden in one of three rooms: A, B, or C. Each room has a statement. Room A says, 'The key is not here.' Room B says, 'The key is in Room A.' Room C says, 'The key is not in Room B.' Exactly one statement is true. Where is the key?",
    category: "Logical Deduction",
    difficulty: "Master Mystery",
    acceptedAnswers: ["room b", "b"],
    hints: [
      "Test each possible room.",
      "Count how many statements become true in each case."
    ],
    explanation: "If the key is in Room B, A's statement is true, B's statement is false, and C's statement is false. Exactly one statement is true.",
    instructions: "Find the room that makes exactly one statement true.",
    points: 200,
    rewardPoints: 1000
  },
  {
    title: "The Vanishing Evidence",
    prompt: "A diamond disappears from a locked display case. The case is still locked, the glass is unbroken, and the security recording shows nobody approaching it. The curator says the diamond was present at closing. The opening inspection finds the case empty. What important possibility must the detective investigate first?",
    category: "Detective Case",
    difficulty: "Master Mystery",
    acceptedAnswers: [
      "the diamond was never inside",
      "the diamond was removed before closing",
      "the curator's closing statement is false"
    ],
    hints: [
      "The recording covers only a particular time period.",
      "The detective should verify the last confirmed sighting."
    ],
    explanation: "The evidence does not establish that the diamond was actually inside at closing. The detective must verify the last confirmed sighting and investigate whether it was removed earlier.",
    instructions: "Identify the most important possibility that the detective must verify.",
    points: 180,
    rewardPoints: 900
  },
  {
    title: "The Three Statements",
    prompt: "A missing document is found in one of three drawers: Red, Blue, or Green. Red says, 'The document is in Blue.' Blue says, 'The document is not here.' Green says, 'The document is not in Red.' Exactly two statements are true. Where is the document?",
    category: "Logical Deduction",
    difficulty: "Master Mystery",
    acceptedAnswers: ["green", "green drawer"],
    hints: [
      "Test each drawer as the location.",
      "Count the true statements each time."
    ],
    explanation: "If the document is in Green, Red's statement is false, Blue's statement is true, and Green's statement is true. Exactly two statements are true.",
    instructions: "Find the drawer that makes exactly two statements true.",
    points: 200,
    rewardPoints: 1000
  },
  {
    title: "The Secret Photograph",
    prompt: "A detective receives a photograph showing a clock at 4:20. The photograph is a mirror reflection of the clock. What time did the actual analogue clock show?",
    category: "Observation",
    difficulty: "Hard",
    acceptedAnswers: ["7:40", "7 40", "7.40"],
    hints: [
      "A mirror reverses the clock face.",
      "Subtract the reflected time from 12:00."
    ],
    explanation: "12:00 minus 4:20 equals 7:40.",
    instructions: "Calculate the actual time shown by the clock.",
    points: 180,
    rewardPoints: 900
  },
  {
    title: "The Poisoned Invitation",
    prompt: "Four guests drink from identical cups. Only one guest becomes ill. Investigators discover that the poison was in the ice, not the drink. All cups contained ice, but one guest finished their drink before the ice melted. Which guest remained safe?",
    category: "Detective Case",
    difficulty: "Hard",
    acceptedAnswers: [
      "the guest who drank before the ice melted",
      "the guest whose ice did not melt",
      "the guest who finished first"
    ],
    hints: [
      "The poison was not mixed into the drink itself.",
      "The timing of the melting matters."
    ],
    explanation: "The guest who finished the drink before the poisoned ice melted did not consume the poison.",
    instructions: "Identify why one guest remained safe.",
    points: 180,
    rewardPoints: 900
  },
  {
  title: "The Impossible Password",
  prompt: `A three-digit password follows these five clues:

1. 682 — exactly one digit is correct and in the correct position.
2. 614 — exactly one digit is correct but in the wrong position.
3. 206 — exactly two digits are correct, but both are in the wrong positions.
4. 738 — no digit is correct.
5. 780 — exactly one digit is correct but in the wrong position.

All clues are exact. What is the password?`,
  category: "Code Breaking",
  difficulty: "Master Mystery",
  acceptedAnswers: ["042"],
  hints: [
    "Digits 7, 3, and 8 are not in the password.",
    "Pay attention to the exact positions of 0, 4, and 2."
  ],
  explanation: `The password is 042.

- 682: Only 2 is correct and in the third position.
- 614: Only 4 is correct, but it is in the wrong position.
- 206: Both 2 and 0 are correct, but in the wrong positions.
- 738: None of these digits appear.
- 780: Only 0 is correct, but in the wrong position.

The only three-digit password satisfying all five clues is 042.`,
  instructions: "Use all five clues to determine the exact three-digit password.",
  points: 200,
  rewardPoints: 1000
},
  {
    title: "The Four Suspects",
    prompt: "A painting is stolen. Four suspects make statements. A says, 'B stole it.' B says, 'D stole it.' C says, 'I did not steal it.' D says, 'B is lying.' Exactly one statement is true. Who stole the painting?",
    category: "Detective Case",
    difficulty: "Master Mystery",
    acceptedAnswers: ["c"],
    hints: [
      "Test each suspect as the thief.",
      "Exactly one statement must be true."
    ],
    explanation: "If C stole the painting, A's statement is false, B's statement is false, C's statement is false, and D's statement is true. Exactly one statement is true.",
    instructions: "Identify the thief using the one-truth condition.",
    points: 200,
    rewardPoints: 1000
  },
  {
  title: "The Prison Island",
  prompt: `Three prisoners — A, B, and C — are told that only one of them will be released, while the other two will remain imprisoned.

Prisoner A asks the guard to name one prisoner among B and C who will remain imprisoned.

The guard replies, "B will remain imprisoned."

A then thinks: "Since B is definitely staying, only C and I are left. So my chance of being released must now be 1 in 2."

Is A's conclusion mathematically justified based only on the information given?`,
  category: "Logical Deduction",
  difficulty: "Master Mystery",
  acceptedAnswers: [
    "no",
    "not enough information",
    "no not enough information",
    "cannot be determined",
    "insufficient information"
  ],
  hints: [
    "Think about how the guard chooses which prisoner to name.",
    "Does the puzzle explain the guard's selection policy?"
  ],
  explanation: `No. A's conclusion is not justified.

The puzzle does not specify how the guard chooses which prisoner to name. The guard's selection policy could affect the probability.

Without knowing that policy, we cannot calculate A's updated probability. Therefore, the correct conclusion is that there is not enough information to determine whether A's chance is 1/2.`,
  instructions: "Read the situation carefully and determine whether the available information is sufficient to calculate the probability.",
  points: 200,
  rewardPoints: 1000
},
  {
    title: "The Final Deduction",
    prompt: "A safe is protected by three switches. Exactly one switch opens it. The guard gives three clues: Switch A is not correct. Switch B is correct. At least one of the first two statements is false. Exactly one of these three statements is true. Which switch opens the safe?",
    category: "Logical Deduction",
    difficulty: "Master Mystery",
    acceptedAnswers: ["switch a", "a"],
    hints: [
      "Treat each clue as a logical statement.",
      "Test the truth of all three statements."
    ],
    explanation: "If A is correct, the first statement is false, the second is false, and the third is true. Exactly one statement is true.",
    instructions: "Determine which switch satisfies the truth conditions.",
    points: 200,
    rewardPoints: 1000
  }
];

// ==========================================
// SEED PLAY ZONE MYSTERY BANK
// ==========================================

const seedPlayZoneMysteries = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected for mystery seeding.");

    let dailyAdded = 0;
    let dailyUpdated = 0;
    let sundayAdded = 0;
    let sundayUpdated = 0;

    // Seed Daily Mysteries
    for (const puzzle of dailyPuzzles) {
      const existing = await DailyRiddle.findOne({
        title: puzzle.title,
      });

      await DailyRiddle.findOneAndUpdate(
        { title: puzzle.title },
        {
          $set: {
            ...puzzle,
            isPublished: false,
            publishAt: new Date("2099-01-01T00:00:00.000Z"),
            expiresAt: new Date("2099-01-02T00:00:00.000Z"),
          },
          $setOnInsert: {
            usedAt: null,
          },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      if (existing) dailyUpdated++;
      else dailyAdded++;
    }

    // Seed Sunday Master Mysteries
    for (const puzzle of sundayMysteries) {
      const existing = await MysteryDay.findOne({
        title: puzzle.title,
      });

      await MysteryDay.findOneAndUpdate(
        { title: puzzle.title },
        {
          $set: {
            ...puzzle,
            isPublished: false,
            publishAt: new Date("2099-01-01T00:00:00.000Z"),
            expiresAt: new Date("2099-01-02T00:00:00.000Z"),
          },
          $setOnInsert: {
            usedAt: null,
          },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      if (existing) sundayUpdated++;
      else sundayAdded++;
    }

    console.log("\n========== MYSTERY BANK SUMMARY ==========");
    console.log(`Daily puzzles added: ${dailyAdded}`);
    console.log(`Daily puzzles updated: ${dailyUpdated}`);
    console.log(`Sunday mysteries added: ${sundayAdded}`);
    console.log(`Sunday mysteries updated: ${sundayUpdated}`);
    console.log("===========================================\n");

  } catch (error) {
    console.error("Mystery seed error:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedPlayZoneMysteries();