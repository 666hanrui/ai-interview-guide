/**
 * AI 面试数字人视频配置
 *
 * 本配置文件定义了每个面试题目的数字人视频片段配置
 * 包括：视频路径、时长、提示词（供录制视频时参考）
 *
 * 视频文件命名规则: {方向}/{类型}_{序号}.mp4
 * 例如: backend/PROJECT_01.mp4, frontend/BASIC_01.mp4
 */

import type { InterviewDirection } from '../types/interview';

// ============================================================
// 视频配置基础设置
// ============================================================

/** 视频基础路径 */
export const VIDEO_BASE_PATH = '/interviewer/videos';

/** 视频格式 */
export const VIDEO_FORMAT = 'mp4';

/** 视频质量配置 */
export const VIDEO_QUALITY = {
  resolution: '1920x1080',
  bitrate: 8,
  framerate: 30,
};

// ============================================================
// 数字人提示词配置
// ============================================================

export interface VideoSegmentConfig {
  videoPath: string;
  description: string;
  durationRange: [number, number];
  suggestedDuration: number;
  prompt: string;
}

export interface QuestionTypeVideoConfig {
  type: 'PROJECT' | 'BASIC' | 'ADVANCED' | 'PRACTICAL' | 'SCENARIO';
  typeName: string;
  typeDescription: string;
  openingPrompt: string;
  closingPrompt: string;
  suggestedDuration: number;
}

export const QUESTION_TYPE_VIDEO_CONFIGS: Record<string, QuestionTypeVideoConfig> = {
  PROJECT: {
    type: 'PROJECT',
    typeName: '项目经历',
    typeDescription: '基于简历中的项目经历进行深度提问',
    openingPrompt: '同学，你好。我们先来聊聊你简历上提到的项目经历吧。',
    closingPrompt: '好的，这个项目的问题就到这里，接下来我们继续其他话题。',
    suggestedDuration: 15,
  },
  BASIC: {
    type: 'BASIC',
    typeName: '基础知识',
    typeDescription: '考察核心概念和基础功底',
    openingPrompt: '好的，接下来我想考察一下你的基础知识。',
    closingPrompt: '不错，基础知识掌握得挺扎实的。',
    suggestedDuration: 12,
  },
  ADVANCED: {
    type: 'ADVANCED',
    typeName: '进阶知识',
    typeDescription: '考察底层原理和深度理解',
    openingPrompt: '好的，下面我们来聊一些进阶一点的问题，看看你的技术深度。',
    closingPrompt: '很好，你对底层原理有一定的理解。',
    suggestedDuration: 14,
  },
  PRACTICAL: {
    type: 'PRACTICAL',
    typeName: '实践应用',
    typeDescription: '考察实际场景处理能力',
    openingPrompt: '接下来，我想问你一个实际场景中的问题。',
    closingPrompt: '好的，你的思路是正确的。',
    suggestedDuration: 13,
  },
  SCENARIO: {
    type: 'SCENARIO',
    typeName: '场景设计',
    typeDescription: '考察架构设计和方案选型',
    openingPrompt: '现在我们来讨论一个设计方案的问题，看看你会怎么思考。',
    closingPrompt: '好的，你的架构思维很不错。',
    suggestedDuration: 16,
  },
};

// ============================================================
// 各方向视频配置
// ============================================================

export interface DirectionVideoConfig {
  direction: InterviewDirection;
  directionName: string;
  openingPrompt: string;
  closingPrompt: string;
  transitionPrompt: string;
  waitingPrompt: string;
  questionTypeSegments: Record<string, VideoSegmentConfig>;
  estimatedTotalDuration: number;
}

