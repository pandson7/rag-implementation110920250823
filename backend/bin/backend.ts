#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { RagImplementationStack110920250823 } from '../lib/rag-stack';

const app = new cdk.App();
new RagImplementationStack110920250823(app, 'RagImplementationStack110920250823', {
  env: { 
    account: process.env.CDK_DEFAULT_ACCOUNT, 
    region: process.env.CDK_DEFAULT_REGION 
  },
});
