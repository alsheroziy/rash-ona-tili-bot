const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  telegramId: {
    type: Number,
    required: true,
    unique: true,
  },
  firstName: {
    type: String,
    required: true,
  },
  lastName: {
    type: String,
    required: false,
    default: "",
  },
  phoneNumber: {
    type: String,
    required: false,
    default: "",
  },
  isAdmin: {
    type: Boolean,
    default: false,
  },
  currentTest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Test",
  },
  currentQuestionIndex: {
    type: Number,
    default: 0,
  },
  currentTestAnswers: {
    type: [{
      questionIndex: Number,
      questionType: String,
      answer: mongoose.Schema.Types.Mixed, // Can be number for multiple choice or string for written
      skipped: Boolean,
      answeredAt: {
        type: Date,
        default: Date.now,
      }
    }],
    default: [],
  },
  testResults: [
    {
      testId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Test",
      },
      score: Number,
      totalQuestions: Number,
      percentage: Number,
      rawPercentage: Number,
      raschScore: Number,
      adjustedScore: Number,
      userAbility: Number,
      grade: String,
      writtenAnswers: [
        {
          questionNumber: String,
          userAnswer: String,
          isCorrect: Boolean,
          correctAnswer: String,
        },
      ],
      completedAt: {
        type: Date,
        default: Date.now,
      },
      autoCompleted: {
        type: Boolean,
        default: false,
      },
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("User", userSchema);
