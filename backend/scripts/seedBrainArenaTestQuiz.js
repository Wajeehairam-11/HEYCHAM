const mongoose = require("mongoose");
require("dotenv").config();

const { DailyQuiz } = require("../models/PlayZoneContent");

const seedTestQuiz = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const now = new Date();

    const quiz = {
      title: "Brain Arena - Practice Challenge",
      category: "Mixed",
      description: "A five-question challenge to test your knowledge.",
      durationSeconds: 120,

      publishAt: new Date(now.getTime() - 60 * 1000),
      expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),

      isPublished: false,

      questions: [
        {
          question: "Which planet is known as the Red Planet?",
          options: ["Venus", "Mars", "Jupiter", "Mercury"],
          correctOption: 1,
          explanation: "Mars is called the Red Planet because of iron oxide on its surface.",
          points: 20,
        },
        {
          question: "What is the capital of Australia?",
          options: ["Sydney", "Melbourne", "Canberra", "Perth"],
          correctOption: 2,
          explanation: "Canberra is the capital city of Australia.",
          points: 20,
        },
        {
          question: "Which is the largest ocean on Earth?",
          options: ["Atlantic", "Indian", "Arctic", "Pacific"],
          correctOption: 3,
          explanation: "The Pacific Ocean is the largest and deepest ocean.",
          points: 20,
        },
        {
          question: "How many sides does a hexagon have?",
          options: ["Five", "Six", "Seven", "Eight"],
          correctOption: 1,
          explanation: "A hexagon is a polygon with six sides.",
          points: 20,
        },
        {
          question: "Which language is primarily used to structure web pages?",
          options: ["CSS", "Java", "HTML", "Python"],
          correctOption: 2,
          explanation: "HTML provides the structure and content of web pages.",
          points: 20,
        },
      ],
    };

    await DailyQuiz.findOneAndUpdate(
      { title: quiz.title },
      { $set: quiz },
      { upsert: true, new: true, runValidators: true }
    );

    console.log("Temporary Brain Arena quiz created successfully.");
    console.log("Duration: 120 seconds");
    console.log("Maximum score: 100 XP");
    console.log("Expiry:", quiz.expiresAt);

  } catch (error) {
    console.error("Quiz seed error:", error);
  } finally {
    await mongoose.disconnect();
  }
};

seedTestQuiz();