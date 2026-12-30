import { Type, type Schema } from '@google/genai';

export const DECOMPOSE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    dimensions: { type: Type.ARRAY, items: { type: Type.STRING } },
    userNeeds: { type: Type.ARRAY, items: { type: Type.STRING } },
    hardConstraints: { type: Type.ARRAY, items: { type: Type.STRING } },
    successMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
    unknowns: { type: Type.ARRAY, items: { type: Type.STRING } },
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          risk: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          mitigation: { type: Type.STRING },
        },
        required: ['risk', 'severity', 'mitigation'],
      },
    },
  },
  required: ['dimensions', 'userNeeds', 'hardConstraints', 'successMetrics', 'unknowns', 'risks'],
};

const PLANNED_QUERY_ARRAY_SCHEMA: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING },
      theme: { type: Type.STRING },
      rationale: { type: Type.STRING },
    },
    required: ['query', 'theme', 'rationale'],
  },
};

export const PLAN_RESEARCH_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    queries: PLANNED_QUERY_ARRAY_SCHEMA,
  },
  required: ['queries'],
};

export const REFLECTION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    sufficient: { type: Type.BOOLEAN },
    gapsIdentified: { type: Type.ARRAY, items: { type: Type.STRING } },
    contradictionsOrStaleNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
    followUpRationale: { type: Type.STRING },
    followUpQueries: PLANNED_QUERY_ARRAY_SCHEMA,
  },
  required: [
    'sufficient',
    'gapsIdentified',
    'contradictionsOrStaleNotes',
    'followUpRationale',
    'followUpQueries',
  ],
};

export const SYNTHESIZE_SOLUTION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    problemBrief: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        targetUsers: { type: Type.ARRAY, items: { type: Type.STRING } },
        context: { type: Type.STRING },
        constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
        assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        measurableOutcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'summary',
        'targetUsers',
        'context',
        'constraints',
        'assumptions',
        'measurableOutcomes',
      ],
    },
    solutionSpec: {
      type: Type.OBJECT,
      properties: {
        productConcept: { type: Type.STRING },
        whyAgentNotChatbot: { type: Type.STRING },
        solutionOptions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              summary: { type: Type.STRING },
              feasibility: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
              userImpact: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
              complexity: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
              securityPosture: { type: Type.STRING },
              demoability: { type: Type.STRING },
              recommended: { type: Type.BOOLEAN },
              tradeoffs: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'id',
              'name',
              'summary',
              'feasibility',
              'userImpact',
              'complexity',
              'securityPosture',
              'demoability',
              'recommended',
              'tradeoffs',
            ],
          },
        },
        userJourney: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              step: { type: Type.INTEGER },
              actor: { type: Type.STRING },
              action: { type: Type.STRING },
              outcome: { type: Type.STRING },
            },
            required: ['step', 'actor', 'action', 'outcome'],
          },
        },
        coreFeatures: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['name', 'description', 'evidenceIds'],
          },
        },
        outOfScope: { type: Type.ARRAY, items: { type: Type.STRING } },
        differentiators: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'productConcept',
        'whyAgentNotChatbot',
        'solutionOptions',
        'userJourney',
        'coreFeatures',
        'outOfScope',
        'differentiators',
      ],
    },
  },
  required: ['problemBrief', 'solutionSpec'],
};

export const ARCHITECTURE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overview: { type: Type.STRING },
    components: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          layer: {
            type: Type.STRING,
            enum: ['Frontend', 'API', 'Agent', 'Data', 'Infrastructure', 'External'],
          },
          responsibility: { type: Type.STRING },
          technology: { type: Type.STRING },
        },
        required: ['name', 'layer', 'responsibility', 'technology'],
      },
    },
    adrs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          context: { type: Type.STRING },
          decision: { type: Type.STRING },
          alternativesConsidered: { type: Type.ARRAY, items: { type: Type.STRING } },
          tradeoffs: { type: Type.STRING },
          evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'id',
          'title',
          'context',
          'decision',
          'alternativesConsidered',
          'tradeoffs',
          'evidenceIds',
        ],
      },
    },
    dataFlow: { type: Type.ARRAY, items: { type: Type.STRING } },
    apiContracts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          method: { type: Type.STRING, enum: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] },
          path: { type: Type.STRING },
          auth: { type: Type.STRING },
          purpose: { type: Type.STRING },
        },
        required: ['method', 'path', 'auth', 'purpose'],
      },
    },
    persistenceModel: { type: Type.STRING },
    securityBoundaries: { type: Type.ARRAY, items: { type: Type.STRING } },
    deploymentTopology: { type: Type.STRING },
    systemMermaid: { type: Type.STRING },
    workflowMermaid: { type: Type.STRING },
  },
  required: [
    'overview',
    'components',
    'adrs',
    'dataFlow',
    'apiContracts',
    'persistenceModel',
    'securityBoundaries',
    'deploymentTopology',
    'systemMermaid',
    'workflowMermaid',
  ],
};

