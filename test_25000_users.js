const mongoose = require('mongoose');
const Test = require('./models/Test');
const User = require('./models/User');
require('dotenv').config();

async function test25000Users() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/testbot', {
      maxPoolSize: 500,
      minPoolSize: 50,
      maxIdleTimeMS: 60000,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 60000,
    });
    
    console.log('🔥 25,000 FOYDALANUVCHI TEST BOSHLADI!');
    console.log('=' .repeat(60));
    
    // Testni topish
    const test = await Test.findOne({ isActive: true });
    if (!test) {
      console.log('❌ Faol test topilmadi');
      return;
    }
    
    console.log(`📝 Test: ${test.title}`);
    console.log(`⏱ Vaqt: ${test.timeLimit} daqiqa`);
    console.log(`❓ Savollar: ${test.questions.length} ta\n`);
    
    // Eski test foydalanuvchilarini o'chirish
    await User.deleteMany({ 
      $or: [
        { firstName: { $regex: /^TestUser/ } },
        { firstName: { $regex: /^MegaTest/ } },
        { firstName: { $regex: /^UltraTest/ } }
      ]
    });
    console.log('✅ Eski test foydalanuvchilari o\'chirildi');
    
    // 25,000 ta foydalanuvchi yaratish
    console.log('👥 25,000 ta foydalanuvchi yaratilmoqda...');
    const startCreateTime = Date.now();
    
    const users = [];
    const batchSize = 1000; // Har safar 1000 ta yaratish
    const totalBatches = 25; // 25,000 / 1000 = 25 batch
    
    for (let batch = 0; batch < totalBatches; batch++) {
      const batchUsers = [];
      
      for (let i = 0; i < batchSize; i++) {
        const userIndex = batch * batchSize + i + 1;
        const user = new User({
          telegramId: 4000000 + userIndex,
          firstName: `TestUser${userIndex}`,
          lastName: `User${userIndex}`,
          phoneNumber: `+998901234${String(userIndex).padStart(5, '0')}`,
          isAdmin: false
        });
        batchUsers.push(user);
      }
      
      await User.insertMany(batchUsers);
      users.push(...batchUsers);
      
      console.log(`✅ Batch ${batch + 1}/${totalBatches}: ${batchUsers.length} foydalanuvchi yaratildi (${users.length}/${25000})`);
      
      // Memory cleanup har 5 batch'dan keyin
      if (batch % 5 === 0 && batch > 0) {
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
    
    console.log('🚀 25,000 FOYDALANUVCHI TEST BOSHLADI!');
    console.log('=' .repeat(60));
    
    const startTestTime = Date.now();
    
    // Bosqichma-bosqich test yechish (memory va performance uchun)
    const testBatchSize = 500; // Har safar 500 ta foydalanuvchi
    let totalProcessed = 0;
    const totalTestBatches = Math.ceil(users.length / testBatchSize);
    let successCount = 0;
    let failureCount = 0;
    
    for (let batch = 0; batch < totalTestBatches; batch++) {
      const batchStart = batch * testBatchSize;
      const batchEnd = Math.min(batchStart + testBatchSize, users.length);
      const batchUsers = users.slice(batchStart, batchEnd);
      
      console.log(`\n🔄 Batch ${batch + 1}/${totalTestBatches}: ${batchUsers.length} foydalanuvchi test yechmoqda...`);
      
      const batchPromises = batchUsers.map((user, index) => 
        simulateUserTest(user, test, totalProcessed + index)
      );
      
      const batchResults = await Promise.all(batchPromises);
      totalProcessed += batchUsers.length;
      
      // Success/failure count
      const batchSuccess = batchResults.filter(r => r === true).length;
      const batchFailure = batchResults.filter(r => r === false).length;
      successCount += batchSuccess;
      failureCount += batchFailure;
      
      console.log(`✅ ${totalProcessed}/${users.length} foydalanuvchi test yechdi (Success: ${batchSuccess}, Failure: ${batchFailure})`);
      
      // Memory cleanup har 10 batch'dan keyin
      if (batch % 10 === 0 && batch > 0) {
        if (global.gc) {
          global.gc();
        }
        console.log(`🧹 Memory cleanup (${batch + 1}/${totalTestBatches})`);
      }
      
      // Progress ko'rsatish
      const progress = Math.round((totalProcessed / users.length) * 100);
      console.log(`📊 Progress: ${progress}%`);
      
      // Performance monitoring
      const memUsage = process.memoryUsage();
      const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
      console.log(`💾 Memory usage: ${heapUsedMB}MB`);
      
      // Agar memory juda ko'p bo'lsa, to'xtatish
      if (heapUsedMB > 2000) { // 2GB
        console.warn(`⚠️ High memory usage: ${heapUsedMB}MB, stopping test`);
        break;
      }
    }
    
    const testTime = Date.now() - startTestTime;
    
    console.log('\n' + '=' .repeat(60));
    console.log('🎉 25,000 FOYDALANUVCHI TEST YAKUNLANDI!');
    console.log('=' .repeat(60));
    
    console.log(`📊 STATISTIKA:`);
    console.log(`👥 Jami foydalanuvchilar: ${totalProcessed}`);
    console.log(`⏱ Test yechish vaqti: ${testTime}ms`);
    console.log(`📈 O'rtacha vaqt/foydalanuvchi: ${Math.round(testTime / totalProcessed)}ms`);
    console.log(`🚀 Throughput: ${Math.round(totalProcessed / (testTime / 1000))} foydalanuvchi/sekund`);
    
    console.log(`\n📊 NATIJALAR:`);
    console.log(`✅ Muvaffaqiyatli: ${successCount}/${totalProcessed} foydalanuvchi`);
    console.log(`❌ Muvaffaqiyatsiz: ${failureCount}/${totalProcessed} foydalanuvchi`);
    console.log(`📈 Muvaffaqiyat darajasi: ${Math.round((successCount / totalProcessed) * 100)}%`);
    
    // Memory usage
    const memUsage = process.memoryUsage();
    console.log(`\n💾 FINAL MEMORY USAGE:`);
    console.log(`   RSS: ${Math.round(memUsage.rss / 1024 / 1024)} MB`);
    console.log(`   Heap Used: ${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`);
    console.log(`   Heap Total: ${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`);
    
    // Performance baholash
    console.log(`\n🏆 PERFORMANCE BAHOLASH:`);
    if (successCount >= totalProcessed * 0.95) {
      console.log(`✅ AJOYIB! Bot ${totalProcessed} ta foydalanuvchi bilan ishlay oladi!`);
    } else if (successCount >= totalProcessed * 0.90) {
      console.log(`✅ YAXSHI! Bot ${totalProcessed} ta foydalanuvchidan ${successCount} tasi bilan ishlay oladi!`);
    } else if (successCount >= totalProcessed * 0.80) {
      console.log(`⚠️  Bot ${totalProcessed} ta foydalanuvchidan ${successCount} tasi bilan ishlay oladi.`);
    } else {
      console.log(`❌ Bot ${totalProcessed} ta foydalanuvchidan faqat ${successCount} tasi bilan ishlay oladi.`);
    }
    
    console.log('\n' + '=' .repeat(60));
    console.log('✅ 25,000 FOYDALANUVCHI TEST YAKUNLANDI!');
    console.log('=' .repeat(60));
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ 25,000 foydalanuvchi test xatoligi:', error);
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

test25000Users();
