import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as sm from 'aws-cdk-lib/aws-secretsmanager';

interface EcsApiInfraStackProps extends cdk.StackProps {
  stage: string;
}

export class EcsApiInfraStack extends cdk.Stack {
  repositoryName: string;
  secretsName: string;
  
  constructor(scope: Construct, id: string, props: EcsApiInfraStackProps) {
    super(scope, id, props);

    const repository = new ecr.Repository(this, 'EcsApiInfraStack', {
      repositoryName: `${props.stage}-api-cdk`
    });
    const secrets = new sm.Secret(this, 'EcsApiSecrets', {
      secretName: `/api-cdk/${props.stage}/correct_answer`,
    });
    this.repositoryName = repository.repositoryName;
    this.secretsName = secrets.secretName;
  }
}