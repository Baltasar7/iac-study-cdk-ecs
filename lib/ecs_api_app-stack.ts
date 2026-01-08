import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as sm from 'aws-cdk-lib/aws-secretsmanager';

interface EcsApiAppStackProps extends cdk.StackProps {
  stage: string;
  repositoryName: string;
  secretsName: string;
  seqNo?: number;
}

export class EcsApiAppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: EcsApiAppStackProps) {
    super(scope, id, props);

    const vpc = ec2.Vpc.fromLookup(this, "EcsApiAppVpc", {
      vpcName: props.seqNo !== undefined
        ? `${props.stage}-vpc-cdk-${props.seqNo}`
        : `${props.stage}-vpc-cdk`,
    });

    const secrets = sm.Secret.fromSecretNameV2(
      this,
      "EcsApiSecrets",
      props.secretsName,
    );

    const repository = ecr.Repository.fromRepositoryName(
      this,
      "EcsApiRepository",
      props.repositoryName,
    )

    const cluster = new ecs.Cluster(this, "EcsApiCluster", {
      clusterName: `${props.stage}-api-cdk`,
      enableFargateCapacityProviders: true,
      vpc: vpc,
    });

    const alb = new elbv2.ApplicationLoadBalancer(this, "EcsApiAlb", {
      loadBalancerName: `${props.stage}-api-alb-cdk`,
      vpc: vpc,
      internetFacing: true,
      // securityGroup: albSecurityGroup, 
    });
    const defaultTargetGroup = new elbv2.ApplicationTargetGroup(
      this,
      "EcsApiAlbTargetGroup",
      {
        targetGroupName: `${props.stage}-api-cdk`,
        vpc: vpc,
        port: 5000,
        targetType: elbv2.TargetType.IP,
        protocol: elbv2.ApplicationProtocol.HTTP,
        healthCheck: {
          enabled: true,
          path: "/health",
          protocol: elbv2.Protocol.HTTP,
          interval: cdk.Duration.seconds(10),
          healthyHttpCodes: "200",
        },
      }
    );
    alb.addListener("EcsApiAlbListener", {
      port: 80,
      open: true,
      protocol: elbv2.ApplicationProtocol.HTTP,
      defaultAction: elbv2.ListenerAction.forward([defaultTargetGroup]),
    });

    const taskDefinition = new ecs.FargateTaskDefinition(
      this,
      "EcsApiTaskDefinition",
      {
        cpu: 256,
        memoryLimitMiB: 512,
        // executionRole,
        // taskRole,
        family: `${props.stage}-api-cdk`,
      }
    );

    const logGroup = new logs.LogGroup(this, "EcsApiLogGroup", {
      logGroupName: `/ecs/${props.stage}-api-cdk`,
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    taskDefinition.addContainer("EcsApi", {
      image: ecs.ContainerImage.fromEcrRepository(repository, "latest"),
      secrets: {
        CORRECT_ANSWER: ecs.Secret.fromSecretsManager(secrets),
      },
      portMappings: [
        {
          containerPort: 5000,
          hostPort: 5000,
        },
      ],
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: "cdk-api",
        logGroup,
      }),
    });

    const service = new ecs.FargateService(this, "EcsApiService", {
      serviceName: "api-cdk",
      cluster: cluster,
      taskDefinition: taskDefinition,
      desiredCount: 0,
      // securityGroups: [ecsSecurityGroup],
      assignPublicIp: true,
      healthCheckGracePeriod: cdk.Duration.seconds(60),
      circuitBreaker: {
        enable: true,
        rollback: false,
      },
      enableExecuteCommand: true,
    });
    service.attachToApplicationTargetGroup(defaultTargetGroup);
  }
}