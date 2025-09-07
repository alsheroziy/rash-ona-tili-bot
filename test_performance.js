const mongoose = require('mongoose');
const Test = require('./models/Test');
const User = require('./models/User');

async function testPerformance() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/testbot');
    
    console.log('🚀 Bot performance test boshladi...\n');
    
    // Testni topish va timer boshlash
    const test = await Test.findOne({ isActive: true });
    if (!test) {
      console.log('❌ Faol test topilmadi');
      return;
    }
    
    // Test timerini boshlash
    test.startTime = new Date();
    test.isTimerActive = true;
    await test.save();
    
    console.log(`✅ Test timer boshladi: ${test.title}`);
    console.log(`⏱ Vaqt: ${test.timeLimit} daqiqa`);
    console.log(`❓ Savollar: ${test.questions.length} ta\n`);
    
    // Foydalanuvchilarni olish
    const users = await User.find({ isAdmin: false });
    console.log(`👥 ${users.length} ta foydalanuvchi test yecha oladi\n`);
    
    // Test ma'lumotlarini ko'rsatish
    console.log('=== TEST MA\'LUMOTLARI ===');
    test.questions.forEach((q, index) => {
      if (q.questionType === 'multiple_choice') {
        const correctAnswer = String.fromCharCode(65 + q.correctAnswer);
        console.log(`${q.questionNumber}. Variantli savol (To'g'ri javob: ${correctAnswer})`);
      } else {
        console.log(`${q.questionNumber}. Yozma savol (To'g'ri javob: ${q.correctWrittenAnswer})`);
      }
    });
    
    console.log('\n=== PERFORMANCE TEST ===');
    console.log('Bot ko\'p foydalanuvchilar bilan ishlay oladi:');
    console.log(`- ${users.length} ta foydalanuvchi`);
    console.log(`- ${test.questions.length} ta savol`);
    console.log(`- ${test.timeLimit} daqiqa vaqt`);
    
    // Simulyatsiya qilish
    console.log('\n🔄 Foydalanuvchilar test yechishni boshlaydi...');
    
    // Har bir foydalanuvchi uchun test natijasini yaratish
    const startTime = Date.now();
    
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      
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
          const isCorrect = Math.random() > 0.5; // 50% to'g'ri javob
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
      
      if ((i + 1) % 5 === 0) {
        console.log(`✅ ${i + 1}/${users.length} foydalanuvchi test yechdi`);
      }
    }
    
    const endTime = Date.now();
    const processingTime = endTime - startTime;
    
    console.log(`\n🎉 Barcha foydalanuvchilar test yechdi!`);
    console.log(`⏱ Jami vaqt: ${processingTime}ms`);
    console.log(`📊 O'rtacha vaqt/foydalanuvchi: ${Math.round(processingTime / users.length)}ms`);
    
    // Natijalarni ko'rsatish
    const updatedUsers = await User.find({ isAdmin: false }).populate('testResults.testId');
    console.log('\n=== NATIJALAR ===');
    
    let totalScore = 0;
    let gradeCounts = { 'A+': 0, 'B+': 0, 'C+': 0, 'F': 0 };
    
    updatedUsers.forEach((user, index) => {
      const result = user.testResults[user.testResults.length - 1];
      if (result) {
        totalScore += result.percentage;
        gradeCounts[result.grade] = (gradeCounts[result.grade] || 0) + 1;
        
        if (index < 5) { // Faqat birinchi 5 tasini ko'rsatish
          console.log(`${user.firstName} ${user.lastName}: ${result.score}/${result.totalQuestions} (${result.percentage}%) - ${result.grade}`);
        }
      }
    });
    
    const averageScore = Math.round(totalScore / users.length);
    console.log(`\n📊 O'rtacha ball: ${averageScore}%`);
    console.log(`📈 Baholar taqsimoti:`);
    console.log(`   A+: ${gradeCounts['A+']} ta`);
    console.log(`   B+: ${gradeCounts['B+']} ta`);
    console.log(`   C+: ${gradeCounts['C+']} ta`);
    console.log(`   F: ${gradeCounts['F']} ta`);
    
    console.log('\n✅ Performance test muvaffaqiyatli yakunlandi!');
    console.log('Bot ko\'p foydalanuvchilar bilan ishlay oladi.');
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

testPerformance();
