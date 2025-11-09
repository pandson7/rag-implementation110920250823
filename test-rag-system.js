const axios = require('axios');

const API_URL = 'https://60pxxt0wkf.execute-api.us-east-1.amazonaws.com/prod';

const testQuestions = [
  "What are the key principles of SaaS architecture?",
  "How does multi-tenancy work in cloud applications?",
  "What are the security considerations for SaaS platforms?",
  "Explain the scalability patterns mentioned in the documents",
  "What are the cost optimization strategies discussed?"
];

async function testRAGSystem() {
  console.log('🚀 Testing RAG System End-to-End\n');
  
  let passedTests = 0;
  let totalTests = testQuestions.length;
  
  for (let i = 0; i < testQuestions.length; i++) {
    const question = testQuestions[i];
    console.log(`📝 Test ${i + 1}: ${question}`);
    
    try {
      const startTime = Date.now();
      const response = await axios.post(`${API_URL}/query`, {
        query: question
      });
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      if (response.data.answer && response.data.answer !== 'No relevant information found in the documents.') {
        console.log(`✅ PASS - Response time: ${responseTime}ms`);
        console.log(`📄 Answer: ${response.data.answer.substring(0, 150)}...`);
        console.log(`📚 Sources: ${response.data.sources.length} source(s) cited\n`);
        passedTests++;
      } else {
        console.log(`❌ FAIL - No relevant information found\n`);
      }
    } catch (error) {
      console.log(`❌ FAIL - Error: ${error.message}\n`);
    }
  }
  
  console.log(`\n📊 Test Results: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 All tests passed! RAG system is working correctly.');
  } else {
    console.log('⚠️  Some tests failed. Please check the system configuration.');
  }
  
  // Test frontend accessibility
  console.log('\n🌐 Testing Frontend Accessibility...');
  try {
    const frontendResponse = await axios.get('http://localhost:3000');
    if (frontendResponse.status === 200) {
      console.log('✅ Frontend is accessible at http://localhost:3000');
    }
  } catch (error) {
    console.log('❌ Frontend is not accessible');
  }
}

testRAGSystem().catch(console.error);
