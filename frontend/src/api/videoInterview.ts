import { request } from './request';

// 视频面试相关类型
export interface CreateVideoInterviewRequest {
  resumeText: string;
  questionCount: number;
  resumeId?: number;
  direction?: string;
}

export interface VideoSession {
  sessionId: string;
  resumeText: string;
  resumeId?: number;
  questionCount: number;
  currentQuestionIndex: number;
  status: 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'EVALUATED' | 'INTERRUPTED';
  direction?: string;
  videoUrl?: string;
  totalDuration?: number;
  questions: VideoQuestion[];
}

export interface VideoQuestion {
  index: number;
  question: string;
  category: string;
  answer?: string;
  score?: number;
  feedback?: string;
  voiceDuration?: number;
}

export interface SubmitVoiceAnswerRequest {
  sessionId: string;
  questionIndex: number;
  voiceText: string;
  voiceDuration?: number;
}

export interface NextQuestionResponse {
  completed: boolean;
  hasNext: boolean;
  nextQuestion?: VideoQuestion;
}

export interface FollowUpResponse {
  hasFollowUp: boolean;
  followUpQuestion?: VideoQuestion;
}

export interface VideoInterviewReport {
  sessionId: string;
  totalScore: number;
  overallComment: string;
  questionEvaluations: {
    index: number;
    question: string;
    answer: string;
    score: number;
    feedback: string;
  }[];
  scoreBreakdown: {
    technicalScore: number;
    communicationScore: number;
    projectScore: number;
    overallScore: number;
  };
  /** 8维度评估详情 */
  dimensionScores?: DimensionScore[];
  /** 评估模型 */
  evaluationModel?: string;
  /** 评估耗时(毫秒) */
  evaluationTimeMs?: number;
  /** 改进建议 (字符串或数组，后端可能返回分号分隔的字符串) */
  improvementSuggestions?: string[] | string;
}

/** 8维度评估 */
export interface DimensionScore {
  /** 维度标识 */
  dimension: string;
  /** 维度中文名 */
  dimensionName: string;
  /** 得分 0-100 */
  score: number;
  /** 评语 */
  comment?: string;
}

export const videoInterviewApi = {
  /**
   * 创建视频面试会话
   */
  async createSession(req: CreateVideoInterviewRequest): Promise<VideoSession> {
    return request.post<VideoSession>('/api/video-interview/sessions', req, {
      timeout: 180000,
    });
  },

  /**
   * 获取会话信息
   */
  async getSession(sessionId: string): Promise<VideoSession> {
    return request.get<VideoSession>(`/api/video-interview/sessions/${sessionId}`);
  },

  /**
   * 获取当前问题
   */
  async getCurrentQuestion(sessionId: string): Promise<{ completed: boolean; question?: VideoQuestion }> {
    return request.get<{ completed: boolean; question?: VideoQuestion }>(
      `/api/video-interview/sessions/${sessionId}/question`
    );
  },

  /**
   * 提交语音答案
   */
  async submitAnswer(req: SubmitVoiceAnswerRequest): Promise<NextQuestionResponse> {
    return request.post<NextQuestionResponse>(
      `/api/video-interview/sessions/${req.sessionId}/answers`,
      {
        questionIndex: req.questionIndex,
        voiceText: req.voiceText,
        voiceDuration: req.voiceDuration,
      },
      { timeout: 180000 }
    );
  },

  /**
   * 生成追问
   */
  async generateFollowUp(sessionId: string, questionIndex: number, previousAnswer: string): Promise<FollowUpResponse> {
    return request.post<FollowUpResponse>(
      `/api/video-interview/sessions/${sessionId}/follow-up`,
      {
        questionIndex,
        previousAnswer,
      },
      { timeout: 180000 }
    );
  },

  /**
   * 完成面试
   */
  async completeInterview(sessionId: string): Promise<void> {
    return request.post<void>(`/api/video-interview/sessions/${sessionId}/complete`);
  },

  /**
   * 获取面试报告
   */
  async getReport(sessionId: string): Promise<VideoInterviewReport> {
    return request.get<VideoInterviewReport>(`/api/video-interview/sessions/${sessionId}/report`, {
      timeout: 180000,
    });
  },

  /**
   * 删除会话
   */
  async deleteSession(sessionId: string): Promise<void> {
    return request.delete<void>(`/api/video-interview/sessions/${sessionId}`);
  },

  /**
   * 上传面试视频
   */
  async uploadVideo(sessionId: string, file: File): Promise<void> {
    const formData = new FormData();
    formData.append('file', file);
    return request.upload<void>(
      `/api/video-interview/sessions/${sessionId}/video`,
      formData,
      { timeout: 300000 }
    );
  },
};
