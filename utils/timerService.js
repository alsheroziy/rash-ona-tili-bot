const Test = require("../models/Test");
const User = require("../models/User");

class TimerService {
  constructor() {
    this.activeTimers = new Map(); // testId -> timer info
    this.testEndTimes = new Map(); // testId -> end time
  }

  // Test uchun timer boshlash
  startTestTimer(testId, durationMinutes) {
    const endTime = new Date(Date.now() + durationMinutes * 60 * 1000);
    this.testEndTimes.set(testId.toString(), endTime);

    console.log(`Timer started for test ${testId}, ends at: ${endTime.toISOString()}`);

    // Timer tugashini tekshirish uchun interval
    const checkInterval = setInterval(async () => {
      const now = new Date();
      const testEndTime = this.testEndTimes.get(testId.toString());

      if (!testEndTime) {
        clearInterval(checkInterval);
        return;
      }

      if (now >= testEndTime) {
        console.log(`Timer expired for test ${testId}`);
        await this.endTestTimer(testId);
        clearInterval(checkInterval);
      }
    }, 10000); // Har 10 soniyada tekshirish

    this.activeTimers.set(testId.toString(), {
      endTime: endTime,
      interval: checkInterval,
      durationMinutes: durationMinutes
    });

    return endTime;
  }

  // Test timerini tugatish
  async endTestTimer(testId) {
    const timerInfo = this.activeTimers.get(testId.toString());
    if (timerInfo) {
      clearInterval(timerInfo.interval);
      this.activeTimers.delete(testId.toString());
    }
    this.testEndTimes.delete(testId.toString());

    // Barcha foydalanuvchilarning testlarini avtomatik tugatish
    await this.autoCompleteAllUserTests(testId);
  }

  // Barcha foydalanuvchilarning testlarini avtomatik tugatish
  async autoCompleteAllUserTests(testId) {
    try {
      console.log(`Auto-completing tests for testId: ${testId}`);
      
      // Bu testni yechayotgan barcha foydalanuvchilarni topish
      const usersWithActiveTest = await User.find({
        currentTest: testId,
        currentQuestionIndex: { $exists: true }
      });

      console.log(`Found ${usersWithActiveTest.length} users with active test`);

      for (const user of usersWithActiveTest) {
        try {
          // Test ma'lumotlarini olish
          const test = await Test.findById(testId);
          if (!test) continue;

          // Foydalanuvchining javoblarini saqlash va natijalarni hisoblash
          await this.saveUserAnswersAndCalculateResults(user, test);
          
          // Foydalanuvchiga xabar berish
          await this.notifyUserTestExpired(user, test);
          
          // Foydalanuvchi holatini tozalash
          user.currentTest = null;
          user.currentQuestionIndex = 0;
          user.currentTestAnswers = [];
          await user.save();

        } catch (error) {
          console.error(`Error auto-completing test for user ${user._id}:`, error);
        }
      }
    } catch (error) {
      console.error("Error in autoCompleteAllUserTests:", error);
    }
  }

  // Foydalanuvchining javoblarini saqlash va natijalarni hisoblash
  async saveUserAnswersAndCalculateResults(user, test) {
    try {
      console.log(`Saving answers for user ${user._id} in test ${test._id}`);
      
      // Foydalanuvchining javoblarini olish
      const userAnswers = user.currentTestAnswers || [];
      console.log(`User has ${userAnswers.length} answers saved`);
      
      // Natijalarni hisoblash
      let correctAnswers = 0;
      const results = [];
      const writtenAnswers = [];

      test.questions.forEach((question, index) => {
        // Foydalanuvchining bu savolga javobini topish
        const userAnswerData = userAnswers.find(answer => answer.questionIndex === index);
        
        let isCorrect = false;
        let userAnswerText = "Javob berilmagan";
        let correctAnswerText = "";

        if (question.questionType === "written") {
          // Yozma savol
          if (userAnswerData && userAnswerData.questionType === "written" && !userAnswerData.skipped) {
            userAnswerText = userAnswerData.answer;
            correctAnswerText = question.correctWrittenAnswer;

            // Yozma javoblarni taqqoslash (katta-kichik harflarni hisobga olmasdan)
            isCorrect = userAnswerData.answer.toLowerCase().trim() === 
                       question.correctWrittenAnswer.toLowerCase().trim();

            // Yozma javobni saqlash
            writtenAnswers.push({
              questionNumber: question.questionNumber,
              userAnswer: userAnswerData.answer,
              correctAnswer: question.correctWrittenAnswer,
              isCorrect: isCorrect,
            });
          }
        } else {
          // Variantli savol
          if (userAnswerData && userAnswerData.questionType === "multiple_choice" && !userAnswerData.skipped) {
            const userAnswer = userAnswerData.answer;
            isCorrect = userAnswer === question.correctAnswer;

            const answerLabels = ["A", "B", "C", "D", "E", "F", "G", "H"];
            userAnswerText = userAnswer >= 0 ? answerLabels[userAnswer] : "Javob berilmagan";
            correctAnswerText = answerLabels[question.correctAnswer];
          }
        }

        if (isCorrect) correctAnswers++;

        results.push({
          questionNumber: question.questionNumber,
          questionType: question.questionType,
          userAnswer: userAnswerText,
          correctAnswer: correctAnswerText,
          isCorrect,
        });
      });

      // Rash modeli bo'yicha ball hisoblash
      const RaschModel = require("./raschModel");
      const questionDifficulty = test.questions.map((q) => q.difficulty || 0.5);

      const raschResult = RaschModel.calculateRaschScore(
        correctAnswers,
        test.questions.length,
        questionDifficulty,
        userAnswers,
        test.questions
      );

      const score = raschResult.adjustedScore; // Rash modeli bo'yicha tuzatilgan ball
      const rawScore = Math.round((correctAnswers / test.questions.length) * 100); // Oddiy ball

      // Baholash tizimi
      const getGrade = (percentage) => {
        if (percentage >= 70) return { grade: "A+", description: "Eng yuqori daraja" };
        if (percentage >= 65) return { grade: "A", description: "Ikkinchi yuqori daraja" };
        if (percentage >= 60) return { grade: "B+", description: "Yaxshi daraja" };
        if (percentage >= 55) return { grade: "B", description: "O'rtacha yuqori daraja" };
        if (percentage >= 50) return { grade: "C+", description: "O'rtacha daraja" };
        if (percentage >= 46) return { grade: "C", description: "O'rtacha past daraja" };
        return { grade: "F", description: "Yiqilgan" };
      };

      const gradeInfo = getGrade(score);

      // Natijani saqlash
      const testResult = {
        testId: test._id,
        score: correctAnswers,
        totalQuestions: test.questions.length,
        percentage: score,
        rawPercentage: rawScore,
        raschScore: raschResult.raschScore,
        adjustedScore: raschResult.adjustedScore,
        userAbility: raschResult.userAbility,
        grade: gradeInfo.grade,
        writtenAnswers: writtenAnswers,
        completedAt: new Date(),
        autoCompleted: true, // Vaqt tugagani uchun avtomatik tugatilgan
      };

      user.testResults.push(testResult);
      console.log(`Test result saved for user ${user._id}: ${correctAnswers}/${test.questions.length} correct answers`);
      
    } catch (error) {
      console.error("Error saving user answers and calculating results:", error);
    }
  }

