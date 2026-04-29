// 面试相关类型定义

// 面试方向
export type InterviewDirection = 
  | 'BACKEND'      // 后端开发
  | 'FRONTEND'     // 前端开发
  | 'TESTING'      // 测试方向
  | 'DEVOPS'       // 运维方向
  | 'AI'           // 人工智能
  | 'DATA'         // 数据方向
  | 'MOBILE';      // 移动端开发

// 面试方向配置
export interface DirectionConfig {
  id: InterviewDirection;
  name: string;
  description: string;
  icon: string;
  categories: string[];
}

// 面试方向配置列表
export const DIRECTION_CONFIGS: DirectionConfig[] = [
  {
    id: 'BACKEND',
    name: '后端开发',
    description: 'Java/Python/Go等后端技术栈',
    icon: '🔧',
    categories: ['项目经历', 'Java基础', '数据库', '缓存', '框架', '并发编程']
  },
  {
    id: 'FRONTEND',
    name: '前端开发',
    description: 'React/Vue/JavaScript等前端技术栈',
    icon: '🎨',
    categories: ['项目经历', 'JavaScript', 'CSS', '框架', '性能优化', '工程化']
  },
  {
    id: 'TESTING',
    name: '测试方向',
    description: '功能测试/自动化测试/性能测试',
    icon: '🧪',
    categories: ['项目经历', '测试理论', '自动化测试', '性能测试', '测试工具', '质量管理']
  },
  {
    id: 'DEVOPS',
    name: '运维方向',
    description: 'Linux/Docker/K8s/CI/CD',
    icon: '⚙️',
    categories: ['项目经历', 'Linux', '容器技术', 'CI/CD', '监控告警', '云服务']
  },
  {
    id: 'AI',
    name: '人工智能',
    description: '机器学习/深度学习/NLP/CV',
    icon: '🤖',
    categories: ['项目经历', '机器学习', '深度学习', 'NLP', 'CV', '模型部署']
  },
  {
    id: 'DATA',
    name: '数据方向',
    description: '数据分析/数据挖掘/大数据',
    icon: '📊',
    categories: ['项目经历', 'SQL', '数据仓库', 'ETL', '大数据', '数据分析']
  },
  {
    id: 'MOBILE',
    name: '移动端开发',
    description: 'Android/iOS/Flutter/React Native',
    icon: '📱',
    categories: ['项目经历', '平台特性', 'UI开发', '性能优化', '跨平台', '发布上架']
  }
];

export interface InterviewSession {
  sessionId: string;
  resumeText: string;
  totalQuestions: number;
  currentQuestionIndex: number;
  questions: InterviewQuestion[];
  status: 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'EVALUATED';
  direction?: InterviewDirection;  // 面试方向
}

export interface InterviewQuestion {
  questionIndex: number;
  question: string;
  type: QuestionType;
  category: string;
  userAnswer: string | null;
  score: number | null;
  feedback: string | null;
}

// 问题类型 - 通用化
export type QuestionType = 
  | 'PROJECT' 
  | 'BASIC'
  | 'ADVANCED'
  | 'PRACTICAL'
  | 'SCENARIO';

export interface CreateInterviewRequest {
  resumeText: string;
  questionCount: number;
  resumeId?: number;
  forceCreate?: boolean;  // 是否强制创建新会话（忽略未完成的会话）
  direction?: InterviewDirection;  // 面试方向
}

export interface SubmitAnswerRequest {
  sessionId: string;
  questionIndex: number;
  answer: string;
}

export interface SubmitAnswerResponse {
  hasNextQuestion: boolean;
  nextQuestion: InterviewQuestion | null;
  currentIndex: number;
  totalQuestions: number;
}

export interface CurrentQuestionResponse {
  completed: boolean;
  question?: InterviewQuestion;
  message?: string;
}

export interface InterviewReport {
  sessionId: string;
  totalQuestions: number;
  overallScore: number;
  categoryScores: CategoryScore[];
  questionDetails: QuestionEvaluation[];
  overallFeedback: string;
  strengths: string[];
  improvements: string[];
  referenceAnswers: ReferenceAnswer[];
  direction?: InterviewDirection;  // 面试方向
}

export interface CategoryScore {
  category: string;
  score: number;
  questionCount: number;
}

export interface QuestionEvaluation {
  questionIndex: number;
  question: string;
  category: string;
  userAnswer: string;
  score: number;
  feedback: string;
}

export interface ReferenceAnswer {
  questionIndex: number;
  question: string;
  referenceAnswer: string;
  keyPoints: string[];
}
