# RAG Implementation Architecture Diagrams

This directory contains AWS architecture diagrams for the RAG (Retrieval-Augmented Generation) implementation based on the technical design specifications.

## Generated Diagrams

### 1. rag_architecture.png
**Overview Architecture Diagram**
- High-level system architecture showing main components
- Data flow between user interface, API layer, backend services, and AI/ML services
- Storage components and monitoring integration
- Left-to-right layout showing the complete system flow

### 2. rag_detailed_flow.png
**Detailed Data Flow Diagram**
- Step-by-step data flow for both query processing and document ingestion
- Numbered sequence showing user query processing (1-10 steps)
- Lettered sequence showing document ingestion flow (A-C steps)
- Technical specifications for each component (memory, timeout, configuration)
- Top-to-bottom layout with clear flow indicators

### 3. rag_infrastructure.png
**Infrastructure Components Diagram**
- AWS cloud infrastructure components with technical details
- Development environment integration
- Infrastructure as Code (CDK) deployment relationships
- Security and IAM role assignments
- Monitoring and observability setup
- Left-to-right layout focusing on infrastructure relationships

## Key Components Illustrated

### Frontend Layer
- React Web Interface with component breakdown
- Local development server integration

### API Layer
- API Gateway with REST endpoints, CORS, and rate limiting
- HTTP request/response flow

### Backend Processing
- Lambda functions for query processing and document ingestion
- Technical specifications (Node.js 18.x, 1024 MB memory, 30s timeout)

### AI/ML Services
- Amazon Kendra for semantic search (Developer Edition)
- Amazon Bedrock with Claude 4 model configuration
- Integration between retrieval and generation components

### Storage
- S3 bucket for document storage with lifecycle policies
- Local document store (~/ea_sample_docs/rag_docs)

### Infrastructure Management
- CDK stack for Infrastructure as Code
- IAM roles with least privilege access
- CloudWatch for logging and monitoring

## Data Flow Patterns

### Query Processing Flow
1. User submits query through React interface
2. API Gateway receives and routes request
3. Lambda function processes query
4. Kendra performs semantic search
5. Retrieved passages sent to Bedrock
6. Claude 4 generates contextual response
7. Response returned through API Gateway
8. React interface displays formatted answer

### Document Ingestion Flow
A. Documents uploaded from local storage
B. Lambda function processes and stores in S3
C. Kendra indexes document content for search

## Technical Specifications Highlighted

- **Lambda Configuration**: Node.js 18.x runtime, 1024 MB memory, 30-second timeout
- **Bedrock Model**: anthropic.claude-3-sonnet-20240229-v1:0 with 4000 max tokens
- **API Gateway**: Rate limiting at 100 requests per minute
- **Kendra**: Developer edition with S3 data source and PDF support
- **Monitoring**: CloudWatch Logs and Metrics integration

These diagrams provide a comprehensive visual representation of the RAG implementation architecture, suitable for technical documentation, stakeholder presentations, and development team reference.