export const RUBRIC_MATRIX_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    rubricMatrix: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          criterionId: { type: Type.STRING },
          criterionName: { type: Type.STRING },
          productFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
          implementationComponents: { type: Type.ARRAY, items: { type: Type.STRING } },
          verificationEvidence: { type: Type.STRING },
          evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          readinessStatus: {
            type: Type.STRING,
            enum: ['Covered', 'Partial', 'Needs Attention'],
          },
        },
        required: [
          'criterionId',
          'criterionName',
          'productFeatures',
          'implementationComponents',
          'verificationEvidence',
          'evidenceIds',
          'readinessStatus',
        ],
      },
    },
  },
  required: ['rubricMatrix'],
};

export const EXECUTION_QUALITY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    executionPlan: {
      type: Type.OBJECT,
      properties: {
        criticalPath: { type: Type.ARRAY, items: { type: Type.STRING } },
        milestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              window: { type: Type.STRING },
              objective: { type: Type.STRING },
              deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['id', 'name', 'window', 'objective', 'deliverables'],
          },
        },
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              milestoneId: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['P0', 'P1', 'P2'] },
              complexity: { type: Type.STRING, enum: ['S', 'M', 'L'] },
              ownerRole: { type: Type.STRING },
              dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
              acceptanceCriteria: { type: Type.STRING },
            },
            required: [
              'id',
              'title',
              'milestoneId',
              'priority',
              'complexity',
              'ownerRole',
              'dependencies',
              'acceptanceCriteria',
            ],
          },
        },
      },
      required: ['criticalPath', 'milestones', 'tasks'],
    },
    qualityPlan: {
      type: Type.OBJECT,
      properties: {
        unitAndIntegrationTests: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              suite: { type: Type.STRING },
              scope: { type: Type.STRING },
              offlineStrategy: { type: Type.STRING },
            },
            required: ['suite', 'scope', 'offlineStrategy'],
          },
        },
        securityControls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              control: { type: Type.STRING },
              enforcementLayer: { type: Type.STRING },
              verificationMethod: { type: Type.STRING },
            },
            required: ['control', 'enforcementLayer', 'verificationMethod'],
          },
        },
        accessibilityCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        operationalChecks: { type: Type.ARRAY, items: { type: Type.STRING } },
        failureModes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mode: { type: Type.STRING },
              impact: { type: Type.STRING },
              recovery: { type: Type.STRING },
            },
            required: ['mode', 'impact', 'recovery'],
          },
        },
      },
      required: [
        'unitAndIntegrationTests',
        'securityControls',
        'accessibilityCriteria',
        'operationalChecks',
        'failureModes',
      ],
    },
  },
  required: ['executionPlan', 'qualityPlan'],
};

export const DECOMPOSE_AND_PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    decomposition: DECOMPOSE_RESPONSE_SCHEMA,
    queries: PLANNED_QUERY_ARRAY_SCHEMA,
  },
  required: ['decomposition', 'queries'],
};

export const RUBRIC_AND_EXECUTION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    rubricMatrix: RUBRIC_MATRIX_RESPONSE_SCHEMA.properties!.rubricMatrix,
    executionPlan: EXECUTION_QUALITY_RESPONSE_SCHEMA.properties!.executionPlan,
    qualityPlan: EXECUTION_QUALITY_RESPONSE_SCHEMA.properties!.qualityPlan,
  },
  required: ['rubricMatrix', 'executionPlan', 'qualityPlan'],
};
