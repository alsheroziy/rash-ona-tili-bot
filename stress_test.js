const mongoose = require('mongoose');
const Test = require('./models/Test');
const User = require('./models/User');

async function stressTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/testbot');
    
    console.log('🔥 STRESS TEST BOSHLADI...\n');
    
    // Testni topish
    const test = await Test.findOne({ isActive: true });
    if (!test) {
      console.log('❌ Faol test topilmadi');
      return;
    }
    
    console.log(`📝 Test: ${test.title}`);
    console.log(`⏱ Vaqt: ${test.timeLimit} daqiqa`);
    console.log(`❓ Savollar: ${test.questions.length} ta\n`);
    
    // Foydalanuvchilarni olish
    const users = await User.find({ isAdmin: false });
    console.log(`👥 ${users.length} ta foydalanuvchi stress testda qatnashadi\n`);
    
    // Stress test - ko'p foydalanuvchilar bir vaqtda
    console.log('🚀 Stress test boshladi - ko\'p foydalanuvchilar bir vaqtda test yechadi...\n');
    
    const startTime = Date.now();
    const promises = [];
    
    // Har bir foydalanuvchi uchun parallel test yechish
    users.forEach((user, index) => {
      const promise = simulateUserTest(user, test, index);
      promises.push(promise);
    });
    
    // Barcha foydalanuvchilar test yechishini kutish
    await Promise.all(promises);
    
    const endTime = Date.now();
    const totalTime = endTime - startTime;
    
    console.log(`\n🎉 STRESS TEST YAKUNLANDI!`);
    console.log(`⏱ Jami vaqt: ${totalTime}ms`);
    console.log(`📊 O'rtacha vaqt/foydalanuvchi: ${Math.round(totalTime / users.length)}ms`);
    console.log(`🚀 Parallel processing: ${users.length} foydalanuvchi bir vaqtda`);
    
    // Natijalarni tekshirish
    const updatedUsers = await User.find({ isAdmin: false });
    let successCount = 0;
    
    updatedUsers.forEach(user => {
      if (user.testResults && user.testResults.length > 0) {
        successCount++;
      }
    });
    
    console.log(`\n📊 Natijalar:`);
    console.log(`✅ Muvaffaqiyatli: ${successCount}/${users.length} foydalanuvchi`);
    console.log(`📈 Muvaffaqiyat darajasi: ${Math.round((successCount / users.length) * 100)}%`);
    
    if (successCount === users.length) {
      console.log(`\n🏆 AJOYIB! Bot ${users.length} ta foydalanuvchi bilan bir vaqtda ishlay oladi!`);
    } else {
      console.log(`\n⚠️  ${users.length - successCount} ta foydalanuvchi test yecha olmadi.`);
    }
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Stress test xatoligi:', error);
  }
}

async function simulateUserTest(user, test, userIndex) {
  try {
    // Random javoblar yaratish
    const userAnswers = [];
    let correctAnswers = 0;
    
    test.questions.forEach((question, index) => {
      if (question.questionType === 'multiple_choice') {
        const userAnswer = Math.floor(Math.random() * question.variantCount);
        userAnswers.push({
          questionIndex: index,
          questionType: 'multiple_choice',
          answer: userAnswer,
          skipped: false,
          answeredAt: new Date()
        });
        
        if (userAnswer === question.correctAnswer) {
          correctAnswers++;
        }
      } else {
        // Yozma savol uchun random javob
        const isCorrect = Math.random() > 0.5;
        const answer = isCorrect ? question.correctWrittenAnswer : 'noto\'g\'ri javob';
        
        userAnswers.push({
          questionIndex: index,
          questionType: 'written',
          answer: answer,
          skipped: false,
          answeredAt: new Date()
        });
        
        if (isCorrect) {
          correctAnswers++;
        }
      }
    });
    
    // Test natijasini saqlash
    const percentage = Math.round((correctAnswers / test.questions.length) * 100);
    
    const testResult = {
      testId: test._id,
      score: correctAnswers,
      totalQuestions: test.questions.length,
      percentage: percentage,
      rawPercentage: percentage,
      grade: percentage >= 70 ? 'A+' : percentage >= 60 ? 'B+' : percentage >= 50 ? 'C+' : 'F',
      completedAt: new Date(),
      autoCompleted: false
    };
    
    user.testResults.push(testResult);
    await user.save();
    
    if ((userIndex + 1) % 5 === 0) {
      console.log(`✅ ${userIndex + 1}/${users.length} foydalanuvchi test yechdi (parallel)`);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Foydalanuvchi ${user.firstName} test yecha olmadi:`, error.message);
    return false;
  }
}

stressTest();