export const DIRECTION_VIDEO_CONFIGS: Record<InterviewDirection, DirectionVideoConfig> = {
  BACKEND: {
    direction: 'BACKEND',
    directionName: '后端开发',
    openingPrompt: '同学你好，欢迎参加后端开发岗位的面试。今天我们会围绕Java、数据库、缓存、框架等技术进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，后端开发方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/backend/PROJECT_01.mp4',
        description: '后端-项目经历提问',
        durationRange: [12, 18],
        suggestedDuration: 15,
        prompt: '请介绍一下你在后端项目中承担的角色，以及你负责的核心模块是什么？在这个项目中你遇到了哪些技术挑战？是如何解决的？',
      },
      BASIC: {
        videoPath: '/interviewer/videos/backend/BASIC_01.mp4',
        description: '后端-基础知识提问',
        durationRange: [10, 14],
        suggestedDuration: 12,
        prompt: '请说说你对Java集合类的理解，ArrayList和LinkedList有什么区别？HashMap的底层实现原理是什么？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/backend/ADVANCED_01.mp4',
        description: '后端-进阶知识提问',
        durationRange: [12, 16],
        suggestedDuration: 14,
        prompt: 'Java中的synchronized和ReentrantLock有什么区别？JVM的垃圾回收机制是怎样的？请详细说说你的理解。',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/backend/PRACTICAL_01.mp4',
        description: '后端-实践应用提问',
        durationRange: [11, 15],
        suggestedDuration: 13,
        prompt: '如果在生产环境中遇到接口响应缓慢的问题，你会如何排查？请说说你的思路和具体步骤。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/backend/SCENARIO_01.mp4',
        description: '后端-场景设计提问',
        durationRange: [14, 18],
        suggestedDuration: 16,
        prompt: '假设你要设计一个高并发的秒杀系统，请说说你会如何考虑架构设计？需要关注哪些核心问题？',
      },
    },
    estimatedTotalDuration: 360,
  },

  FRONTEND: {
    direction: 'FRONTEND',
    directionName: '前端开发',
    openingPrompt: '同学你好，欢迎参加前端开发岗位的面试。今天我们会围绕JavaScript、CSS、主流框架等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，前端开发方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/frontend/PROJECT_01.mp4',
        description: '前端-项目经历提问',
        durationRange: [12, 18],
        suggestedDuration: 15,
        prompt: '请介绍一下你在前端项目中负责的模块，以及你在项目中遇到的最大挑战是什么？是如何解决的？',
      },
      BASIC: {
        videoPath: '/interviewer/videos/frontend/BASIC_01.mp4',
        description: '前端-基础知识提问',
        durationRange: [10, 14],
        suggestedDuration: 12,
        prompt: '请说说JavaScript的事件循环机制是什么？let、const和var有什么区别？原型链是如何工作的？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/frontend/ADVANCED_01.mp4',
        description: '前端-进阶知识提问',
        durationRange: [12, 16],
        suggestedDuration: 14,
        prompt: 'React的虚拟DOM原理是什么？Fiber架构解决了什么问题？useEffect的依赖数组为空和不传有什么区别？',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/frontend/PRACTICAL_01.mp4',
        description: '前端-实践应用提问',
        durationRange: [11, 15],
        suggestedDuration: 13,
        prompt: '如果页面出现性能问题，加载很慢，你会如何分析和优化？请说说你的思路和具体方法。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/frontend/SCENARIO_01.mp4',
        description: '前端-场景设计提问',
        durationRange: [14, 18],
        suggestedDuration: 16,
        prompt: '假设你需要设计一个可复用的组件库，请说说你会如何设计组件的API接口？需要考虑哪些原则？',
      },
    },
    estimatedTotalDuration: 360,
  },

  TESTING: {
    direction: 'TESTING',
    directionName: '测试方向',
    openingPrompt: '同学你好，欢迎参加测试岗位的面试。今天我们会围绕测试理论、自动化测试、性能测试等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，测试方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/testing/PROJECT_01.mp4',
        description: '测试-项目经历提问',
        durationRange: [45, 60],
        suggestedDuration: 52,
        prompt: '请介绍一下你在测试项目中负责的工作内容，以及你是如何设计测试用例的？有哪些好的实践？',
      },
      BASIC: {
        videoPath: '/interviewer/videos/testing/BASIC_01.mp4',
        description: '测试-基础知识提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '请说说软件测试的分类，黑盒测试和白盒测试有什么区别？单元测试、集成测试、系统测试各关注什么？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/testing/ADVANCED_01.mp4',
        description: '测试-进阶知识提问',
        durationRange: [45, 55],
        suggestedDuration: 50,
        prompt: '自动化测试框架你会如何选择？Selenium的原理是什么？请说说你在实际项目中是如何开展自动化测试的。',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/testing/PRACTICAL_01.mp4',
        description: '测试-实践应用提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '线上发现了一个严重的Bug，但开发认为不是Bug，你会如何处理？请说说你的沟通和推动流程。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/testing/SCENARIO_01.mp4',
        description: '测试-场景设计提问',
        durationRange: [50, 60],
        suggestedDuration: 55,
        prompt: '假设让你为一个电商系统设计测试策略，请说说你会如何覆盖核心业务流程？如何保证发布质量？',
      },
    },
    estimatedTotalDuration: 360,
  },

  DEVOPS: {
    direction: 'DEVOPS',
    directionName: '运维方向',
    openingPrompt: '同学你好，欢迎参加运维岗位的面试。今天我们会围绕Linux、容器技术、CI/CD、监控等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，运维方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/devops/PROJECT_01.mp4',
        description: '运维-项目经历提问',
        durationRange: [45, 60],
        suggestedDuration: 52,
        prompt: '请介绍一下你在运维项目中负责的工作，比如服务器运维、自动化部署或者监控系统建设方面。',
      },
      BASIC: {
        videoPath: '/interviewer/videos/devops/BASIC_01.mp4',
        description: '运维-基础知识提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '请说说Linux系统中，如何查看CPU、内存、磁盘使用情况？awk和sed命令有什么作用？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/devops/ADVANCED_01.mp4',
        description: '运维-进阶知识提问',
        durationRange: [45, 55],
        suggestedDuration: 50,
        prompt: 'Docker的底层原理是什么？镜像和容器有什么区别？请说说容器网络的工作机制。',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/devops/PRACTICAL_01.mp4',
        description: '运维-实践应用提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '生产环境的服务器突然无法访问，SSH连不上，你会如何排查？请说说你的处理流程。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/devops/SCENARIO_01.mp4',
        description: '运维-场景设计提问',
        durationRange: [50, 60],
        suggestedDuration: 55,
        prompt: '假设需要设计一套高可用的架构，请说说你会如何考虑？需要关注哪些核心指标？',
      },
    },
    estimatedTotalDuration: 360,
  },

  AI: {
    direction: 'AI',
    directionName: '人工智能',
    openingPrompt: '同学你好，欢迎参加人工智能岗位的面试。今天我们会围绕机器学习、深度学习、模型部署等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，人工智能方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/ai/PROJECT_01.mp4',
        description: 'AI-项目经历提问',
        durationRange: [45, 60],
        suggestedDuration: 52,
        prompt: '请介绍一下你在AI项目中负责的工作，用的是什么模型？数据集如何处理？最终效果如何？',
      },
      BASIC: {
        videoPath: '/interviewer/videos/ai/BASIC_01.mp4',
        description: 'AI-基础知识提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '请说说机器学习中监督学习和无监督学习的区别？常见的分类算法和回归算法有哪些？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/ai/ADVANCED_01.mp4',
        description: 'AI-进阶知识提问',
        durationRange: [45, 55],
        suggestedDuration: 50,
        prompt: '深度学习中反向传播的原理是什么？梯度消失和梯度爆炸是什么原因造成的？如何解决？',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/ai/PRACTICAL_01.mp4',
        description: 'AI-实践应用提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '如果模型在测试集上效果不好，accuracy很低，你会如何分析和优化？请说说你的排查思路。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/ai/SCENARIO_01.mp4',
        description: 'AI-场景设计提问',
        durationRange: [50, 60],
        suggestedDuration: 55,
        prompt: '假设需要为一个推荐系统设计模型架构，请说说你会如何选择模型和处理数据？需要考虑哪些因素？',
      },
    },
    estimatedTotalDuration: 360,
  },

  DATA: {
    direction: 'DATA',
    directionName: '数据方向',
    openingPrompt: '同学你好，欢迎参加数据岗位的面试。今天我们会围绕SQL、数据仓库、大数据技术等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，数据方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/data/PROJECT_01.mp4',
        description: '数据-项目经历提问',
        durationRange: [45, 60],
        suggestedDuration: 52,
        prompt: '请介绍一下你在数据项目中负责的工作，比如数据清洗、数据分析或者报表开发方面。',
      },
      BASIC: {
        videoPath: '/interviewer/videos/data/BASIC_01.mp4',
        description: '数据-基础知识提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '请说说SQL中JOIN和子查询的区别？GROUP BY和PARTITION BY有什么不同？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/data/ADVANCED_01.mp4',
        description: '数据-进阶知识提问',
        durationRange: [45, 55],
        suggestedDuration: 50,
        prompt: '数据仓库和数据库有什么区别？维度建模和范式建模各有什么优缺点？请说说你的理解。',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/data/PRACTICAL_01.mp4',
        description: '数据-实践应用提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '如果数据中出现大量重复或缺失值，你会如何处理？请说说你的数据清洗思路和方法。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/data/SCENARIO_01.mp4',
        description: '数据-场景设计提问',
        durationRange: [50, 60],
        suggestedDuration: 55,
        prompt: '假设需要设计一个实时数据看板，请说说你的技术方案选型？需要考虑哪些性能和数据一致性问题？',
      },
    },
    estimatedTotalDuration: 360,
  },

  MOBILE: {
    direction: 'MOBILE',
    directionName: '移动端开发',
    openingPrompt: '同学你好，欢迎参加移动端开发岗位的面试。今天我们会围绕Android、iOS、跨平台技术等话题进行交流，请放松心态，发挥出你的真实水平。准备好了吗？我们开始吧。',
    closingPrompt: '好的，移动端开发方向的面试到这里就结束了。感谢你的参与，面试结果会在稍后生成并通知你。祝你好运！',
    transitionPrompt: '好的，我们来看下一个问题。',
    waitingPrompt: '（等待回答中，请思考后作答）',
    questionTypeSegments: {
      PROJECT: {
        videoPath: '/interviewer/videos/mobile/PROJECT_01.mp4',
        description: '移动端-项目经历提问',
        durationRange: [45, 60],
        suggestedDuration: 52,
        prompt: '请介绍一下你在移动端项目中负责的模块，用的是什么技术栈？遇到过哪些移动端特有的问题？',
      },
      BASIC: {
        videoPath: '/interviewer/videos/mobile/BASIC_01.mp4',
        description: '移动端-基础知识提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: '请说说Android或iOS的生命周期是怎样的？Activity和Fragment的生命周期有什么区别？',
      },
      ADVANCED: {
        videoPath: '/interviewer/videos/mobile/ADVANCED_01.mp4',
        description: '移动端-进阶知识提问',
        durationRange: [45, 55],
        suggestedDuration: 50,
        prompt: '移动端的内存泄漏是什么原因造成的？如何排查和避免？请说说你在项目中的实践。',
      },
      PRACTICAL: {
        videoPath: '/interviewer/videos/mobile/PRACTICAL_01.mp4',
        description: '移动端-实践应用提问',
        durationRange: [40, 50],
        suggestedDuration: 45,
        prompt: 'App在低端机上运行很卡，你会如何优化性能？请说说你的优化思路和方法。',
      },
      SCENARIO: {
        videoPath: '/interviewer/videos/mobile/SCENARIO_01.mp4',
        description: '移动端-场景设计提问',
        durationRange: [50, 60],
        suggestedDuration: 55,
        prompt: '假设需要设计一个跨平台方案，请说说Flutter、React Native和原生开发各有什么优缺点？你会如何选择？',
      },
    },
    estimatedTotalDuration: 360,
  },
};

