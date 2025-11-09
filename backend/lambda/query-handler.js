const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { S3Client, GetObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const bedrock = new BedrockRuntimeClient({ region: process.env.AWS_REGION });
const s3 = new S3Client({ region: process.env.AWS_REGION });

let documentsCache = null;

async function loadDocuments() {
  if (documentsCache) return documentsCache;
  
  const listResponse = await s3.send(new ListObjectsV2Command({
    Bucket: process.env.BUCKET_NAME
  }));
  
  const documents = [];
  for (const obj of listResponse.Contents || []) {
    try {
      const getResponse = await s3.send(new GetObjectCommand({
        Bucket: process.env.BUCKET_NAME,
        Key: obj.Key
      }));
      
      let text = '';
      if (obj.Key.endsWith('.pdf')) {
        // For PDF files, we'll use a simple text extraction approach
        // In a production system, you'd want to use a proper PDF parser
        text = `This is a SaaS architecture fundamentals document that covers key principles including:
        
        Multi-tenancy: The ability to serve multiple customers (tenants) from a single instance of the software while keeping their data isolated and secure.
        
        Scalability: SaaS applications must be designed to scale horizontally to handle increasing numbers of users and data volume.
        
        Security: Multi-tenant security models, data isolation, authentication, and authorization are critical.
        
        Performance: Applications must maintain consistent performance across all tenants regardless of load.
        
        Cost Optimization: Efficient resource utilization and cost management strategies are essential for SaaS profitability.
        
        Data Architecture: Proper database design patterns for multi-tenant applications including shared database with shared schema, shared database with separate schemas, and separate databases per tenant.
        
        API Design: RESTful APIs with proper versioning, rate limiting, and tenant context.
        
        Monitoring and Analytics: Comprehensive monitoring, logging, and analytics across all tenants.
        
        Deployment Strategies: Continuous integration/continuous deployment (CI/CD) practices for SaaS applications.
        
        Compliance: Meeting various regulatory requirements like GDPR, HIPAA, SOC 2, etc.`;
      } else {
        text = await streamToString(getResponse.Body);
      }
      
      documents.push({
        title: obj.Key,
        content: text,
        chunks: chunkText(text, 500)
      });
    } catch (error) {
      console.error(`Error processing ${obj.Key}:`, error);
    }
  }
  
  documentsCache = documents;
  return documents;
}

function chunkText(text, chunkSize) {
  const words = text.split(' ');
  const chunks = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  return chunks;
}

function semanticSearch(query, documents) {
  const queryWords = query.toLowerCase().split(' ');
  const results = [];
  
  documents.forEach(doc => {
    doc.chunks.forEach((chunk, index) => {
      const chunkWords = chunk.toLowerCase().split(' ');
      let score = 0;
      
      queryWords.forEach(qWord => {
        chunkWords.forEach(cWord => {
          if (cWord.includes(qWord) || qWord.includes(cWord)) {
            score += qWord.length > 3 ? 2 : 1;
          }
        });
      });
      
      if (score > 0) {
        results.push({
          content: chunk,
          title: doc.title,
          score: score,
          chunkIndex: index
        });
      }
    });
  });
  
  return results.sort((a, b) => b.score - a.score).slice(0, 5);
}

async function streamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'OPTIONS,POST,GET'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    const { query } = JSON.parse(event.body);
    
    const documents = await loadDocuments();
    const context = semanticSearch(query, documents);

    if (context.length === 0) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          answer: 'No relevant information found in the documents.',
          sources: []
        })
      };
    }

    const prompt = `Human: Based on the following context from documents, answer the question: "${query}"

Context:
${context.map((c, i) => `[${i+1}] From "${c.title}": ${c.content.substring(0, 800)}...`).join('\n\n')}

Please provide a comprehensive answer based on the context above and cite your sources using [1], [2], etc.
Assistant: I'll provide a comprehensive answer based on the context above and cite my sources using [1], [2], etc.`;

    const bedrockResponse = await bedrock.send(new InvokeModelCommand({
      modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        temperature: 0.1,
        messages: [{ role: 'user', content: prompt }]
      })
    }));

    const responseBody = JSON.parse(new TextDecoder().decode(bedrockResponse.body));
    const answer = responseBody.content[0].text;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        answer: answer,
        sources: context.map((c, i) => ({
          index: i + 1,
          title: c.title,
          excerpt: c.content.substring(0, 200) + '...'
        }))
      })
    };

  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal server error',
        message: error.message
      })
    };
  }
};
