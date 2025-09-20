const mongoose = require('mongoose');
const Test = require('./models/Test');
const User = require('./models/User');

async function cleanConcurrencyTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/testbot');
    
    console.log('🧹 Database tozalash va CONCURRENCY TEST...\n');
    
    // Eski test foydalanuvchilarini o'chirish
    await User.deleteMany({ 
      $or: [
        { firstName: { $regex: /^TestUser/ } },
        { firstName: { $regex: /^MegaTest/ } },
        { firstName: { $regex: /^UltraTest/ } }
      ]
    });
    console.log('✅ Eski test foydalanuvchilari o\'chirildi');
    
    // Testni topish
    const test = await Test.findOne({ isActive: true });
    if (!test) {
      console.log('❌ Faol test topilmadi');
      return;
    }
    
    console.log(`📝 Test: ${test.title}`);
    console.log(`⏱ Vaqt: ${test.timeLimit} daqiqa`);
    console.log(`❓ Savollar: ${test.questions.length} ta\n`);
    
    // 50 ta foydalanuvchi yaratish (unique telegramId bilan)
    console.log('👥 50 ta foydalanuvchi yaratilmoqda...');
    const users = [];
    const baseTime = Date.now();
    
    for (let i = 1; i <= 50; i++) {
      const user = new User({
        telegramId: baseTime + i, // Unique ID uchun timestamp + index
        firstName: `TestUser${i}`,
        lastName: `User${i}`,
        phoneNumber: `+998901234${String(i).padStart(3, '0')}`,
        isAdmin: false
      });
      users.push(user);
    }
    
    await User.insertMany(users);
    console.log(`✅ ${users.length} ta foydalanuvchi yaratildi!\n`);
    
    // Test timerini boshlash
    test.startTime = new Date();
    test.isTimerActive = true;
    await test.save();
    
    console.log('🚀 CONCURRENCY TEST BOSHLADI!');
    console.log('=' .repeat(50));
    
    const startTime = Date.now();
    const promises = [];
    
    // Har bir foydalanuvchi uchun parallel test yechish
    users.forEach((user, index) => {
      const promise = simulateUserTest(user, test, index);
      promises.push(promise);
    });
    
    // Barcha foydalanuvchilar test yechishini kutish
    const results = await Promise.all(promises);
    
    const endTime = Date.now();
    const totalTime = endTime - startTime;
    
    console.log(`\n🎉 CONCURRENCY TEST YAKUNLANDI!`);
    console.log(`⏱ Jami vaqt: ${totalTime}ms`);
    console.log(`📊 O'rtacha vaqt/foydalanuvchi: ${Math.round(totalTime / users.length)}ms`);
    console.log(`🚀 Parallel processing: ${users.length} foydalanuvchi bir vaqtda`);
    
    // Natijalarni tekshirish
    const successCount = results.filter(r => r === true).length;
    const failureCount = results.filter(r => r === false).length;
    
    console.log(`\n📊 NATIJALAR:`);
    console.log(`✅ Muvaffaqiyatli: ${successCount}/${users.length} foydalanuvchi`);
    console.log(`❌ Muvaffaqiyatsiz: ${failureCount}/${users.length} foydalanuvchi`);
    console.log(`📈 Muvaffaqiyat darajasi: ${Math.round((successCount / users.length) * 100)}%`);
    
    // Database connection pool analysis
    const connectionState = mongoose.connection.readyState;
    console.log(`\n🔗 Database connection state: ${connectionState} (0=disconnected, 1=connected, 2=connecting, 3=disconnecting)`);
    
    // Memory usage analysis
    const memUsage = process.memoryUsage();
    console.log(`\n💾 MEMORY USAGE:`);
    console.log(`   RSS: ${Math.round(memUsage.rss / 1024 / 1024)} MB`);
    console.log(`   Heap Used: ${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`);
    console.log(`   Heap Total: ${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`);
    
    // Performance baholash
    console.log(`\n🏆 PERFORMANCE BAHOLASH:`);
    if (successCount === users.length) {
      console.log(`✅ AJOYIB! Bot ${users.length} ta foydalanuvchi bilan ishlay oladi!`);
    } else if (successCount >= users.length * 0.95) {
      console.log(`✅ YAXSHI! Bot ${users.length} ta foydalanuvchidan ${successCount} tasi bilan ishlay oladi!`);
    } else {
      console.log(`⚠️  Bot ${users.length} ta foydalanuvchidan faqat ${successCount} tasi bilan ishlay oladi.`);
    }
    
    // Potential issues analysis
    console.log(`\n🔍 POTENTIAL CONCURRENCY ISSUES:`);
    
    if (failureCount > 0) {
      console.log(`❌ ${failureCount} ta foydalanuvchi test yecha olmadi`);
      console.log(`   - Bu database connection pool limiti yoki timeout muammosi bo'lishi mumkin`);
    }
    
    if (totalTime > 5000) {
      console.log(`⚠️  Test yechish vaqti juda uzoq: ${totalTime}ms`);
      console.log(`   - Database query optimization kerak bo'lishi mumkin`);
    }
    
    if (memUsage.heapUsed > 50 * 1024 * 1024) {
      console.log(`⚠️  Memory usage juda yuqori: ${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`);
      console.log(`   - Memory leak yoki inefficient data handling bo'lishi mumkin`);
    }
    
    // Database connection pool settings
    console.log(`\n🔧 DATABASE CONNECTION POOL SETTINGS:`);
    console.log(`   Max Pool Size: ${mongoose.connection.db.serverConfig.s.pool.maxPoolSize || 'default'}`);
    console.log(`   Min Pool Size: ${mongoose.connection.db.serverConfig.s.pool.minPoolSize || 'default'}`);
    console.log(`   Max Idle Time: ${mongoose.connection.db.serverConfig.s.pool.maxIdleTimeMS || 'default'}ms`);
    
    console.log(`\n✅ CONCURRENCY ANALYSIS YAKUNLANDI!`);
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Concurrency analysis xatoligi:', error);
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
    
    if ((userIndex + 1) % 10 === 0) {
      console.log(`✅ ${userIndex + 1} foydalanuvchi test yechdi (parallel)`);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Foydalanuvchi ${user.firstName} test yecha olmadi:`, error.message);
    return false;
  }
}

cleanConcurrencyTest();
