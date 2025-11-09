const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });

async function uploadDocuments() {
  const bucketName = process.argv[2];
  if (!bucketName) {
    console.error('Usage: node upload-documents.js <bucket-name>');
    process.exit(1);
  }

  const docsPath = path.join(process.env.HOME, 'ea_sample_docs', 'rag_docs');
  
  try {
    const files = fs.readdirSync(docsPath);
    
    for (const file of files) {
      const filePath = path.join(docsPath, file);
      const fileContent = fs.readFileSync(filePath);
      
      console.log(`Uploading ${file}...`);
      
      await s3.send(new PutObjectCommand({
        Bucket: bucketName,
        Key: file,
        Body: fileContent,
        ContentType: file.endsWith('.pdf') ? 'application/pdf' : 'text/plain'
      }));
      
      console.log(`✓ Uploaded ${file}`);
    }
    
    console.log('All documents uploaded successfully!');
  } catch (error) {
    console.error('Error uploading documents:', error);
    process.exit(1);
  }
}

uploadDocuments();
