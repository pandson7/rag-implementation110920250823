# RAG Implementation - Retrieval Augmented Generation System

A complete Retrieval Augmented Generation (RAG) system built with AWS services and React, enabling natural language querying of documents with intelligent responses and source citations.

## 🚀 Features

- **Document Ingestion**: Automatic processing and indexing of PDF documents
- **Natural Language Queries**: Ask questions in plain English
- **Semantic Search**: Intelligent content retrieval using custom algorithms
- **AI-Powered Responses**: Generated using Amazon Bedrock Claude 3 Sonnet
- **Source Citations**: All responses include proper citations and excerpts
- **Web Interface**: Modern React TypeScript frontend
- **RESTful API**: Scalable backend with AWS Lambda and API Gateway

## 🏗️ Architecture

### Backend (AWS)
- **AWS CDK**: Infrastructure as Code
- **Amazon S3**: Document storage
- **AWS Lambda**: Query processing
- **API Gateway**: RESTful API endpoints
- **Amazon Bedrock**: AI model integration (Claude 3 Sonnet)
- **IAM**: Secure access management

### Frontend
- **React 18**: Modern web framework
- **TypeScript**: Type-safe development
- **Responsive Design**: Mobile-friendly interface
- **Real-time Processing**: Live API integration

## 📋 Prerequisites

- Node.js 18+ and npm
- AWS CLI configured with appropriate permissions
- AWS CDK CLI installed (`npm install -g aws-cdk`)
- Access to Amazon Bedrock Claude 3 Sonnet model

## 🛠️ Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/pandson7/rag-implementation110920250823.git
cd rag-implementation110920250823
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
cd ..
```

### 3. Deploy Backend Infrastructure
```bash
cd backend
npm run build
cdk bootstrap  # Only needed once per AWS account/region
cdk deploy
cd ..
```

### 4. Upload Documents
```bash
cd backend
node scripts/upload-documents.js
cd ..
```

### 5. Start Frontend Development Server
```bash
cd frontend
npm start
```

The application will be available at `http://localhost:3000`

## 🧪 Testing

### Run End-to-End Tests
```bash
node test-rag-system.js
```

### Run Complete System Validation
```bash
node validate-complete-system.js
```

### Sample Test Questions
1. "What are the key principles of SaaS architecture?"
2. "How does multi-tenancy work in cloud applications?"
3. "What are the security considerations for SaaS platforms?"
4. "Explain the scalability patterns mentioned in the documents"
5. "What are the cost optimization strategies discussed?"

## 📁 Project Structure

```
rag-implementation110920250823/
├── README.md                           # This file
├── PROJECT_SUMMARY.md                  # Detailed project summary
├── package.json                        # Root dependencies
├── test-rag-system.js                 # End-to-end testing
├── validate-complete-system.js        # System validation
├── backend/                           # AWS backend infrastructure
│   ├── lib/
│   │   └── rag-stack.ts              # CDK stack definition
│   ├── lambda/
│   │   └── query-handler.js          # Lambda function code
│   ├── scripts/
│   │   └── upload-documents.js       # Document upload utility
│   ├── bin/
│   │   └── backend.ts                # CDK app entry point
│   ├── test/
│   │   └── backend.test.ts           # Backend unit tests
│   ├── cdk.json                      # CDK configuration
│   ├── package.json                  # Backend dependencies
│   └── tsconfig.json                 # TypeScript configuration
├── frontend/                          # React frontend application
│   ├── src/
│   │   ├── App.tsx                   # Main React component
│   │   ├── App.css                   # Application styles
│   │   ├── index.tsx                 # React entry point
│   │   └── ...                       # Other React files
│   ├── public/                       # Static assets
│   ├── package.json                  # Frontend dependencies
│   └── tsconfig.json                 # TypeScript configuration
├── generated-diagrams/               # Architecture diagrams
│   ├── rag_architecture.png         # System architecture
│   ├── rag_detailed_flow.png        # Detailed flow diagram
│   ├── rag_infrastructure.png       # Infrastructure diagram
│   └── README.md                     # Diagram descriptions
├── specs/                            # Project specifications
│   ├── requirements.md               # System requirements
│   ├── design.md                     # Design specifications
│   └── tasks.md                      # Implementation tasks
├── pricing/                          # Cost analysis
│   └── rag_pricing_analysis.md      # AWS cost breakdown
└── qr-code/                          # QR code for easy access
    └── qr-code-rag-implementation110920250823.png
```

## 🔧 Configuration

### Environment Variables
The system uses AWS credentials from your configured AWS CLI profile. Ensure you have:
- `AWS_REGION` (defaults to us-east-1)
- Appropriate IAM permissions for S3, Lambda, API Gateway, and Bedrock

### AWS Resources Created
- S3 Bucket: `rag-documents-110920250823`
- Lambda Function: `rag-query-110920250823`
- API Gateway: RESTful API with CORS
- IAM Role: `LambdaRole110920250823`

## 🌐 API Usage

### Query Endpoint
```bash
POST https://your-api-gateway-url/prod/query
Content-Type: application/json

{
  "question": "What are the key principles of SaaS architecture?"
}
```

### Response Format
```json
{
  "answer": "Based on the documents, the key principles of SaaS architecture include...",
  "sources": [
    {
      "excerpt": "Relevant text from document...",
      "citation": "[1]"
    }
  ]
}
```

## 📊 Performance

- **Average Response Time**: 3-8 seconds
- **Document Processing**: Real-time semantic search
- **Concurrent Requests**: Supported via AWS Lambda scaling
- **Accuracy**: High relevance scoring with proper citations

## 🔒 Security

- **IAM Roles**: Least privilege access
- **CORS Configuration**: Secure cross-origin requests
- **API Gateway**: Built-in DDoS protection
- **No Hardcoded Secrets**: Uses AWS IAM for authentication

## 🚀 Deployment

### Production Deployment
1. Update CDK stack for production environment
2. Configure custom domain for API Gateway
3. Deploy frontend to AWS S3 + CloudFront
4. Set up monitoring and alerting
5. Implement rate limiting

### Environment-Specific Configuration
- Development: Local React dev server
- Staging: AWS S3 static hosting
- Production: CloudFront distribution

## 🐛 Troubleshooting

### Common Issues

1. **CDK Deploy Fails**
   - Ensure AWS CLI is configured
   - Check IAM permissions
   - Run `cdk bootstrap` first

2. **Lambda Function Errors**
   - Check CloudWatch logs
   - Verify Bedrock model access
   - Ensure S3 bucket permissions

3. **Frontend CORS Errors**
   - Verify API Gateway CORS configuration
   - Check API endpoint URL in frontend

4. **Document Upload Issues**
   - Verify S3 bucket exists
   - Check file permissions
   - Ensure documents are in correct format

## 📈 Monitoring

- **CloudWatch Logs**: Lambda function execution logs
- **API Gateway Metrics**: Request/response monitoring
- **S3 Access Logs**: Document access tracking
- **Custom Metrics**: Response time and accuracy tracking

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- AWS CDK team for excellent infrastructure tooling
- Amazon Bedrock for powerful AI capabilities
- React team for the robust frontend framework
- Open source community for various dependencies

## 📞 Support

For questions or issues:
1. Check the [troubleshooting section](#-troubleshooting)
2. Review CloudWatch logs for backend issues
3. Open an issue in this repository
4. Contact the development team

---

**Built with ❤️ using AWS, React, and TypeScript**
