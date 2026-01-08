#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { EcsApiInfraStack } from '../lib/ecs_api_infra-stack';
import { EcsApiAppStack } from '../lib/ecs_api_app-stack';
import { Stages, environmentProps } from '../lib/environments';

const stage = process.env.STAGE as Stages;
if (!stage) {
  throw new Error('STAGE is not defined');
}

const environment = environmentProps[stage];
if (!environment) {
  throw new Error(`Invalid stage: ${stage}`);
}

const app = new cdk.App();
const st = new cdk.Stage(app, stage, {
  env: {
    account: environment.account,
    region: environment.region,
  }
});
const infraStack = new EcsApiInfraStack(st, 'EcsApiInfraStack', {
  stage: stage,
});
new EcsApiAppStack(st, 'EcsApiAppStack', {
  stage: stage,
  repositoryName: infraStack.repositoryName,
  secretsName: infraStack.secretsName,
  seqNo: 1,
});