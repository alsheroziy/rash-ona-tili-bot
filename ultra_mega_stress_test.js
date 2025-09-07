const mongoose = require('mongoose');
const Test = require('./models/Test');
const User = require('./models/User');

async function ultraMegaStressTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/testbot');
    
    console.log('🔥🔥🔥 ULTRA MEGA STRESS TEST - 100,000 FOYDALANUVCHI BILAN! 🔥🔥🔥');
    console.log('=' .repeat(80));
    
    // Testni topish
    const test = await Test.findOne({ isActive: true });
    if (!test) {
      console.log('❌ Faol test topilmadi');
      return;
    }
    
    console.log(`📝 Test: ${test.title}`);
    console.log(`⏱ Vaqt: ${test.timeLimit} daqiqa`);
    console.log(`❓ Savollar: ${test.questions.length} ta\n`);
    
    // 100,000 ta foydalanuvchi yaratish
    console.log('👥 100,000 ta foydalanuvchi yaratilmoqda...');
    console.log('⚠️  Bu juda katta test, sabr qiling...\n');
    
    const startCreateTime = Date.now();
    
    const users = [];
    const batchSize = 2000; // Har safar 2000 ta yaratish (memory uchun)
    const totalBatches = 50; // 100,000 / 2000 = 50 batch
    
    for (let batch = 0; batch < totalBatches; batch++) {
      const batchUsers = [];
      
      for (let i = 0; i < batchSize; i++) {
        const userIndex = batch * batchSize + i + 1;
        const user = new User({
          telegramId: 3000000 + userIndex,
          firstName: `UltraTest${userIndex}`,
          lastName: `User${userIndex}`,
          phoneNumber: `+998901234${String(userIndex).padStart(5, '0')}`,
          isAdmin: false
        });
        batchUsers.push(user);
      }
      
      await User.insertMany(batchUsers);
      users.push(...batchUsers);
      
      console.log(`✅ Batch ${batch + 1}/${totalBatches}: ${batchUsers.length} foydalanuvchi yaratildi (${users.length}/${100000})`);
      
      // Memory cleanup har 10 batch'dan keyin
      if (batch % 10 === 0 && batch > 0) {
        if (global.gc) {
          global.gc();
        }
        console.log(`🧹 Memory cleanup (${batch + 1}/${totalBatches})`);
      }
    }
    
    const createTime = Date.now() - startCreateTime;
    console.log(`\n🎉 ${users.length} ta foydalanuvchi yaratildi!`);
    console.log(`⏱ Yaratish vaqti: ${createTime}ms`);
    console.log(`📊 O'rtacha vaqt/foydalanuvchi: ${Math.round(createTime / users.length)}ms\n`);
    
    // Test timerini boshlash
    test.startTime = new Date();
    test.isTimerActive = true;
    await test.save();
    
    console.log('🚀 ULTRA MEGA STRESS TEST BOSHLADI!');
    console.log('=' .repeat(80));
    
    const startTestTime = Date.now();
    
    // Bosqichma-bosqich test yechish (memory va performance uchun)
    const testBatchSize = 1000; // Har safar 1000 ta foydalanuvchi
    let totalProcessed = 0;
    const totalTestBatches = Math.ceil(users.length / testBatchSize);
    
    for (let batch = 0; batch < totalTestBatches; batch++) {
      const batchStart = batch * testBatchSize;
      const batchEnd = Math.min(batchStart + testBatchSize, users.length);
      const batchUsers = users.slice(batchStart, batchEnd);
      
      console.log(`\n🔄 Batch ${batch + 1}/${totalTestBatches}: ${batchUsers.length} foydalanuvchi test yechmoqda...`);
      
      const batchPromises = batchUsers.map((user, index) => 
        simulateUserTest(user, test, totalProcessed + index)
      );
      
      await Promise.all(batchPromises);
      totalProcessed += batchUsers.length;
      
      console.log(`✅ ${totalProcessed}/${users.length} foydalanuvchi test yechdi`);
      
      // Memory cleanup har 20 batch'dan keyin
      if (batch % 20 === 0 && batch > 0) {
        if (global.gc) {
          global.gc();
        }
        console.log(`🧹 Memory cleanup (${batch + 1}/${totalTestBatches})`);
      }
      
      // Progress ko'rsatish
      const progress = Math.round((totalProcessed / users.length) * 100);
      console.log(`📊 Progress: ${progress}%`);
    }
    
    const testTime = Date.now() - startTestTime;
    
    console.log('\n' + '=' .repeat(80));
    console.log('🎉 ULTRA MEGA STRESS TEST YAKUNLANDI!');
    console.log('=' .repeat(80));
    
    console.log(`📊 STATISTIKA:`);
    console.log(`👥 Jami foydalanuvchilar: ${users.length}`);
    console.log(`⏱ Test yechish vaqti: ${testTime}ms`);
    console.log(`📈 O'rtacha vaqt/foydalanuvchi: ${Math.round(testTime / users.length)}ms`);
    console.log(`🚀 Throughput: ${Math.round(users.length / (testTime / 1000))} foydalanuvchi/sekund`);
    
    // Natijalarni tekshirish
    console.log('\n📊 Natijalarni tekshirilmoqda...');
    const updatedUsers = await User.find({ 
      isAdmin: false, 
      'testResults.testId': test._id 
    });
    
    console.log(`\n📊 NATIJALAR:`);
    console.log(`✅ Muvaffaqiyatli: ${updatedUsers.length}/${users.length} foydalanuvchi`);
    console.log(`📈 Muvaffaqiyat darajasi: ${Math.round((updatedUsers.length / users.length) * 100)}%`);
    
    // Baholar taqsimoti
    const gradeCounts = { 'A+': 0, 'B+': 0, 'C+': 0, 'F': 0 };
    let totalScore = 0;
    
    updatedUsers.forEach(user => {
      const result = user.testResults[user.testResults.length - 1];
      if (result) {
        totalScore += result.percentage;
        gradeCounts[result.grade] = (gradeCounts[result.grade] || 0) + 1;
      }
    });
    
    const averageScore = updatedUsers.length > 0 ? Math.round(totalScore / updatedUsers.length) : 0;
    
    console.log(`\n📈 BAHOLAR TAQSIMOTI:`);
    console.log(`   A+: ${gradeCounts['A+']} ta`);
    console.log(`   B+: ${gradeCounts['B+']} ta`);
    console.log(`   C+: ${gradeCounts['C+']} ta`);
    console.log(`   F: ${gradeCounts['F']} ta`);
    console.log(`📊 O'rtacha ball: ${averageScore}%`);
    
    // Performance baholash
    console.log(`\n🏆 PERFORMANCE BAHOLASH:`);
    if (updatedUsers.length === users.length) {
      console.log(`✅ AJOYIB! Bot ${users.length} ta foydalanuvchi bilan ishlay oladi!`);
    } else if (updatedUsers.length >= users.length * 0.95) {
      console.log(`✅ YAXSHI! Bot ${users.length} ta foydalanuvchidan ${updatedUsers.length} tasi bilan ishlay oladi!`);
    } else if (updatedUsers.length >= users.length * 0.90) {
      console.log(`⚠️  Bot ${users.length} ta foydalanuvchidan ${updatedUsers.length} tasi bilan ishlay oladi.`);
    } else {
      console.log(`❌ Bot ${users.length} ta foydalanuvchidan faqat ${updatedUsers.length} tasi bilan ishlay oladi.`);
    }
    
    // Memory usage
    const memUsage = process.memoryUsage();
    console.log(`\n💾 MEMORY USAGE:`);
    console.log(`   RSS: ${Math.round(memUsage.rss / 1024 / 1024)} MB`);
    console.log(`   Heap Used: ${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`);
    console.log(`   Heap Total: ${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`);
    
    console.log('\n' + '=' .repeat(80));
    console.log('✅ ULTRA MEGA STRESS TEST YAKUNLANDI!');
    console.log('=' .repeat(80));
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Ultra mega stress test xatoligi:', error);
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
    
    return true;
  } catch (error) {
    console.error(`❌ Foydalanuvchi ${user.firstName} test yecha olmadi:`, error.message);
    return false;
  }
}

ultraMegaStressTest();
