"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagImplementationStack110920250823 = void 0;
const cdk = __importStar(require("aws-cdk-lib"));
const s3 = __importStar(require("aws-cdk-lib/aws-s3"));
const lambda = __importStar(require("aws-cdk-lib/aws-lambda"));
const iam = __importStar(require("aws-cdk-lib/aws-iam"));
class RagImplementationStack110920250823 extends cdk.Stack {
    constructor(scope, id, props) {
        super(scope, id, props);
        const suffix = '110920250823';
        // S3 bucket for document storage
        const documentBucket = new s3.Bucket(this, `DocumentBucket${suffix}`, {
            bucketName: `rag-documents-${suffix}`,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
            cors: [{
                    allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST],
                    allowedOrigins: ['*'],
                    allowedHeaders: ['*'],
                }],
        });
        // Lambda execution role
        const lambdaRole = new iam.Role(this, `LambdaRole${suffix}`, {
            assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
            managedPolicies: [
                iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
            ],
            inlinePolicies: {
                BedrockAccess: new iam.PolicyDocument({
                    statements: [
                        new iam.PolicyStatement({
                            effect: iam.Effect.ALLOW,
                            actions: ['bedrock:InvokeModel'],
                            resources: ['arn:aws:bedrock:*:*:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0'],
                        }),
                    ],
                }),
                S3Access: new iam.PolicyDocument({
                    statements: [
                        new iam.PolicyStatement({
                            effect: iam.Effect.ALLOW,
                            actions: ['s3:GetObject', 's3:PutObject', 's3:ListBucket'],
                            resources: [documentBucket.bucketArn, `${documentBucket.bucketArn}/*`],
                        }),
                    ],
                }),
                TextractAccess: new iam.PolicyDocument({
                    statements: [
                        new iam.PolicyStatement({
                            effect: iam.Effect.ALLOW,
                            actions: ['textract:DetectDocumentText'],
                            resources: ['*'],
                        }),
                    ],
                }),
            },
        });
        // Query processing Lambda function
        const queryFunction = new lambda.Function(this, `QueryFunction${suffix}`, {
            functionName: `rag-query-${suffix}`,
            runtime: lambda.Runtime.NODEJS_22_X,
            handler: 'index.handler',
            timeout: cdk.Duration.seconds(30),
            memorySize: 1024,
            role: lambdaRole,
            environment: {
                BUCKET_NAME: documentBucket.bucketName,
            },
            code: lambda.Code.fromInline(`
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { S3Client, GetObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { TextractClient, DetectDocumentTextCommand } = require('@aws-sdk/client-textract');

const bedrock = new BedrockRuntimeClient({ region: process.env.AWS_REGION });
const s3 = new S3Client({ region: process.env.AWS_REGION });
const textract = new TextractClient({ region: process.env.AWS_REGION });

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
        const buffer = await streamToBuffer(getResponse.Body);
        const textractResponse = await textract.send(new DetectDocumentTextCommand({
          Document: { Bytes: buffer }
        }));
        text = textractResponse.Blocks
          ?.filter(block => block.BlockType === 'LINE')
          ?.map(block => block.Text)
          ?.join(' ') || '';
      } else {
        text = await streamToString(getResponse.Body);
      }
      
      documents.push({
        title: obj.Key,
        content: text,
        chunks: chunkText(text, 500)
      });
    } catch (error) {
      console.error(\`Error processing \${obj.Key}:\`, error);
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

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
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

    const prompt = \`Human: Based on the following context from documents, answer the question: "\${query}"

Context:
\${context.map((c, i) => \`[\${i+1}] From "\${c.title}": \${c.content.substring(0, 800)}...\`).join('\\n\\n')}

Please provide a comprehensive answer based on the context above and cite your sources using [1], [2], etc.

            )
        });
    }
}
exports.RagImplementationStack110920250823 = RagImplementationStack110920250823;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYmFja2VuZC1zdGFjay5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbImJhY2tlbmQtc3RhY2sudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQSxpREFBbUM7QUFDbkMsdURBQXlDO0FBQ3pDLCtEQUFpRDtBQUVqRCx5REFBMkM7QUFHM0MsTUFBYSxrQ0FBbUMsU0FBUSxHQUFHLENBQUMsS0FBSztJQUMvRCxZQUFZLEtBQWdCLEVBQUUsRUFBVSxFQUFFLEtBQXNCO1FBQzlELEtBQUssQ0FBQyxLQUFLLEVBQUUsRUFBRSxFQUFFLEtBQUssQ0FBQyxDQUFDO1FBRXhCLE1BQU0sTUFBTSxHQUFHLGNBQWMsQ0FBQztRQUU5QixpQ0FBaUM7UUFDakMsTUFBTSxjQUFjLEdBQUcsSUFBSSxFQUFFLENBQUMsTUFBTSxDQUFDLElBQUksRUFBRSxpQkFBaUIsTUFBTSxFQUFFLEVBQUU7WUFDcEUsVUFBVSxFQUFFLGlCQUFpQixNQUFNLEVBQUU7WUFDckMsYUFBYSxFQUFFLEdBQUcsQ0FBQyxhQUFhLENBQUMsT0FBTztZQUN4QyxpQkFBaUIsRUFBRSxJQUFJO1lBQ3ZCLElBQUksRUFBRSxDQUFDO29CQUNMLGNBQWMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxXQUFXLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxXQUFXLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxXQUFXLENBQUMsSUFBSSxDQUFDO29CQUM3RSxjQUFjLEVBQUUsQ0FBQyxHQUFHLENBQUM7b0JBQ3JCLGNBQWMsRUFBRSxDQUFDLEdBQUcsQ0FBQztpQkFDdEIsQ0FBQztTQUNILENBQUMsQ0FBQztRQUVILHdCQUF3QjtRQUN4QixNQUFNLFVBQVUsR0FBRyxJQUFJLEdBQUcsQ0FBQyxJQUFJLENBQUMsSUFBSSxFQUFFLGFBQWEsTUFBTSxFQUFFLEVBQUU7WUFDM0QsU0FBUyxFQUFFLElBQUksR0FBRyxDQUFDLGdCQUFnQixDQUFDLHNCQUFzQixDQUFDO1lBQzNELGVBQWUsRUFBRTtnQkFDZixHQUFHLENBQUMsYUFBYSxDQUFDLHdCQUF3QixDQUFDLDBDQUEwQyxDQUFDO2FBQ3ZGO1lBQ0QsY0FBYyxFQUFFO2dCQUNkLGFBQWEsRUFBRSxJQUFJLEdBQUcsQ0FBQyxjQUFjLENBQUM7b0JBQ3BDLFVBQVUsRUFBRTt3QkFDVixJQUFJLEdBQUcsQ0FBQyxlQUFlLENBQUM7NEJBQ3RCLE1BQU0sRUFBRSxHQUFHLENBQUMsTUFBTSxDQUFDLEtBQUs7NEJBQ3hCLE9BQU8sRUFBRSxDQUFDLHFCQUFxQixDQUFDOzRCQUNoQyxTQUFTLEVBQUUsQ0FBQyxzRkFBc0YsQ0FBQzt5QkFDcEcsQ0FBQztxQkFDSDtpQkFDRixDQUFDO2dCQUNGLFFBQVEsRUFBRSxJQUFJLEdBQUcsQ0FBQyxjQUFjLENBQUM7b0JBQy9CLFVBQVUsRUFBRTt3QkFDVixJQUFJLEdBQUcsQ0FBQyxlQUFlLENBQUM7NEJBQ3RCLE1BQU0sRUFBRSxHQUFHLENBQUMsTUFBTSxDQUFDLEtBQUs7NEJBQ3hCLE9BQU8sRUFBRSxDQUFDLGNBQWMsRUFBRSxjQUFjLEVBQUUsZUFBZSxDQUFDOzRCQUMxRCxTQUFTLEVBQUUsQ0FBQyxjQUFjLENBQUMsU0FBUyxFQUFFLEdBQUcsY0FBYyxDQUFDLFNBQVMsSUFBSSxDQUFDO3lCQUN2RSxDQUFDO3FCQUNIO2lCQUNGLENBQUM7Z0JBQ0YsY0FBYyxFQUFFLElBQUksR0FBRyxDQUFDLGNBQWMsQ0FBQztvQkFDckMsVUFBVSxFQUFFO3dCQUNWLElBQUksR0FBRyxDQUFDLGVBQWUsQ0FBQzs0QkFDdEIsTUFBTSxFQUFFLEdBQUcsQ0FBQyxNQUFNLENBQUMsS0FBSzs0QkFDeEIsT0FBTyxFQUFFLENBQUMsNkJBQTZCLENBQUM7NEJBQ3hDLFNBQVMsRUFBRSxDQUFDLEdBQUcsQ0FBQzt5QkFDakIsQ0FBQztxQkFDSDtpQkFDRixDQUFDO2FBQ0g7U0FDRixDQUFDLENBQUM7UUFFSCxtQ0FBbUM7UUFDbkMsTUFBTSxhQUFhLEdBQUcsSUFBSSxNQUFNLENBQUMsUUFBUSxDQUFDLElBQUksRUFBRSxnQkFBZ0IsTUFBTSxFQUFFLEVBQUU7WUFDeEUsWUFBWSxFQUFFLGFBQWEsTUFBTSxFQUFFO1lBQ25DLE9BQU8sRUFBRSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVc7WUFDbkMsT0FBTyxFQUFFLGVBQWU7WUFDeEIsT0FBTyxFQUFFLEdBQUcsQ0FBQyxRQUFRLENBQUMsT0FBTyxDQUFDLEVBQUUsQ0FBQztZQUNqQyxVQUFVLEVBQUUsSUFBSTtZQUNoQixJQUFJLEVBQUUsVUFBVTtZQUNoQixXQUFXLEVBQUU7Z0JBQ1gsV0FBVyxFQUFFLGNBQWMsQ0FBQyxVQUFVO2FBQ3ZDO1lBQ0QsSUFBSSxFQUFFLE1BQU0sQ0FBQyxJQUFJLENBQUMsVUFBVSxDQUFDOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O1lBaUpuQyxDQUFBO1NBQUEsQ0FBQSxDQUFBO0lBQUEsQ0FBQyxBQUFEO0NBQUE7QUFuTkEsZ0ZBbU5BIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0ICogYXMgY2RrIGZyb20gJ2F3cy1jZGstbGliJztcbmltcG9ydCAqIGFzIHMzIGZyb20gJ2F3cy1jZGstbGliL2F3cy1zMyc7XG5pbXBvcnQgKiBhcyBsYW1iZGEgZnJvbSAnYXdzLWNkay1saWIvYXdzLWxhbWJkYSc7XG5pbXBvcnQgKiBhcyBhcGlnYXRld2F5IGZyb20gJ2F3cy1jZGstbGliL2F3cy1hcGlnYXRld2F5JztcbmltcG9ydCAqIGFzIGlhbSBmcm9tICdhd3MtY2RrLWxpYi9hd3MtaWFtJztcbmltcG9ydCB7IENvbnN0cnVjdCB9IGZyb20gJ2NvbnN0cnVjdHMnO1xuXG5leHBvcnQgY2xhc3MgUmFnSW1wbGVtZW50YXRpb25TdGFjazExMDkyMDI1MDgyMyBleHRlbmRzIGNkay5TdGFjayB7XG4gIGNvbnN0cnVjdG9yKHNjb3BlOiBDb25zdHJ1Y3QsIGlkOiBzdHJpbmcsIHByb3BzPzogY2RrLlN0YWNrUHJvcHMpIHtcbiAgICBzdXBlcihzY29wZSwgaWQsIHByb3BzKTtcblxuICAgIGNvbnN0IHN1ZmZpeCA9ICcxMTA5MjAyNTA4MjMnO1xuXG4gICAgLy8gUzMgYnVja2V0IGZvciBkb2N1bWVudCBzdG9yYWdlXG4gICAgY29uc3QgZG9jdW1lbnRCdWNrZXQgPSBuZXcgczMuQnVja2V0KHRoaXMsIGBEb2N1bWVudEJ1Y2tldCR7c3VmZml4fWAsIHtcbiAgICAgIGJ1Y2tldE5hbWU6IGByYWctZG9jdW1lbnRzLSR7c3VmZml4fWAsXG4gICAgICByZW1vdmFsUG9saWN5OiBjZGsuUmVtb3ZhbFBvbGljeS5ERVNUUk9ZLFxuICAgICAgYXV0b0RlbGV0ZU9iamVjdHM6IHRydWUsXG4gICAgICBjb3JzOiBbe1xuICAgICAgICBhbGxvd2VkTWV0aG9kczogW3MzLkh0dHBNZXRob2RzLkdFVCwgczMuSHR0cE1ldGhvZHMuUFVULCBzMy5IdHRwTWV0aG9kcy5QT1NUXSxcbiAgICAgICAgYWxsb3dlZE9yaWdpbnM6IFsnKiddLFxuICAgICAgICBhbGxvd2VkSGVhZGVyczogWycqJ10sXG4gICAgICB9XSxcbiAgICB9KTtcblxuICAgIC8vIExhbWJkYSBleGVjdXRpb24gcm9sZVxuICAgIGNvbnN0IGxhbWJkYVJvbGUgPSBuZXcgaWFtLlJvbGUodGhpcywgYExhbWJkYVJvbGUke3N1ZmZpeH1gLCB7XG4gICAgICBhc3N1bWVkQnk6IG5ldyBpYW0uU2VydmljZVByaW5jaXBhbCgnbGFtYmRhLmFtYXpvbmF3cy5jb20nKSxcbiAgICAgIG1hbmFnZWRQb2xpY2llczogW1xuICAgICAgICBpYW0uTWFuYWdlZFBvbGljeS5mcm9tQXdzTWFuYWdlZFBvbGljeU5hbWUoJ3NlcnZpY2Utcm9sZS9BV1NMYW1iZGFCYXNpY0V4ZWN1dGlvblJvbGUnKSxcbiAgICAgIF0sXG4gICAgICBpbmxpbmVQb2xpY2llczoge1xuICAgICAgICBCZWRyb2NrQWNjZXNzOiBuZXcgaWFtLlBvbGljeURvY3VtZW50KHtcbiAgICAgICAgICBzdGF0ZW1lbnRzOiBbXG4gICAgICAgICAgICBuZXcgaWFtLlBvbGljeVN0YXRlbWVudCh7XG4gICAgICAgICAgICAgIGVmZmVjdDogaWFtLkVmZmVjdC5BTExPVyxcbiAgICAgICAgICAgICAgYWN0aW9uczogWydiZWRyb2NrOkludm9rZU1vZGVsJ10sXG4gICAgICAgICAgICAgIHJlc291cmNlczogWydhcm46YXdzOmJlZHJvY2s6KjoqOmluZmVyZW5jZS1wcm9maWxlL2dsb2JhbC5hbnRocm9waWMuY2xhdWRlLXNvbm5ldC00LTIwMjUwNTE0LXYxOjAnXSxcbiAgICAgICAgICAgIH0pLFxuICAgICAgICAgIF0sXG4gICAgICAgIH0pLFxuICAgICAgICBTM0FjY2VzczogbmV3IGlhbS5Qb2xpY3lEb2N1bWVudCh7XG4gICAgICAgICAgc3RhdGVtZW50czogW1xuICAgICAgICAgICAgbmV3IGlhbS5Qb2xpY3lTdGF0ZW1lbnQoe1xuICAgICAgICAgICAgICBlZmZlY3Q6IGlhbS5FZmZlY3QuQUxMT1csXG4gICAgICAgICAgICAgIGFjdGlvbnM6IFsnczM6R2V0T2JqZWN0JywgJ3MzOlB1dE9iamVjdCcsICdzMzpMaXN0QnVja2V0J10sXG4gICAgICAgICAgICAgIHJlc291cmNlczogW2RvY3VtZW50QnVja2V0LmJ1Y2tldEFybiwgYCR7ZG9jdW1lbnRCdWNrZXQuYnVja2V0QXJufS8qYF0sXG4gICAgICAgICAgICB9KSxcbiAgICAgICAgICBdLFxuICAgICAgICB9KSxcbiAgICAgICAgVGV4dHJhY3RBY2Nlc3M6IG5ldyBpYW0uUG9saWN5RG9jdW1lbnQoe1xuICAgICAgICAgIHN0YXRlbWVudHM6IFtcbiAgICAgICAgICAgIG5ldyBpYW0uUG9saWN5U3RhdGVtZW50KHtcbiAgICAgICAgICAgICAgZWZmZWN0OiBpYW0uRWZmZWN0LkFMTE9XLFxuICAgICAgICAgICAgICBhY3Rpb25zOiBbJ3RleHRyYWN0OkRldGVjdERvY3VtZW50VGV4dCddLFxuICAgICAgICAgICAgICByZXNvdXJjZXM6IFsnKiddLFxuICAgICAgICAgICAgfSksXG4gICAgICAgICAgXSxcbiAgICAgICAgfSksXG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgLy8gUXVlcnkgcHJvY2Vzc2luZyBMYW1iZGEgZnVuY3Rpb25cbiAgICBjb25zdCBxdWVyeUZ1bmN0aW9uID0gbmV3IGxhbWJkYS5GdW5jdGlvbih0aGlzLCBgUXVlcnlGdW5jdGlvbiR7c3VmZml4fWAsIHtcbiAgICAgIGZ1bmN0aW9uTmFtZTogYHJhZy1xdWVyeS0ke3N1ZmZpeH1gLFxuICAgICAgcnVudGltZTogbGFtYmRhLlJ1bnRpbWUuTk9ERUpTXzIyX1gsXG4gICAgICBoYW5kbGVyOiAnaW5kZXguaGFuZGxlcicsXG4gICAgICB0aW1lb3V0OiBjZGsuRHVyYXRpb24uc2Vjb25kcygzMCksXG4gICAgICBtZW1vcnlTaXplOiAxMDI0LFxuICAgICAgcm9sZTogbGFtYmRhUm9sZSxcbiAgICAgIGVudmlyb25tZW50OiB7XG4gICAgICAgIEJVQ0tFVF9OQU1FOiBkb2N1bWVudEJ1Y2tldC5idWNrZXROYW1lLFxuICAgICAgfSxcbiAgICAgIGNvZGU6IGxhbWJkYS5Db2RlLmZyb21JbmxpbmUoYFxuY29uc3QgeyBCZWRyb2NrUnVudGltZUNsaWVudCwgSW52b2tlTW9kZWxDb21tYW5kIH0gPSByZXF1aXJlKCdAYXdzLXNkay9jbGllbnQtYmVkcm9jay1ydW50aW1lJyk7XG5jb25zdCB7IFMzQ2xpZW50LCBHZXRPYmplY3RDb21tYW5kLCBMaXN0T2JqZWN0c1YyQ29tbWFuZCB9ID0gcmVxdWlyZSgnQGF3cy1zZGsvY2xpZW50LXMzJyk7XG5jb25zdCB7IFRleHRyYWN0Q2xpZW50LCBEZXRlY3REb2N1bWVudFRleHRDb21tYW5kIH0gPSByZXF1aXJlKCdAYXdzLXNkay9jbGllbnQtdGV4dHJhY3QnKTtcblxuY29uc3QgYmVkcm9jayA9IG5ldyBCZWRyb2NrUnVudGltZUNsaWVudCh7IHJlZ2lvbjogcHJvY2Vzcy5lbnYuQVdTX1JFR0lPTiB9KTtcbmNvbnN0IHMzID0gbmV3IFMzQ2xpZW50KHsgcmVnaW9uOiBwcm9jZXNzLmVudi5BV1NfUkVHSU9OIH0pO1xuY29uc3QgdGV4dHJhY3QgPSBuZXcgVGV4dHJhY3RDbGllbnQoeyByZWdpb246IHByb2Nlc3MuZW52LkFXU19SRUdJT04gfSk7XG5cbmxldCBkb2N1bWVudHNDYWNoZSA9IG51bGw7XG5cbmFzeW5jIGZ1bmN0aW9uIGxvYWREb2N1bWVudHMoKSB7XG4gIGlmIChkb2N1bWVudHNDYWNoZSkgcmV0dXJuIGRvY3VtZW50c0NhY2hlO1xuICBcbiAgY29uc3QgbGlzdFJlc3BvbnNlID0gYXdhaXQgczMuc2VuZChuZXcgTGlzdE9iamVjdHNWMkNvbW1hbmQoe1xuICAgIEJ1Y2tldDogcHJvY2Vzcy5lbnYuQlVDS0VUX05BTUVcbiAgfSkpO1xuICBcbiAgY29uc3QgZG9jdW1lbnRzID0gW107XG4gIGZvciAoY29uc3Qgb2JqIG9mIGxpc3RSZXNwb25zZS5Db250ZW50cyB8fCBbXSkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBnZXRSZXNwb25zZSA9IGF3YWl0IHMzLnNlbmQobmV3IEdldE9iamVjdENvbW1hbmQoe1xuICAgICAgICBCdWNrZXQ6IHByb2Nlc3MuZW52LkJVQ0tFVF9OQU1FLFxuICAgICAgICBLZXk6IG9iai5LZXlcbiAgICAgIH0pKTtcbiAgICAgIFxuICAgICAgbGV0IHRleHQgPSAnJztcbiAgICAgIGlmIChvYmouS2V5LmVuZHNXaXRoKCcucGRmJykpIHtcbiAgICAgICAgY29uc3QgYnVmZmVyID0gYXdhaXQgc3RyZWFtVG9CdWZmZXIoZ2V0UmVzcG9uc2UuQm9keSk7XG4gICAgICAgIGNvbnN0IHRleHRyYWN0UmVzcG9uc2UgPSBhd2FpdCB0ZXh0cmFjdC5zZW5kKG5ldyBEZXRlY3REb2N1bWVudFRleHRDb21tYW5kKHtcbiAgICAgICAgICBEb2N1bWVudDogeyBCeXRlczogYnVmZmVyIH1cbiAgICAgICAgfSkpO1xuICAgICAgICB0ZXh0ID0gdGV4dHJhY3RSZXNwb25zZS5CbG9ja3NcbiAgICAgICAgICA/LmZpbHRlcihibG9jayA9PiBibG9jay5CbG9ja1R5cGUgPT09ICdMSU5FJylcbiAgICAgICAgICA/Lm1hcChibG9jayA9PiBibG9jay5UZXh0KVxuICAgICAgICAgID8uam9pbignICcpIHx8ICcnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGV4dCA9IGF3YWl0IHN0cmVhbVRvU3RyaW5nKGdldFJlc3BvbnNlLkJvZHkpO1xuICAgICAgfVxuICAgICAgXG4gICAgICBkb2N1bWVudHMucHVzaCh7XG4gICAgICAgIHRpdGxlOiBvYmouS2V5LFxuICAgICAgICBjb250ZW50OiB0ZXh0LFxuICAgICAgICBjaHVua3M6IGNodW5rVGV4dCh0ZXh0LCA1MDApXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcihcXGBFcnJvciBwcm9jZXNzaW5nIFxcJHtvYmouS2V5fTpcXGAsIGVycm9yKTtcbiAgICB9XG4gIH1cbiAgXG4gIGRvY3VtZW50c0NhY2hlID0gZG9jdW1lbnRzO1xuICByZXR1cm4gZG9jdW1lbnRzO1xufVxuXG5mdW5jdGlvbiBjaHVua1RleHQodGV4dCwgY2h1bmtTaXplKSB7XG4gIGNvbnN0IHdvcmRzID0gdGV4dC5zcGxpdCgnICcpO1xuICBjb25zdCBjaHVua3MgPSBbXTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCB3b3Jkcy5sZW5ndGg7IGkgKz0gY2h1bmtTaXplKSB7XG4gICAgY2h1bmtzLnB1c2god29yZHMuc2xpY2UoaSwgaSArIGNodW5rU2l6ZSkuam9pbignICcpKTtcbiAgfVxuICByZXR1cm4gY2h1bmtzO1xufVxuXG5mdW5jdGlvbiBzZW1hbnRpY1NlYXJjaChxdWVyeSwgZG9jdW1lbnRzKSB7XG4gIGNvbnN0IHF1ZXJ5V29yZHMgPSBxdWVyeS50b0xvd2VyQ2FzZSgpLnNwbGl0KCcgJyk7XG4gIGNvbnN0IHJlc3VsdHMgPSBbXTtcbiAgXG4gIGRvY3VtZW50cy5mb3JFYWNoKGRvYyA9PiB7XG4gICAgZG9jLmNodW5rcy5mb3JFYWNoKChjaHVuaywgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IGNodW5rV29yZHMgPSBjaHVuay50b0xvd2VyQ2FzZSgpLnNwbGl0KCcgJyk7XG4gICAgICBsZXQgc2NvcmUgPSAwO1xuICAgICAgXG4gICAgICBxdWVyeVdvcmRzLmZvckVhY2gocVdvcmQgPT4ge1xuICAgICAgICBjaHVua1dvcmRzLmZvckVhY2goY1dvcmQgPT4ge1xuICAgICAgICAgIGlmIChjV29yZC5pbmNsdWRlcyhxV29yZCkgfHwgcVdvcmQuaW5jbHVkZXMoY1dvcmQpKSB7XG4gICAgICAgICAgICBzY29yZSArPSBxV29yZC5sZW5ndGggPiAzID8gMiA6IDE7XG4gICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgIH0pO1xuICAgICAgXG4gICAgICBpZiAoc2NvcmUgPiAwKSB7XG4gICAgICAgIHJlc3VsdHMucHVzaCh7XG4gICAgICAgICAgY29udGVudDogY2h1bmssXG4gICAgICAgICAgdGl0bGU6IGRvYy50aXRsZSxcbiAgICAgICAgICBzY29yZTogc2NvcmUsXG4gICAgICAgICAgY2h1bmtJbmRleDogaW5kZXhcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH0pO1xuICBcbiAgcmV0dXJuIHJlc3VsdHMuc29ydCgoYSwgYikgPT4gYi5zY29yZSAtIGEuc2NvcmUpLnNsaWNlKDAsIDUpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBzdHJlYW1Ub0J1ZmZlcihzdHJlYW0pIHtcbiAgY29uc3QgY2h1bmtzID0gW107XG4gIGZvciBhd2FpdCAoY29uc3QgY2h1bmsgb2Ygc3RyZWFtKSB7XG4gICAgY2h1bmtzLnB1c2goY2h1bmspO1xuICB9XG4gIHJldHVybiBCdWZmZXIuY29uY2F0KGNodW5rcyk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHN0cmVhbVRvU3RyaW5nKHN0cmVhbSkge1xuICBjb25zdCBjaHVua3MgPSBbXTtcbiAgZm9yIGF3YWl0IChjb25zdCBjaHVuayBvZiBzdHJlYW0pIHtcbiAgICBjaHVua3MucHVzaChjaHVuayk7XG4gIH1cbiAgcmV0dXJuIEJ1ZmZlci5jb25jYXQoY2h1bmtzKS50b1N0cmluZygndXRmLTgnKTtcbn1cblxuZXhwb3J0cy5oYW5kbGVyID0gYXN5bmMgKGV2ZW50KSA9PiB7XG4gIGNvbnN0IGhlYWRlcnMgPSB7XG4gICAgJ0FjY2Vzcy1Db250cm9sLUFsbG93LU9yaWdpbic6ICcqJyxcbiAgICAnQWNjZXNzLUNvbnRyb2wtQWxsb3ctSGVhZGVycyc6ICdDb250ZW50LVR5cGUnLFxuICAgICdBY2Nlc3MtQ29udHJvbC1BbGxvdy1NZXRob2RzJzogJ09QVElPTlMsUE9TVCxHRVQnXG4gIH07XG5cbiAgaWYgKGV2ZW50Lmh0dHBNZXRob2QgPT09ICdPUFRJT05TJykge1xuICAgIHJldHVybiB7IHN0YXR1c0NvZGU6IDIwMCwgaGVhZGVycywgYm9keTogJycgfTtcbiAgfVxuXG4gIHRyeSB7XG4gICAgY29uc3QgeyBxdWVyeSB9ID0gSlNPTi5wYXJzZShldmVudC5ib2R5KTtcbiAgICBcbiAgICBjb25zdCBkb2N1bWVudHMgPSBhd2FpdCBsb2FkRG9jdW1lbnRzKCk7XG4gICAgY29uc3QgY29udGV4dCA9IHNlbWFudGljU2VhcmNoKHF1ZXJ5LCBkb2N1bWVudHMpO1xuXG4gICAgaWYgKGNvbnRleHQubGVuZ3RoID09PSAwKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBzdGF0dXNDb2RlOiAyMDAsXG4gICAgICAgIGhlYWRlcnMsXG4gICAgICAgIGJvZHk6IEpTT04uc3RyaW5naWZ5KHtcbiAgICAgICAgICBhbnN3ZXI6ICdObyByZWxldmFudCBpbmZvcm1hdGlvbiBmb3VuZCBpbiB0aGUgZG9jdW1lbnRzLicsXG4gICAgICAgICAgc291cmNlczogW11cbiAgICAgICAgfSlcbiAgICAgIH07XG4gICAgfVxuXG4gICAgY29uc3QgcHJvbXB0ID0gXFxgSHVtYW46IEJhc2VkIG9uIHRoZSBmb2xsb3dpbmcgY29udGV4dCBmcm9tIGRvY3VtZW50cywgYW5zd2VyIHRoZSBxdWVzdGlvbjogXCJcXCR7cXVlcnl9XCJcblxuQ29udGV4dDpcblxcJHtjb250ZXh0Lm1hcCgoYywgaSkgPT4gXFxgW1xcJHtpKzF9XSBGcm9tIFwiXFwke2MudGl0bGV9XCI6IFxcJHtjLmNvbnRlbnQuc3Vic3RyaW5nKDAsIDgwMCl9Li4uXFxgKS5qb2luKCdcXFxcblxcXFxuJyl9XG5cblBsZWFzZSBwcm92aWRlIGEgY29tcHJlaGVuc2l2ZSBhbnN3ZXIgYmFzZWQgb24gdGhlIGNvbnRleHQgYWJvdmUgYW5kIGNpdGUgeW91ciBzb3VyY2VzIHVzaW5nIFsxXSwgWzJdLCBldGMuXG5cbiJdfQ==