  // Foydalanuvchiga test vaqti tugaganligi haqida xabar berish
  async notifyUserTestExpired(user, test) {
    try {
      // Foydalanuvchining javoblar sonini hisoblash
      const answeredQuestions = user.currentTestAnswers ? user.currentTestAnswers.length : 0;
      const totalQuestions = test.questions.length;
      
      console.log(`Test time expired for user ${user.firstName} ${user.lastName} (${user.telegramId})`);
      console.log(`Test: ${test.title}, Answered: ${answeredQuestions}/${totalQuestions}`);
      
      // Bot instance orqali xabar yuborish uchun callback funksiya kerak
      if (this.botInstance) {
        const { afterTestMenu } = require("./keyboards");
        
        await this.botInstance.telegram.sendMessage(
          user.telegramId,
          `⏰ **Test vaqti tugadi!**\n\n` +
          `📝 Test: ${test.title}\n` +
          `📚 Fan: ${test.subject}\n` +
          `⏱ Vaqt: ${test.timeLimit} daqiqa\n` +
          `📊 Javob berilgan savollar: ${answeredQuestions}/${totalQuestions}\n\n` +
          `Test avtomatik ravishda tugatildi va sizning javoblaringiz saqlandi.\n` +
          `Natijalaringizni ko'rish uchun quyidagi tugmalardan birini tanlang:`,
          afterTestMenu
        );
      }
    } catch (error) {
      console.error("Error notifying user:", error);
    }
  }

  // Bot instance ni o'rnatish
  setBotInstance(bot) {
    this.botInstance = bot;
  }

  // Test uchun qolgan vaqtni olish
  getRemainingTime(testId) {
    const endTime = this.testEndTimes.get(testId.toString());
    if (!endTime) return null;

    const now = new Date();
    const remainingMs = endTime.getTime() - now.getTime();
    
    if (remainingMs <= 0) return 0;

    return Math.ceil(remainingMs / 1000); // soniyalarda
  }

  // Test timer mavjudligini tekshirish
  isTimerActive(testId) {
    return this.testEndTimes.has(testId.toString());
  }

  // Test timerini bekor qilish
  cancelTestTimer(testId) {
    const timerInfo = this.activeTimers.get(testId.toString());
    if (timerInfo) {
      clearInterval(timerInfo.interval);
      this.activeTimers.delete(testId.toString());
    }
    this.testEndTimes.delete(testId.toString());
    console.log(`Timer cancelled for test ${testId}`);
  }

  // Barcha timerlarni tozalash
  clearAllTimers() {
    for (const [testId, timerInfo] of this.activeTimers) {
      clearInterval(timerInfo.interval);
    }
    this.activeTimers.clear();
    this.testEndTimes.clear();
    console.log("All timers cleared");
  }

  // Server qayta ishga tushganda mavjud timerlarni tiklash
  async restoreTimers() {
    try {
      console.log("Restoring timers from database...");
      
      // Faol testlarni topish (startTime mavjud bo'lgan)
      const activeTests = await Test.find({
        startTime: { $exists: true, $ne: null },
        isActive: true
      });

      for (const test of activeTests) {
        const now = new Date();
        const endTime = new Date(test.startTime.getTime() + test.timeLimit * 60 * 1000);

        if (endTime > now) {
          // Timer hali tugamagan
          const remainingMs = endTime.getTime() - now.getTime();
          const remainingMinutes = Math.ceil(remainingMs / (60 * 1000));
          
          console.log(`Restoring timer for test ${test._id}, ${remainingMinutes} minutes remaining`);
          this.startTestTimer(test._id, remainingMinutes);
        } else {
          // Timer allaqachon tugagan
          console.log(`Timer for test ${test._id} already expired, cleaning up`);
          await this.autoCompleteAllUserTests(test._id);
          
          // Test startTime ni tozalash
          test.startTime = undefined;
          await test.save();
        }
      }
    } catch (error) {
      console.error("Error restoring timers:", error);
    }
  }
}

// Singleton instance
const timerService = new TimerService();

module.exports = timerService;