// ============================================================
// 工具函数
// ============================================================

export function getVideoConfig(
  direction: InterviewDirection,
  questionType: string
): VideoSegmentConfig | null {
  const directionConfig = DIRECTION_VIDEO_CONFIGS[direction];
  if (!directionConfig) return null;
  return directionConfig.questionTypeSegments[questionType] || null;
}

export function getDirectionOpeningPrompt(direction: InterviewDirection): string {
  return DIRECTION_VIDEO_CONFIGS[direction]?.openingPrompt || '同学你好，我们开始面试吧。';
}

export function getDirectionClosingPrompt(direction: InterviewDirection): string {
  return DIRECTION_VIDEO_CONFIGS[direction]?.closingPrompt || '面试到此结束，感谢参与。';
}

export function getDirectionTransitionPrompt(direction: InterviewDirection): string {
  return DIRECTION_VIDEO_CONFIGS[direction]?.transitionPrompt || '好的，我们来看下一个问题。';
}

export function getVideoPath(direction: InterviewDirection, questionType: string): string {
  const config = getVideoConfig(direction, questionType);
  return config?.videoPath || `${VIDEO_BASE_PATH}/${direction.toLowerCase()}/${questionType}_01.${VIDEO_FORMAT}`;
}

export function generateVideoManifest(): Array<{
  direction: InterviewDirection;
  directionName: string;
  segments: Array<{
    filename: string;
    type: string;
    typeName: string;
    description: string;
    suggestedDuration: number;
    prompt: string;
  }>;
}> {
  const manifest: ReturnType<typeof generateVideoManifest> = [];

  for (const [direction, config] of Object.entries(DIRECTION_VIDEO_CONFIGS)) {
    const segments: ReturnType<typeof generateVideoManifest>[number]['segments'] = [];

    for (const [type, segmentConfig] of Object.entries(config.questionTypeSegments)) {
      const typeConfig = QUESTION_TYPE_VIDEO_CONFIGS[type];
      segments.push({
        filename: `${direction.toLowerCase()}/${type}_01.mp4`,
        type: type,
        typeName: typeConfig?.typeName || type,
        description: segmentConfig.description,
        suggestedDuration: segmentConfig.suggestedDuration,
        prompt: segmentConfig.prompt,
      });
    }

    manifest.push({
      direction: direction as InterviewDirection,
      directionName: config.directionName,
      segments,
    });
  }

  return manifest;
}
