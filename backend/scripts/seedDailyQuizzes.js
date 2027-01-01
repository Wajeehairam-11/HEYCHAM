const mongoose = require("mongoose");
require("dotenv").config();

const { DailyQuiz } = require("../models/PlayZoneContent");

const quizzes = [
  {
    title: "The Ultimate Knowledge Challenge",
    category: "Mixed",
    description: "Test your knowledge across different subjects.",
    durationSeconds: 300,
    questions: [
      {
        question: "Which planet is known as the Red Planet?",
        options: ["Venus", "Mars", "Jupiter", "Mercury"],
        correctOption: 1,
        explanation: "Mars is called the Red Planet because of iron oxide on its surface.",
        points: 20,
      },
      {
        question: "What is the capital of Japan?",
        options: ["Seoul", "Beijing", "Tokyo", "Bangkok"],
        correctOption: 2,
        explanation: "Tokyo is the capital of Japan.",
        points: 20,
      },
      {
        question: "Which gas do plants absorb during photosynthesis?",
        options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"],
        correctOption: 2,
        explanation: "Plants absorb carbon dioxide and use it during photosynthesis.",
        points: 20,
      },
      {
        question: "Who wrote Romeo and Juliet?",
        options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"],
        correctOption: 1,
        explanation: "William Shakespeare wrote the famous tragedy Romeo and Juliet.",
        points: 20,
      },
      {
        question: "How many sides does a hexagon have?",
        options: ["Five", "Six", "Seven", "Eight"],
        correctOption: 1,
        explanation: "A hexagon is a polygon with six sides.",
        points: 20,
      },
    ],
  },

  {
    title: "Science and Discovery",
    category: "Science",
    description: "Explore fascinating scientific facts.",
    durationSeconds: 300,
    questions: [
      {
        question: "What is the chemical symbol for gold?",
        options: ["Ag", "Au", "Gd", "Go"],
        correctOption: 1,
        explanation: "Au comes from the Latin word Aurum.",
        points: 20,
      },
      {
        question: "Which part of a cell contains most of its genetic material?",
        options: ["Nucleus", "Ribosome", "Cell membrane", "Cytoplasm"],
        correctOption: 0,
        explanation: "The nucleus contains most of the cell's DNA.",
        points: 20,
      },
      {
        question: "What is the closest star to Earth?",
        options: ["Sirius", "Proxima Centauri", "The Sun", "Vega"],
        correctOption: 2,
        explanation: "The Sun is the closest star to Earth.",
        points: 20,
      },
      {
        question: "What is the hardest naturally occurring mineral?",
        options: ["Quartz", "Diamond", "Granite", "Topaz"],
        correctOption: 1,
        explanation: "Diamond is the hardest naturally occurring mineral on the Mohs scale.",
        points: 20,
      },
      {
        question: "Which organ pumps blood throughout the human body?",
        options: ["Lungs", "Brain", "Liver", "Heart"],
        correctOption: 3,
        explanation: "The heart pumps blood through the circulatory system.",
        points: 20,
      },
    ],
  },

  {
    title: "Technology Brain Test",
    category: "Technology",
    description: "Challenge yourself with technology questions.",
    durationSeconds: 300,
    questions: [
      {
        question: "What does CPU stand for?",
        options: [
          "Central Processing Unit",
          "Computer Personal Unit",
          "Central Program Utility",
          "Control Processing User",
        ],
        correctOption: 0,
        explanation: "CPU stands for Central Processing Unit.",
        points: 20,
      },
      {
        question: "Which language is primarily used to structure web pages?",
        options: ["Python", "HTML", "Java", "SQL"],
        correctOption: 1,
        explanation: "HTML defines the structure and content of web pages.",
        points: 20,
      },
      {
        question: "What does HTTP stand for?",
        options: [
          "HyperText Transfer Protocol",
          "High Transfer Text Process",
          "Hyper Terminal Transfer Program",
          "Home Tool Transfer Protocol",
        ],
        correctOption: 0,
        explanation: "HTTP stands for HyperText Transfer Protocol.",
        points: 20,
      },
      {
        question: "Which company developed the Android operating system originally?",
        options: ["Apple", "Microsoft", "Android Inc.", "IBM"],
        correctOption: 2,
        explanation: "Android Inc. originally developed Android before Google acquired it.",
        points: 20,
      },
      {
        question: "Which data structure follows FIFO?",
        options: ["Stack", "Queue", "Tree", "Graph"],
        correctOption: 1,
        explanation: "A queue follows First In, First Out.",
        points: 20,
      },
    ],
  },

  {
    title: "World Knowledge Arena",
    category: "General Knowledge",
    description: "Discover how much you know about the world.",
    durationSeconds: 300,
    questions: [
      {
        question: "Which is the largest ocean on Earth?",
        options: ["Atlantic", "Indian", "Arctic", "Pacific"],
        correctOption: 3,
        explanation: "The Pacific Ocean is the largest ocean on Earth.",
        points: 20,
      },
      {
        question: "Which country is famous for the ancient pyramids of Giza?",
        options: ["Mexico", "Egypt", "Greece", "India"],
        correctOption: 1,
        explanation: "The Pyramids of Giza are located in Egypt.",
        points: 20,
      },
      {
        question: "What is the currency of Japan?",
        options: ["Won", "Yuan", "Yen", "Ringgit"],
        correctOption: 2,
        explanation: "Japan uses the Japanese Yen.",
        points: 20,
      },
      {
        question: "Which continent has the most countries?",
        options: ["Asia", "Europe", "Africa", "South America"],
        correctOption: 2,
        explanation: "Africa has the highest number of sovereign countries.",
        points: 20,
      },
      {
        question: "Which language has the most native speakers worldwide?",
        options: ["English", "Mandarin Chinese", "Spanish", "Hindi"],
        correctOption: 1,
        explanation: "Mandarin Chinese has the largest number of native speakers.",
        points: 20,
      },
    ],
  },

  {
    title: "Cinema and Entertainment",
    category: "Movies",
    description: "A fun challenge for movie lovers.",
    durationSeconds: 300,
    questions: [
      {
        question: "Which movie features the fictional land of Wakanda?",
        options: ["Avatar", "Black Panther", "Iron Man", "Doctor Strange"],
        correctOption: 1,
        explanation: "Wakanda is the fictional African nation in Black Panther.",
        points: 20,
      },
      {
        question: "Who directed the movie Titanic (1997)?",
        options: ["Steven Spielberg", "James Cameron", "Christopher Nolan", "Peter Jackson"],
        correctOption: 1,
        explanation: "James Cameron directed Titanic.",
        points: 20,
      },
      {
        question: "Which animation studio created Toy Story?",
        options: ["DreamWorks", "Pixar", "Studio Ghibli", "Illumination"],
        correctOption: 1,
        explanation: "Pixar created Toy Story.",
        points: 20,
      },
      {
        question: "In which fictional school does Harry Potter study?",
        options: ["Nevermore", "Hogwarts", "Narnia Academy", "Beauxbatons"],
        correctOption: 1,
        explanation: "Harry Potter attends Hogwarts School of Witchcraft and Wizardry.",
        points: 20,
      },
      {
        question: "Which instrument is associated with a piano?",
        options: ["Keyboard", "Flute", "Trumpet", "Drum"],
        correctOption: 0,
        explanation: "A piano is a keyboard instrument.",
        points: 20,
      },
    ],
  },

  {
    title: "Sports Champion Challenge",
    category: "Sports",
    description: "Put your sports knowledge to the test.",
    durationSeconds: 300,
    questions: [
      {
        question: "How many players from one team are on the field in football (soccer)?",
        options: ["9", "10", "11", "12"],
        correctOption: 2,
        explanation: "A standard football team has 11 players on the field.",
        points: 20,
      },
      {
        question: "Which sport uses the terms love, deuce and ace?",
        options: ["Cricket", "Tennis", "Hockey", "Badminton"],
        correctOption: 1,
        explanation: "These are common scoring terms in tennis.",
        points: 20,
      },
      {
        question: "How many rings are there in the Olympic symbol?",
        options: ["Four", "Five", "Six", "Seven"],
        correctOption: 1,
        explanation: "The Olympic symbol contains five interlocking rings.",
        points: 20,
      },
      {
        question: "Which country hosted the first modern Olympic Games in 1896?",
        options: ["France", "Italy", "Greece", "United Kingdom"],
        correctOption: 2,
        explanation: "The first modern Olympic Games were held in Athens, Greece.",
        points: 20,
      },
      {
        question: "What is the maximum score with one dart in standard darts?",
        options: ["20", "50", "60", "100"],
        correctOption: 2,
        explanation: "The triple 20 scores 60 points with one dart.",
        points: 20,
      },
    ],
  },

  {
    title: "History Time Machine",
    category: "History",
    description: "Travel through time with historical questions.",
    durationSeconds: 300,
    questions: [
      {
        question: "Who was the first person to walk on the Moon?",
        options: ["Yuri Gagarin", "Neil Armstrong", "Buzz Aldrin", "John Glenn"],
        correctOption: 1,
        explanation: "Neil Armstrong was the first person to walk on the Moon.",
        points: 20,
      },
      {
        question: "In which year did India gain independence?",
        options: ["1945", "1946", "1947", "1950"],
        correctOption: 2,
        explanation: "India became independent on 15 August 1947.",
        points: 20,
      },
      {
        question: "Which ancient civilization built Machu Picchu?",
        options: ["Maya", "Aztec", "Inca", "Roman"],
        correctOption: 2,
        explanation: "Machu Picchu was built by the Inca civilization.",
        points: 20,
      },
      {
        question: "Who was the first President of the United States?",
        options: ["Abraham Lincoln", "George Washington", "Thomas Jefferson", "John Adams"],
        correctOption: 1,
        explanation: "George Washington was the first US President.",
        points: 20,
      },
      {
        question: "Which ancient wonder was located in Alexandria?",
        options: [
          "Colossus of Rhodes",
          "Lighthouse of Alexandria",
          "Hanging Gardens",
          "Temple of Artemis",
        ],
        correctOption: 1,
        explanation: "The Lighthouse of Alexandria was one of the Seven Wonders of the Ancient World.",
        points: 20,
      },
    ],
  },
];

const seedDailyQuizzes = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    let added = 0;

    for (const quiz of quizzes) {
      const exists = await DailyQuiz.findOne({
        title: quiz.title,
      });

      if (exists) {
        console.log(`Already exists: ${quiz.title}`);
        continue;
      }

      await DailyQuiz.create({
        ...quiz,
        publishAt: new Date("2099-01-01T00:00:00.000Z"),
        expiresAt: new Date("2099-01-02T00:00:00.000Z"),
        isPublished: false,
      });

      added++;
    }

    console.log(`Daily Quiz bank seeded. Added: ${added}`);
  } catch (error) {
    console.error("Daily Quiz seed error:", error);
  } finally {
    await mongoose.disconnect();
  }
};

seedDailyQuizzes();
