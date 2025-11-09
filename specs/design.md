# Technical Design Document

## Architecture Overview

The RAG implementation follows a serverless architecture using AWS services for scalability and cost-effectiveness. The system consists of three main components: document ingestion pipeline, query processing engine, and web interface.

## System Components

### 1. Document Ingestion Pipeline
- **Amazon Kendra Index**: Central repository for document storage and semantic search
- **AWS Lambda Function**: Processes document uploads and triggers indexing
- **Amazon S3 Bucket**: Temporary storage for document processing
- **Document Processor**: Extracts text from PDFs and prepares for indexing

### 2. Query Processing Engine
- **Amazon Kendra**: Performs semantic search and retrieval of relevant passages
- **Amazon Bedrock (Claude 4)**: Generates contextual responses using retrieved content
- **AWS Lambda Function**: Orchestrates the RAG pipeline (retrieve → augment → generate)
- **API Gateway**: RESTful endpoints for query submission and response retrieval

### 3. Web Interface
- **React Frontend**: Single-page application for user interaction
- **Local Development Server**: Serves the React application during development
- **API Client**: Handles communication with backend services

## Technical Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React Web    │    │   API Gateway    │    │  Lambda Query   │
│   Interface     │◄──►│   REST API       │◄──►│   Processor     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                         │
                                                         ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   S3 Bucket     │    │  Amazon Kendra   │    │  Amazon Bedrock │
│  (Documents)    │◄──►│     Index        │◄──►│   (Claude 4)    │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         ▲                       ▲
         │                       │
┌─────────────────┐    ┌──────────────────┐
│ Lambda Ingestion│    │  Document Store  │
│    Function     │◄──►│ ~/ea_sample_docs │
└─────────────────┘    └──────────────────┘
```

## Data Flow

### Document Ingestion Flow
1. System scans ~/ea_sample_docs/rag_docs folder for documents
2. Documents are uploaded to S3 bucket for processing
3. Lambda function triggers Kendra indexing process
4. Kendra extracts text and creates searchable index
5. Index status is updated and confirmed

### Query Processing Flow
1. User submits natural language query via web interface
2. API Gateway receives request and forwards to Lambda
3. Lambda function sends query to Kendra for semantic search
4. Kendra returns top 5 relevant document passages
5. Lambda sends retrieved content to Bedrock Claude 4
6. Claude 4 generates comprehensive response with citations
7. Response is returned to user via API Gateway

## Implementation Details

### Backend Services

#### Lambda Functions
- **Runtime**: Node.js 18.x
- **Memory**: 1024 MB
- **Timeout**: 30 seconds
- **Environment Variables**:
  - KENDRA_INDEX_ID
  - BEDROCK_MODEL_ID (anthropic.claude-3-sonnet-20240229-v1:0)
  - S3_BUCKET_NAME

#### Amazon Kendra Configuration
- **Index Type**: Developer edition
- **Data Source**: S3 connector for document ingestion
- **Document Formats**: PDF support with text extraction
- **Search Capabilities**: Semantic search with relevance ranking

#### Amazon Bedrock Integration
- **Model**: Claude 4 (anthropic.claude-3-sonnet-20240229-v1:0)
- **Max Tokens**: 4000
- **Temperature**: 0.1 for consistent responses
- **System Prompt**: Configured for RAG response generation with citations

### Frontend Application

#### React Components
- **QueryInterface**: Main input form for user queries
- **ResponseDisplay**: Formatted display of answers with citations
- **LoadingIndicator**: Visual feedback during processing
- **ErrorHandler**: User-friendly error messages

#### State Management
- **React Hooks**: useState and useEffect for component state
- **API Client**: Axios for HTTP requests to backend
- **Response Formatting**: Markdown rendering for structured responses

### Infrastructure as Code

#### CDK Stack Components
- **S3 Bucket**: Document storage with lifecycle policies
- **Lambda Functions**: Query processor and document ingestion
- **API Gateway**: RESTful API with CORS configuration
- **Kendra Index**: Semantic search service
- **IAM Roles**: Least privilege access for all services

## Security Considerations

### Access Control
- API Gateway with throttling limits
- Lambda execution roles with minimal permissions
- S3 bucket policies restricting access to application only

### Data Protection
- Documents stored in private S3 bucket
- API responses do not expose raw document content
- No authentication required for prototype (as specified)

## Performance Optimization

### Caching Strategy
- Kendra results cached for 5 minutes for identical queries
- Lambda function warm-up to reduce cold start latency
- Frontend response caching for repeated queries

### Scalability Measures
- Lambda concurrent execution limits set to 10
- API Gateway throttling at 100 requests per minute
- Kendra query capacity monitoring and alerting

## Testing Strategy

### Unit Testing
- Lambda function logic with mock AWS services
- React component testing with Jest and React Testing Library
- API endpoint testing with automated test suite

### Integration Testing
- End-to-end query processing validation
- Document ingestion pipeline testing
- Performance testing with concurrent users

### Sample Test Questions
- "What are the key principles of SaaS architecture?"
- "How does multi-tenancy work in cloud applications?"
- "What are the security considerations for SaaS platforms?"
- "Explain the scalability patterns mentioned in the documents"
- "What are the cost optimization strategies discussed?"

## Monitoring and Logging

### CloudWatch Integration
- Lambda function execution metrics
- API Gateway request/response logging
- Kendra query performance monitoring
- Error rate and latency alerting

### Application Logging
- Structured logging in Lambda functions
- Query and response tracking for debugging
- Performance metrics collection for optimization
